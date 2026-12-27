
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type SchoolClass = {
  id: string;
  school_level: string;
  class_name: string;
};

type ClassGroup = {
  id: string;
  class_id: string;
  group_name: string;
  group_type: string;
};

type AttendanceSession = {
  id: string;
  group_id: string;
  attendance_date: string;
  status: string;
  created_at: string;
  submitted_at: string | null;
  forwarded_at: string | null;
  reviewed_at: string | null;
  academic_reviewed_at: string | null;
  academic_remarks: string | null;
  patron_corrected_at: string | null;
  patron_correction_remarks: string | null;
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

export default function ClassPatronAttendancePage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [schoolClasses, setSchoolClasses] = useState<SchoolClass[]>([]);
  const [groups, setGroups] = useState<ClassGroup[]>([]);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);

  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [correctionRemarks, setCorrectionRemarks] = useState<
    Record<string, string>
  >({});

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
          .eq("role", "class_patron")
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

      const { data: assignments, error: assignmentError } = await supabase
        .from("class_patron_assignments")
        .select("class_id")
        .eq("teacher_id", user.id)
        .eq("is_active", true);

      if (assignmentError) throw assignmentError;

      const classIds = [
        ...new Set((assignments ?? []).map((item) => item.class_id)),
      ];

      if (classIds.length === 0) {
        setSchoolClasses([]);
        setGroups([]);
        setSessions([]);
        setRecords([]);
        return;
      }

      const [classResult, groupResult] = await Promise.all([
        supabase
          .from("classes")
          .select("id, school_level, class_name")
          .in("id", classIds),

        supabase
          .from("class_groups")
          .select("id, class_id, group_name, group_type")
          .in("class_id", classIds),
      ]);

      if (classResult.error) throw classResult.error;
      if (groupResult.error) throw groupResult.error;

      const classData = (classResult.data ?? []) as SchoolClass[];
      const groupData = (groupResult.data ?? []) as ClassGroup[];

      setSchoolClasses(classData);
      setGroups(groupData);

      const groupIds = groupData.map((group) => group.id);

      if (groupIds.length === 0) {
        setSessions([]);
        setRecords([]);
        return;
      }

      const { data: sessionData, error: sessionError } = await supabase
        .from("attendance_sessions")
        .select(
          "id, group_id, attendance_date, status, created_at, submitted_at, forwarded_at, reviewed_at, academic_reviewed_at, academic_remarks, patron_corrected_at, patron_correction_remarks"
        )
        .in("group_id", groupIds)
        .in("status", [
          "submitted_to_patron",
          "submitted_to_academic",
          "returned_to_patron",
        ])
        .order("attendance_date", { ascending: false });

      if (sessionError) throw sessionError;

      const sessionDataTyped = (sessionData ?? []) as AttendanceSession[];
      setSessions(sessionDataTyped);

      const sessionIds = sessionDataTyped.map((session) => session.id);

      if (sessionIds.length === 0) {
        setRecords([]);
        return;
      }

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

      setEditValues((previous) => {
        const next = { ...previous };

        for (const record of formattedRecords) {
          if (!(record.id in next)) {
            next[record.id] = record.attendance_status;
          }
        }

        return next;
      });
    } catch (err) {
      console.error("CLASS PATRON ATTENDANCE ERROR:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Imeshindikana kupakia taarifa za mahudhurio."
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

  const getSessionRecords = (sessionId: string) =>
    records.filter((record) => record.session_id === sessionId);

  const forwardAttendance = async (session: AttendanceSession) => {
    if (session.status !== "submitted_to_patron") return;

    const confirmed = window.confirm(
      "Una uhakika unataka kuwasilisha mahudhurio haya Academic Office?"
    );

    if (!confirmed) return;

    setSendingId(session.id);
    setError("");
    setSuccess("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) throw new Error("Tafadhali ingia tena.");

      const now = new Date().toISOString();

      const { data, error: updateError } = await supabase
        .from("attendance_sessions")
        .update({
          status: "submitted_to_academic",
          reviewed_by: user.id,
          reviewed_at: now,
          forwarded_at: now,
        })
        .eq("id", session.id)
        .eq("status", "submitted_to_patron")
        .select("id")
        .maybeSingle();

      if (updateError) throw updateError;
      if (!data) {
        throw new Error(
          "Ripoti imebadilika au tayari imewasilishwa. Tafadhali refresh."
        );
      }

      setSuccess("Mahudhurio yamewasilishwa Academic Office kikamilifu.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Imeshindikana kuwasilisha."
      );
    } finally {
      setSendingId(null);
    }
  };

  const saveCorrections = async (session: AttendanceSession) => {
    if (session.status !== "returned_to_patron") return;

    const remarks = (correctionRemarks[session.id] ?? "").trim();

    if (!remarks) {
      setError("Andika maelezo ya marekebisho kabla ya kutuma tena.");
      return;
    }

    const sessionRecords = getSessionRecords(session.id);

    if (sessionRecords.length === 0) {
      setError("Hakuna rekodi za wanafunzi kwenye ripoti hii.");
      return;
    }

    const confirmed = window.confirm(
      "Unathibitisha marekebisho na kuwasilisha tena ripoti Academic Office?"
    );

    if (!confirmed) return;

    setSendingId(session.id);
    setError("");
    setSuccess("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) throw new Error("Tafadhali ingia tena.");

      // Rekebisha rekodi zilizobadilishwa wakati session bado returned_to_patron.
      for (const record of sessionRecords) {
        const newStatus =
          editValues[record.id] ?? record.attendance_status;

        if (newStatus === record.attendance_status) continue;

        const { data, error: recordError } = await supabase
          .from("attendance_records")
          .update({ attendance_status: newStatus })
          .eq("id", record.id)
          .eq("session_id", session.id)
          .select("id")
          .maybeSingle();

        if (recordError) throw recordError;

        if (!data) {
          throw new Error(
            `Imeshindikana kurekebisha rekodi ya ${record.student_name}. Hakikisha ruhusa za database zipo.`
          );
        }
      }

      const now = new Date().toISOString();

      // Baada ya marekebisho, wasilisha tena kwa Academic Office.
      const { data: updatedSession, error: sessionError } = await supabase
        .from("attendance_sessions")
        .update({
          status: "submitted_to_academic",
          reviewed_by: user.id,
          reviewed_at: now,
          forwarded_at: now,
          patron_corrected_by: user.id,
          patron_corrected_at: now,
          patron_correction_remarks: remarks,
        })
        .eq("id", session.id)
        .eq("status", "returned_to_patron")
        .select("id")
        .maybeSingle();

      if (sessionError) throw sessionError;

      if (!updatedSession) {
        throw new Error(
          "Marekebisho yamehifadhiwa lakini ripoti haikutumwa tena. Refresh ukurasa na ujaribu tena."
        );
      }

      setCorrectionRemarks((previous) => ({
        ...previous,
        [session.id]: "",
      }));

      setSuccess(
        "Marekebisho yamehifadhiwa na ripoti imetumwa tena Academic Office."
      );

      await loadData();
    } catch (err) {
      console.error("SAVE ATTENDANCE CORRECTION ERROR:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Imeshindikana kuhifadhi marekebisho."
      );
    } finally {
      setSendingId(null);
    }
  };

  const pendingCount = sessions.filter(
    (session) =>
      session.status === "submitted_to_patron" ||
      session.status === "returned_to_patron"
  ).length;

  const returnedCount = sessions.filter(
    (session) => session.status === "returned_to_patron"
  ).length;

  const forwardedCount = sessions.filter(
    (session) => session.status === "submitted_to_academic"
  ).length;

  if (loading) {
    return (
      <main className="min-h-screen p-6">
        <div className="mx-auto max-w-6xl text-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-700 mx-auto" />
          <p className="mt-4 text-gray-600">
            Inapakia taarifa za mahudhurio...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Usimamizi wa Mahudhurio
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Kagua taarifa za Stream Teachers na ziwasilishe Academic Office.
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

        {success && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Ripoti zinazosubiri</p>
            <p className="mt-2 text-3xl font-bold text-gray-900">
              {pendingCount}
            </p>
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Zimerudishwa kwa marekebisho</p>
            <p className="mt-2 text-3xl font-bold text-orange-600">
              {returnedCount}
            </p>
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Zilizopelekwa Academic</p>
            <p className="mt-2 text-3xl font-bold text-green-700">
              {forwardedCount}
            </p>
          </div>
        </div>

        {sessions.length === 0 ? (
          <div className="rounded-xl border bg-white p-10 text-center shadow-sm">
            <h2 className="font-semibold text-gray-800">
              Hakuna ripoti za mahudhurio
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              Ripoti za Stream Teachers zitaonekana hapa zitakapowasilishwa.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {sessions.map((session) => {
              const group = getGroup(session.group_id);
              const schoolClass = group
                ? getClass(group.class_id)
                : undefined;
              const sessionRecords = getSessionRecords(session.id);
              const isReturned = session.status === "returned_to_patron";
              const isForwarded =
                session.status === "submitted_to_academic";
              const isPending = session.status === "submitted_to_patron";

              const counts = {
                present: sessionRecords.filter(
                  (r) => r.attendance_status === "present"
                ).length,
                absent: sessionRecords.filter(
                  (r) => r.attendance_status === "absent"
                ).length,
                late: sessionRecords.filter(
                  (r) => r.attendance_status === "late"
                ).length,
                excused: sessionRecords.filter(
                  (r) => r.attendance_status === "excused"
                ).length,
              };

              return (
                <section
                  key={session.id}
                  className="overflow-hidden rounded-xl border bg-white shadow-sm"
                >
                  <div className="border-b p-4 md:p-5">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div>
                        <h2 className="text-lg font-bold text-gray-900">
                          {group?.group_name ?? "Kundi"}
                          {schoolClass
                            ? ` — ${schoolClass.class_name}`
                            : ""}
                        </h2>

                        <p className="mt-1 text-sm text-gray-500">
                          {group?.group_type ?? ""} • Tarehe:{" "}
                          {session.attendance_date}
                        </p>
                      </div>

                      <span
                        className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                          isReturned
                            ? "bg-orange-100 text-orange-800"
                            : isForwarded
                              ? "bg-green-100 text-green-800"
                              : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {isReturned
                          ? "Imerejeshwa kwa marekebisho"
                          : isForwarded
                            ? "Imewasilishwa Academic"
                            : "Inasubiri kuwasilishwa"}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-lg bg-green-50 p-3">
                        <p className="text-xs text-green-700">Waliopo</p>
                        <p className="text-xl font-bold text-green-800">
                          {counts.present}
                        </p>
                      </div>
                      <div className="rounded-lg bg-red-50 p-3">
                        <p className="text-xs text-red-700">Wasiokuwepo</p>
                        <p className="text-xl font-bold text-red-800">
                          {counts.absent}
                        </p>
                      </div>
                      <div className="rounded-lg bg-yellow-50 p-3">
                        <p className="text-xs text-yellow-700">Waliochelewa</p>
                        <p className="text-xl font-bold text-yellow-800">
                          {counts.late}
                        </p>
                      </div>
                      <div className="rounded-lg bg-blue-50 p-3">
                        <p className="text-xs text-blue-700">Wenye ruhusa</p>
                        <p className="text-xl font-bold text-blue-800">
                          {counts.excused}
                        </p>
                      </div>
                    </div>
                  </div>

                  {isReturned && (
                    <div className="border-b border-orange-200 bg-orange-50 p-4">
                      <h3 className="font-semibold text-orange-900">
                        Maelekezo kutoka Academic Office
                      </h3>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-orange-900">
                        {session.academic_remarks ||
                          "Hakuna maelezo yaliyowekwa. Tafadhali wasiliana na Academic Office."}
                      </p>
                    </div>
                  )}

                  {isForwarded && (
                    <div className="border-b border-green-200 bg-green-50 p-4 text-sm text-green-800">
                      Ripoti hii tayari imewasilishwa Academic Office.
                      {session.forwarded_at && (
                        <p className="mt-1 text-xs">
                          Tarehe ya kuwasilisha:{" "}
                          {new Date(session.forwarded_at).toLocaleString()}
                        </p>
                      )}
                      {session.patron_correction_remarks && (
                        <p className="mt-2">
                          Maelezo ya marekebisho:{" "}
                          {session.patron_correction_remarks}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[650px] text-left text-sm">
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
                        {sessionRecords.map((record, index) => (
                          <tr key={record.id}>
                            <td className="px-4 py-3">{index + 1}</td>
                            <td className="px-4 py-3 font-medium text-gray-900">
                              {record.student_name}
                            </td>
                            <td className="px-4 py-3 text-gray-600">
                              {record.exam_number}
                            </td>
                            <td className="px-4 py-3">
                              {isReturned ? (
                                <select
                                  value={
                                    editValues[record.id] ??
                                    record.attendance_status
                                  }
                                  onChange={(event) =>
                                    setEditValues((previous) => ({
                                      ...previous,
                                      [record.id]: event.target.value,
                                    }))
                                  }
                                  className="rounded-lg border border-orange-300 bg-white px-3 py-2 text-sm"
                                >
                                  <option value="present">Yupo</option>
                                  <option value="absent">Hakuwepo</option>
                                  <option value="late">Amechelewa</option>
                                  <option value="excused">Ana ruhusa</option>
                                </select>
                              ) : (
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
                              )}
                            </td>
                            <td className="px-4 py-3 text-gray-600">
                              {record.remarks || "-"}
                            </td>
                          </tr>
                        ))}

                        {sessionRecords.length === 0 && (
                          <tr>
                            <td
                              colSpan={5}
                              className="px-4 py-8 text-center text-gray-500"
                            >
                              Hakuna rekodi za wanafunzi.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {isReturned && (
                    <div className="space-y-3 border-t bg-orange-50/50 p-4">
                      <div>
                        <label
                          htmlFor={`correction-${session.id}`}
                          className="mb-2 block text-sm font-semibold text-gray-800"
                        >
                          Maelezo ya marekebisho ya Class Patron *
                        </label>

                        <textarea
                          id={`correction-${session.id}`}
                          value={correctionRemarks[session.id] ?? ""}
                          onChange={(event) =>
                            setCorrectionRemarks((previous) => ({
                              ...previous,
                              [session.id]: event.target.value,
                            }))
                          }
                          rows={3}
                          placeholder="Eleza marekebisho uliyofanya na sababu zake..."
                          className="w-full rounded-lg border border-gray-300 bg-white p-3 text-sm outline-none focus:border-blue-500"
                        />
                      </div>

                      <button
                        onClick={() => saveCorrections(session)}
                        disabled={sendingId === session.id}
                        className="w-full rounded-lg bg-orange-600 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                      >
                        {sendingId === session.id
                          ? "Inahifadhi na kutuma..."
                          : "Hifadhi Marekebisho na Tuma Tena"}
                      </button>
                    </div>
                  )}

                  {isPending && (
                    <div className="border-t bg-gray-50 p-4">
                      <button
                        onClick={() => forwardAttendance(session)}
                        disabled={sendingId === session.id}
                        className="w-full rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                      >
                        {sendingId === session.id
                          ? "Inawasilisha..."
                          : "Kagua na Wasilisha Academic Office"}
                      </button>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
