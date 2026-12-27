
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type AttendanceStatus = "present" | "absent" | "late" | "excused";

type StreamGroup = {
  id: string;
  group_name: string;
  group_type: string;
  class_id: string;
  class_name: string;
};

type Student = {
  id: string;
  full_name: string;
  exam_number: string;
  gender: string | null;
  group_id: string | null;
};

type AttendanceSession = {
  id: string;
  group_id: string;
  attendance_date: string;
  status: "draft" | "submitted_to_patron" | "submitted_to_academic";
  created_by: string;
};

type AttendanceRecord = {
  session_id: string;
  student_id: string;
  attendance_status: AttendanceStatus;
  marked_by: string;
  remarks: string | null;
};

type AttendanceMap = Record<string, AttendanceStatus | "">;

function getToday() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const statusOptions: {
  value: AttendanceStatus;
  label: string;
  color: string;
}[] = [
  {
    value: "present",
    label: "Present",
    color: "bg-green-100 text-green-800 border-green-300",
  },
  {
    value: "absent",
    label: "Absent",
    color: "bg-red-100 text-red-800 border-red-300",
  },
  {
    value: "late",
    label: "Late",
    color: "bg-yellow-100 text-yellow-800 border-yellow-300",
  },
  {
    value: "excused",
    label: "Excused",
    color: "bg-blue-100 text-blue-800 border-blue-300",
  },
];

