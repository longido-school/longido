
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type AttendanceSession = {
  id: string;
  group_id: string;
  attendance_date: string;
  status: string;
  created_at: string;
  forwarded_at: string | null;
  academic_reviewed_at: string | null;
  academic_remarks: string | null;
};

type ClassGroup = {
  id: string;
  class_id: string;
  group_name: string;
  group_type: string;
};

type SchoolClass = {
  id: string;
  class_name: string;
  school_level: string;
};

type AttendanceRecord = {
  id: string;
  session_id: string;
  student_id: string;
  attendance_status: string;
  remarks: string | null;
  student_name: string;
  exam_number: string;
};

const STATUS_LABELS: Record<string, string> = {
  present: "Yupo",
  absent: "Hakuwepo",
  late: "Amechelewa",
  excused: "Ana ruhusa",
};

const STATUS_COLORS: Record<string, string> = {
  present: "bg-green-100 text-green-800",
  absent: "bg-red-100 text-red-800",
  late: "bg-yellow-100 text-yellow-800",
  excused: "bg-blue-100 text-blue-800",
};

export default function HeadmasterDashboard() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [groups, setGroups] = useState<ClassGroup[]>([]);
  const [schoolClasses, setSchoolClasses] = useState<SchoolClass[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const [profileResult, roleResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, is_active")
          .eq("id", user.id)
          .maybeSingle(),

        supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .eq("role", "headmaster")
          .eq("is_active", true)
          .maybeSingle(),
      ]);

      if (
        profileResult.error ||
        !profileResult.data ||
        !profileResult.data.is_active ||
        roleResult.error ||
        !roleResult.data
      ) {
        router.replace("/select-role");
        return;
      }

      const { data: sessionData, error: sessionError } = await supabase
        .from("attendance_sessions")
        .select(
          "id, group_id, attendance_date, status, created_at, forwarded_at, academic_reviewed_at, academic_remarks"
        )
        .eq("status", "approved_by_academic")
        .order("attendance_date", { ascending: false });

      if (sessionError) throw sessionError;

      const sessionRows = (sessionData ?? []) as AttendanceSession[];
      setSessions(sessionRows);

      if (sessionRows.length === 0) {
        setGroups([]);
        setSchoolClasses([]);
        setRecords([]);
        setSelectedSessionId("");
        return;
      }

      const groupIds = [
        ...new Set(sessionRows.map((session) => session.group_id)),
      ];

      const { data: groupData, error: groupError } = await supabase
        .from("class_groups")
        .select("id, class_id, group_name, group_type")
        .in("id", groupIds);

      if (groupError) throw groupError;

      const groupRows = (groupData ?? []) as ClassGroup[];
      setGroups(groupRows);

      const classIds = [...new Set(groupRows.map((group) => group.class_id))];

      if (classIds.length > 0) {
        const { data: classData, error: classError } = await supabase
          .from("classes")
          .select("id, class_name, school_level")
          .in("id", classIds);

        if (classError) throw classError;

        setSchoolClasses((classData ?? []) as SchoolClass[]);
      } else {
        setSchoolClasses([]);
      }

      const sessionIds = sessionRows.map((session) => session.id);

      const { data: recordData, error: recordError } = await supabase
        .from("attendance_records")
        .select(
          "id, session_id, student_id, attendance_status, remarks"
        )
        .in("session_id", sessionIds);

      if (recordError) throw recordError;

      const rawRecords = recordData ?? [];
      const studentIds = [
        ...new Set(rawRecords.map((record) => record.student_id)),
      ];

      let studentMap: Record<
        string,
        { full_name: string; exam_number: string }
      > = {};

      if (studentIds.length > 0) {
        const { data: studentData, error: studentError } = await supabase
          .from("students")
          .select("id, full_name, exam_number")
          .in("id", studentIds);

        if (studentError) throw studentError;

        studentMap = Object.fromEntries(
          (studentData ?? []).map((student) => [
            student.id,
            {
              full_name: student.full_name,
              exam_number: student.exam_number,
            },
          ])
        );
      }

      const formattedRecords: AttendanceRecord[] = rawRecords.map(
        (record) => ({
          id: record.id,
          session_id: record.session_id,
          student_id: record.student_id,
          attendance_status: record.attendance_status,
          remarks: record.remarks,
          student_name:
            studentMap[record.student_id]?.full_name ?? "Mwanafunzi",
          exam_number:
            studentMap[record.student_id]?.exam_number ?? "-",
        })
      );

      setRecords(formattedRecords);

      setSelectedSessionId((current) =>
        sessionRows.some((session) => session.id === current)
          ? current
          : sessionRows[0].id
      );
    } catch (err) {
      console.error("HEADMASTER DASHBOARD ERROR:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Imeshindikana kupakia taarifa za Headmaster."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const getGroup = (groupId: string) =>
    groups.find((group) => group.id === groupId);

  const getClass = (classId: string) =>
    schoolClasses.find((item) => item.id === classId);

  const selectedSession = sessions.find(
    (session) => session.id === selectedSessionId
  );

  const selectedGroup = selectedSession
    ? getGroup(selectedSession.group_id)
    : undefined;

  const selectedClass = selectedGroup
    ? getClass(selectedGroup.class_id)
    : undefined;

  const selectedRecords = records.filter(
    (record) => record.session_id === selectedSessionId
  );

  const totalRecords = records.length;
  const presentCount = records.filter(
    (record) => record.attendance_status === "present"
  ).length;
  const absentCount = records.filter(
    (record) => record.attendance_status === "absent"
  ).length;
  const lateCount = records.filter(
    (record) => record.attendance_status === "late"
  ).length;
  const excusedCount = records.filter(
    (record) => record.attendance_status === "excused"
  ).length;

  const attendanceRate =
    totalRecords > 0
      ? Math.round((presentCount / totalRecords) * 100)
      : 0;

  if (loading) {
    return (
      <main className="min-h-screen p-6">
        <div className="mx-auto max-w-7xl py-20 text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-b-2 border-blue-700" />
          <p className="mt-4 text-gray-600">
            Inapakia Headmaster Dashboard...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Headmaster Dashboard
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Ufuatiliaji wa mahudhurio yaliyoidhinishwa na Academic Office.
            </p>
          </div>

          <button
            onClick={loadData}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-gray-100"
          >
            Refresh taarifa
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">
              Ripoti zilizoidhinishwa
            </p>
            <p className="mt-2 text-3xl font-bold text-gray-900">
              {sessions.length}
            </p>
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Wanafunzi waliopo</p>
            <p className="mt-2 text-3xl font-bold text-green-700">
              {presentCount}
            </p>
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Wanafunzi wasiokuwepo</p>
            <p className="mt-2 text-3xl font-bold text-red-700">
              {absentCount}
            </p>
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Mahudhurio kwa ujumla</p>
            <p className="mt-2 text-3xl font-bold text-blue-700">
              {attendanceRate}%
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="rounded-xl border bg-white shadow-sm lg:col-span-1">
            <div className="border-b p-4">
              <h2 className="font-bold text-gray-900">
                Ripoti Zilizoidhinishwa
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Chagua ripoti kuona maelezo yake.
              </p>
            </div>

            <div className="max-h-[650px] space-y-2 overflow-y-auto p-3">
              {sessions.length === 0 ? (
                <p className="p-5 text-center text-sm text-gray-500">
                  Bado hakuna ripoti iliyoidhinishwa.
                </p>
              ) : (
                sessions.map((session) => {
                  const group = getGroup(session.group_id);
                  const schoolClass = group
                    ? getClass(group.class_id)
                    : undefined;

                  const active = selectedSessionId === session.id;

                  return (
                    <button
                      key={session.id}
                      onClick={() => setSelectedSessionId(session.id)}
                      className={`w-full rounded-lg border p-3 text-left transition ${
                        active
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      <p className="font-semibold text-gray-900">
                        {group?.group_name ?? "Kundi"}
                        {schoolClass
                          ? ` — ${schoolClass.class_name}`
                          : ""}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {session.attendance_date}
                      </p>
                      <p className="mt-2 text-xs font-semibold text-green-700">
                        Imeidhinishwa
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          <section className="space-y-5 lg:col-span-2">
            {!selectedSession ? (
              <div className="rounded-xl border bg-white p-10 text-center shadow-sm">
                <p className="text-gray-600">
                  Chagua ripoti upande wa kushoto ili kuona taarifa zake.
                </p>
              </div>
            ) : (
              <>
                <div className="rounded-xl border bg-white p-5 shadow-sm">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="text-xl font-bold text-gray-900">
                        {selectedGroup?.group_name ?? "Kundi"}
                      </h2>
                      <p className="mt-1 text-sm text-gray-600">
                        {selectedClass?.class_name ?? ""}
                        {selectedClass?.school_level
                          ? ` • ${selectedClass.school_level}`
                          : ""}
                      </p>
                      <p className="mt-1 text-sm text-gray-500">
                        Tarehe ya mahudhurio:{" "}
                        {selectedSession.attendance_date}
                      </p>
                    </div>

                    <span className="w-fit rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
                      Imeidhinishwa na Academic
                    </span>
                  </div>

                  {selectedSession.academic_reviewed_at && (
                    <p className="mt-3 text-xs text-gray-500">
                      Tarehe ya idhini:{" "}
                      {new Date(
                        selectedSession.academic_reviewed_at
                      ).toLocaleString()}
                    </p>
                  )}

                  {selectedSession.academic_remarks && (
                    <div className="mt-4 rounded-lg bg-blue-50 p-3">
                      <p className="text-sm font-semibold text-blue-900">
                        Maelezo ya Academic Office
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-blue-800">
                        {selectedSession.academic_remarks}
                      </p>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border bg-green-50 p-4">
                    <p className="text-xs text-green-700">Waliopo</p>
                    <p className="mt-2 text-2xl font-bold text-green-800">
                      {
                        selectedRecords.filter(
                          (r) => r.attendance_status === "present"
                        ).length
                      }
                    </p>
                  </div>

                  <div className="rounded-xl border bg-red-50 p-4">
                    <p className="text-xs text-red-700">Wasiokuwepo</p>
                    <p className="mt-2 text-2xl font-bold text-red-800">
                      {
                        selectedRecords.filter(
                          (r) => r.attendance_status === "absent"
                        ).length
                      }
                    </p>
                  </div>

                  <div className="rounded-xl border bg-yellow-50 p-4">
                    <p className="text-xs text-yellow-700">Waliochelewa</p>
                    <p className="mt-2 text-2xl font-bold text-yellow-800">
                      {
                        selectedRecords.filter(
                          (r) => r.attendance_status === "late"
                        ).length
                      }
                    </p>
                  </div>

                  <div className="rounded-xl border bg-blue-50 p-4">
                    <p className="text-xs text-blue-700">Wenye ruhusa</p>
                    <p className="mt-2 text-2xl font-bold text-blue-800">
                      {
                        selectedRecords.filter(
                          (r) => r.attendance_status === "excused"
                        ).length
                      }
                    </p>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
                  <div className="border-b p-4">
                    <h3 className="font-bold text-gray-900">
                      Orodha ya Wanafunzi
                    </h3>
                    <p className="mt-1 text-xs text-gray-500">
                      {selectedRecords.length} rekodi za mahudhurio
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px] text-left text-sm">
                      <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                        <tr>
                          <th className="px-4 py-3">#</th>
                          <th className="px-4 py-3">Mwanafunzi</th>
                          <th className="px-4 py-3">Namba ya mtihani</th>
                          <th className="px-4 py-3">Mahudhurio</th>
                          <th className="px-4 py-3">Maelezo</th>
                        </tr>
                      </thead>

                      <tbody className="divide-y">
                        {selectedRecords.map((record, index) => (
                          <tr key={record.id}>
                            <td className="px-4 py-3">{index + 1}</td>
                            <td className="px-4 py-3 font-medium text-gray-900">
                              {record.student_name}
                            </td>
                            <td className="px-4 py-3 text-gray-600">
                              {record.exam_number}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                  STATUS_COLORS[
                                    record.attendance_status
                                  ] ?? "bg-gray-100 text-gray-700"
                                }`}
                              >
                                {STATUS_LABELS[
                                  record.attendance_status
                                ] ?? record.attendance_status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-gray-600">
                              {record.remarks || "-"}
                            </td>
                          </tr>
                        ))}

                        {selectedRecords.length === 0 && (
                          <tr>
                            <td
                              colSpan={5}
                              className="px-4 py-8 text-center text-gray-500"
                            >
                              Hakuna rekodi za wanafunzi kwenye ripoti hii.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
          <h3 className="font-semibold text-blue-900">
            Muhtasari wa mahudhurio yote yaliyoidhinishwa
          </h3>
          <p className="mt-2 text-sm text-blue-800">
            Jumla ya rekodi: {totalRecords} • Waliopo: {presentCount} •
            Wasiokuwepo: {absentCount} • Waliochelewa: {lateCount} •
            Wenye ruhusa: {excusedCount}
          </p>
          <p className="mt-2 text-xs text-blue-700">
            Dashboard hii ni ya uangalizi. Marekebisho ya mahudhurio
            yanafanywa kupitia utaratibu wa Stream Teacher na Class Patron.
          </p>
        </div>
      </div>
    </main>
  );
}