export default function StreamTeacherPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [teacherName, setTeacherName] = useState("");
  const [teacherId, setTeacherId] = useState("");

  const [groups, setGroups] = useState<StreamGroup[]>([]);
  const [groupId, setGroupId] = useState("");

  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceMap>({});

  const [attendanceDate, setAttendanceDate] = useState("");
  const [session, setSession] = useState<AttendanceSession | null>(null);

  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");

  const selectedGroup = groups.find((group) => group.id === groupId);

  // Rekodi zilizokwisha wasilishwa haziwezi kuhaririwa tena.
  const attendanceLocked =
    session !== null && session.status !== "draft";

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Tafadhali ingia kwenye mfumo tena.");
      }

      setTeacherId(user.id);

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, role, is_active")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        throw new Error("Taarifa za mwalimu hazijapatikana.");
      }

      if (
        !profile.is_active ||
        !["teacher", "stream_teacher"].includes(profile.role)
      ) {
        throw new Error("Huna ruhusa ya kutumia ukurasa huu.");
      }

      setTeacherName(profile.full_name || "Mwalimu");

      const { data: assignments, error: assignmentError } = await supabase
        .from("group_teacher_assignments")
        .select("group_id")
        .eq("teacher_id", user.id)
        .eq("is_active", true);

      if (assignmentError) throw assignmentError;

      const groupIds = [
        ...new Set((assignments || []).map((item) => item.group_id)),
      ];

      if (groupIds.length === 0) {
        setGroups([]);
        setGroupId("");
        setStudents([]);
        setSession(null);
        return;
      }

      const { data: groupData, error: groupError } = await supabase
        .from("class_groups")
        .select("id, group_name, group_type, class_id, is_active")
        .in("id", groupIds)
        .eq("is_active", true)
        .order("group_name");

      if (groupError) throw groupError;

      const classIds = [
        ...new Set((groupData || []).map((group) => group.class_id)),
      ];

      const { data: classData, error: classError } = await supabase
        .from("classes")
        .select("id, class_name")
        .in("id", classIds);

      if (classError) throw classError;

      const classMap = new Map(
        (classData || []).map((item) => [item.id, item.class_name])
      );

      const formattedGroups: StreamGroup[] = (groupData || []).map(
        (group) => ({
          id: group.id,
          group_name: group.group_name,
          group_type: group.group_type,
          class_id: group.class_id,
          class_name: classMap.get(group.class_id) || "Darasa",
        })
      );

      setGroups(formattedGroups);

      setGroupId((current) => {
        if (current && formattedGroups.some((g) => g.id === current)) {
          return current;
        }
        return formattedGroups[0]?.id || "";
      });
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Imeshindikana kupakia taarifa."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadGroupData = useCallback(async () => {
    if (!groupId || !attendanceDate || !teacherId) return;

    setErrorMessage("");
    setMessage("");
    setStudents([]);
    setAttendance({});
    setSession(null);

    try {
      const { data: studentData, error: studentError } = await supabase
        .from("students")
        .select("id, full_name, exam_number, gender, group_id")
        .eq("group_id", groupId)
        .order("full_name");

      if (studentError) throw studentError;

      setStudents((studentData || []) as Student[]);

      const { data: sessionData, error: sessionError } = await supabase
        .from("attendance_sessions")
        .select("*")
        .eq("group_id", groupId)
        .eq("attendance_date", attendanceDate)
        .maybeSingle();

      if (sessionError) throw sessionError;

      if (sessionData) {
        setSession(sessionData as AttendanceSession);

        const { data: records, error: recordsError } = await supabase
          .from("attendance_records")
          .select("student_id, attendance_status")
          .eq("session_id", sessionData.id);

        if (recordsError) throw recordsError;

        const savedAttendance: AttendanceMap = {};

        (records || []).forEach((record) => {
          savedAttendance[record.student_id] =
            record.attendance_status as AttendanceStatus;
        });

        setAttendance(savedAttendance);
      }
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Imeshindikana kupakia mahudhurio."
      );
    }
  }, [groupId, attendanceDate, teacherId]);

  useEffect(() => {
    setAttendanceDate(getToday());
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    if (groupId && teacherId && attendanceDate) {
      loadGroupData();
    }
  }, [groupId, teacherId, attendanceDate, loadGroupData]);

  const filteredStudents = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return students;

    return students.filter(
      (student) =>
        student.full_name.toLowerCase().includes(term) ||
        student.exam_number.toLowerCase().includes(term)
    );
  }, [students, search]);

  const totals = useMemo(() => {
    const result = {
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      unmarked: 0,
    };

    students.forEach((student) => {
      const status = attendance[student.id];

      if (!status) {
        result.unmarked++;
      } else {
        result[status]++;
      }
    });

    return result;
  }, [students, attendance]);

  function setStudentStatus(
    studentId: string,
    status: AttendanceStatus
  ) {
    if (attendanceLocked || saving) return;

    setAttendance((current) => ({
      ...current,
      [studentId]: status,
    }));

    setMessage("");
    setErrorMessage("");
  }

  async function saveAttendance(submitToPatron: boolean) {
    if (!teacherId || !groupId || !selectedGroup) {
      setErrorMessage("Taarifa za mwalimu au stream hazijapatikana.");
      return;
    }

    if (students.length === 0) {
      setErrorMessage("Hakuna wanafunzi kwenye stream hii.");
      return;
    }

    if (attendanceLocked) {
      setErrorMessage(
        "Mahudhurio haya tayari yamewasilishwa. Huwezi kuyabadilisha tena."
      );
      return;
    }

    const unmarkedStudents = students.filter(
      (student) => !attendance[student.id]
    );

    if (unmarkedStudents.length > 0) {
      setErrorMessage(
        `Bado hujaweka mahudhurio ya wanafunzi ${unmarkedStudents.length}. Tafadhali kamilisha orodha yote.`
      );
      return;
    }

    setSaving(true);
    setErrorMessage("");
    setMessage("");

    try {
      let currentSession = session;

      if (!currentSession) {
        const { data: newSession, error: createError } = await supabase
          .from("attendance_sessions")
          .insert({
            group_id: groupId,
            attendance_date: attendanceDate,
            created_by: teacherId,
            status: "draft",
          })
          .select("*")
          .single();

        if (createError) {
          if (createError.code === "23505") {
            throw new Error(
              "Mahudhurio ya stream hii kwa tarehe hiyo tayari yapo. Bonyeza Refresh kisha jaribu tena."
            );
          }
          throw createError;
        }

        currentSession = newSession as AttendanceSession;
        setSession(currentSession);
      }

      // Hakikisha session bado ni Draft kabla ya kuhifadhi records.
      const { data: latestSession, error: latestSessionError } =
        await supabase
          .from("attendance_sessions")
          .select("id, status")
          .eq("id", currentSession.id)
          .single();

      if (latestSessionError) throw latestSessionError;

      if (latestSession.status !== "draft") {
        throw new Error(
          "Mahudhurio haya tayari yamewasilishwa. Huwezi kuyabadilisha tena. Bonyeza Refresh."
        );
      }

      const records: AttendanceRecord[] = students.map((student) => ({
        session_id: currentSession!.id,
        student_id: student.id,
        attendance_status: attendance[student.id] as AttendanceStatus,
        marked_by: teacherId,
        remarks: null,
      }));

      const { error: recordsError } = await supabase
        .from("attendance_records")
        .upsert(records, {
          onConflict: "session_id,student_id",
        });

      if (recordsError) throw recordsError;

      if (submitToPatron) {
        const { data: updatedSession, error: submitError } = await supabase
          .from("attendance_sessions")
          .update({
            status: "submitted_to_patron",
            submitted_at: new Date().toISOString(),
          })
          .eq("id", currentSession.id)
          .eq("created_by", teacherId)
          .eq("status", "draft")
          .select("*")
          .single();

        if (submitError) throw submitError;

        setSession(updatedSession as AttendanceSession);

        setMessage(
          "Mahudhurio yamehifadhiwa na kuwasilishwa kwa Class Patron kikamilifu."
        );
      } else {
        setMessage("Mahudhurio yamehifadhiwa kama Draft kikamilifu.");
      }
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Imeshindikana kuhifadhi mahudhurio."
      );

      // Pata hali halisi kutoka database ikiwa kuhifadhi kumekataliwa.
      await loadGroupData();
    } finally {
      setSaving(false);
    }
  }

  async function refreshPageData() {
    await loadInitialData();
    await loadGroupData();
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-6">
        <div className="mx-auto max-w-6xl animate-pulse space-y-4">
          <div className="h-10 w-64 rounded bg-gray-200" />
          <div className="h-32 rounded-xl bg-gray-200" />
          <div className="h-64 rounded-xl bg-gray-200" />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
              Longido Secondary School
            </p>
            <h1 className="mt-1 text-2xl font-bold text-gray-900 md:text-3xl">
              Stream Teacher Attendance
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Karibu, {teacherName}
            </p>
          </div>

          <button
            type="button"
            onClick={refreshPageData}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
          >
            ↻ Refresh
          </button>
        </header>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            {errorMessage}
          </div>
        )}

        {message && (
          <div
            role="status"
            className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            {message}
          </div>
        )}

        {groups.length === 0 ? (
          <section className="rounded-xl border border-yellow-200 bg-yellow-50 p-6">
            <h2 className="font-bold text-yellow-900">
              Hakuna Stream iliyopangiwa
            </h2>
            <p className="mt-2 text-sm text-yellow-800">
              Akaunti yako haina active Stream/Combination assignment.
              Wasiliana na Class Patron au Admin akupangie kundi.
            </p>
          </section>
        ) : (
          <>
            <section className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border bg-white p-5 shadow-sm">
                <p className="text-sm text-gray-500">Darasa</p>
                <p className="mt-1 text-xl font-bold text-gray-900">
                  {selectedGroup?.class_name || "-"}
                </p>
              </div>

              <div className="rounded-xl border bg-white p-5 shadow-sm">
                <p className="text-sm text-gray-500">
                  Stream / Combination
                </p>
                <p className="mt-1 text-xl font-bold text-blue-700">
                  {selectedGroup?.group_name || "-"}
                </p>
              </div>
            </section>

            <section className="rounded-xl border bg-white p-5 shadow-sm">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="stream"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    Chagua Stream
                  </label>
                  <select
                    id="stream"
                    value={groupId}
                    onChange={(event) => setGroupId(event.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500"
                  >
                    {groups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.class_name} - {group.group_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="attendanceDate"
                    className="mb-2 block text-sm font-semibold text-gray-700"
                  >
                    Tarehe ya Mahudhurio
                  </label>
                  <input
                    id="attendanceDate"
                    type="date"
                    value={attendanceDate}
                    max={getToday()}
                    onChange={(event) =>
                      setAttendanceDate(event.target.value)
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {session && (
                <div className="mt-4 rounded-lg bg-gray-50 p-3 text-sm">
                  <span className="font-semibold">
                    Hali ya mahudhurio:{" "}
                  </span>

                  {session.status === "draft" ? (
                    <span className="font-semibold text-yellow-700">
                      Draft - Bado hayajawasilishwa
                    </span>
                  ) : session.status === "submitted_to_patron" ? (
                    <span className="font-semibold text-green-700">
                      Yamewasilishwa kwa Class Patron
                    </span>
                  ) : (
                    <span className="font-semibold text-blue-700">
                      Yamewasilishwa Academic Office
                    </span>
                  )}
                </div>
              )}

              {attendanceLocked && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  <strong>Mahudhurio yamefungwa.</strong> Rekodi hizi
                  zimeshawasilishwa na haziwezi kuhaririwa tena na Stream
                  Teacher.
                </div>
              )}
            </section>

            <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
              <div className="rounded-xl border bg-white p-4">
                <p className="text-xs text-gray-500">
                  Jumla ya wanafunzi
                </p>
                <p className="mt-1 text-2xl font-bold">
                  {students.length}
                </p>
              </div>

              <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                <p className="text-xs text-green-700">Present</p>
                <p className="mt-1 text-2xl font-bold text-green-800">
                  {totals.present}
                </p>
              </div>

              <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                <p className="text-xs text-red-700">Absent</p>
                <p className="mt-1 text-2xl font-bold text-red-800">
                  {totals.absent}
                </p>
              </div>

              <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-4">
                <p className="text-xs text-yellow-700">Late</p>
                <p className="mt-1 text-2xl font-bold text-yellow-800">
                  {totals.late}
                </p>
              </div>

              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                <p className="text-xs text-blue-700">Excused</p>
                <p className="mt-1 text-2xl font-bold text-blue-800">
                  {totals.excused}
                </p>
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
              <div className="flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">
                    Orodha ya Wanafunzi
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    {attendanceLocked
                      ? "Mahudhurio haya yamewasilishwa na yamefungwa."
                      : "Weka mahudhurio kwa kila mwanafunzi."}
                  </p>
                </div>

                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Tafuta jina au exam number..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 sm:max-w-xs"
                />
              </div>

              {students.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="font-semibold text-gray-700">
                    Hakuna mwanafunzi kwenye stream hii.
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Hakikisha wanafunzi wamepangiwa Stream/Combination na
                    Class Patron.
                  </p>
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="p-8 text-center text-sm text-gray-500">
                  Hakuna mwanafunzi aliyepatikana kwa utafutaji huo.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[750px] text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase text-gray-600">
                      <tr>
                        <th className="px-4 py-3">Na.</th>
                        <th className="px-4 py-3">
                          Jina la Mwanafunzi
                        </th>
                        <th className="px-4 py-3">Exam Number</th>
                        <th className="px-4 py-3">Gender</th>
                        <th className="px-4 py-3">Mahudhurio</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {filteredStudents.map((student, index) => (
                        <tr key={student.id} className="hover:bg-gray-50">
                          <td className="px-4 py-4">{index + 1}</td>

                          <td className="px-4 py-4 font-semibold text-gray-900">
                            {student.full_name}
                          </td>

                          <td className="px-4 py-4 text-gray-600">
                            {student.exam_number}
                          </td>

                          <td className="px-4 py-4 text-gray-600">
                            {student.gender || "-"}
                          </td>

                          <td className="px-4 py-4">
                            <select
                              value={attendance[student.id] || ""}
                              disabled={attendanceLocked || saving}
                              onChange={(event) =>
                                setStudentStatus(
                                  student.id,
                                  event.target.value as AttendanceStatus
                                )
                              }
                              className={`w-full rounded-lg border px-3 py-2 text-sm font-semibold outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
                                statusOptions.find(
                                  (item) =>
                                    item.value === attendance[student.id]
                                )?.color || "border-gray-300 bg-white"
                              }`}
                            >
                              <option value="">-- Chagua hali --</option>
                              {statusOptions.map((option) => (
                                <option
                                  key={option.value}
                                  value={option.value}
                                >
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-col gap-3 border-t bg-gray-50 p-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-gray-600">
                  Hawajawekewa mahudhurio:{" "}
                  <strong className="text-red-700">
                    {totals.unmarked}
                  </strong>
                </p>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    disabled={
                      saving ||
                      students.length === 0 ||
                      attendanceLocked
                    }
                    onClick={() => saveAttendance(false)}
                    className="rounded-lg border border-blue-600 bg-white px-5 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? "Inahifadhi..." : "Hifadhi Draft"}
                  </button>

                  <button
                    type="button"
                    disabled={
                      saving ||
                      students.length === 0 ||
                      totals.unmarked > 0 ||
                      attendanceLocked
                    }
                    onClick={() => saveAttendance(true)}
                    className="rounded-lg bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving
                      ? "Inawasilisha..."
                      : "Wasilisha kwa Class Patron"}
                  </button>
                </div>
              </div>
            </section>

            <footer className="pb-6 text-center text-xs text-gray-500">
              Longido Secondary School Management System
              <br />
              Elimu ni ufunguo wa maisha
            </footer>
          </>
        )}
      </div>
    </main>
  );
}
