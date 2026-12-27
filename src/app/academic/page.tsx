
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
  reviewed_at: string | null;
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
};

type Student = {
  id: string;
  full_name: string;
  exam_number: string;
};

type Report = {
  session: AttendanceSession;
  groupName: string;
  groupType: string;
  className: string;
  schoolLevel: string;
  records: {
    studentName: string;
    examNumber: string;
    status: string;
  }[];
};

export default function AcademicPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [reports, setReports] = useState<Report[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [remarks, setRemarks] = useState("");
  const [processing, setProcessing] = useState(false);

  const selectedReport =
    reports.find((report) => report.session.id === selectedReportId) ?? null;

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

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, is_active")
        .eq("id", user.id)
        .single();

      if (profileError) throw profileError;

      if (!profile || profile.is_active !== true) {
        router.replace("/login");
        return;
      }

      const { data: academicRole, error: roleError } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", user.id)
        .eq("role", "academic")
        .eq("is_active", true)
        .maybeSingle();

      if (roleError) throw roleError;

      if (!academicRole) {
        setError("Akaunti hii haina role hai ya Academic Office.");
        setReports([]);
        return;
      }

      const { data: sessions, error: sessionError } = await supabase
        .from("attendance_sessions")
        .select(
          "id, group_id, attendance_date, status, created_at, forwarded_at, reviewed_at"
        )
        .eq("status", "submitted_to_academic")
        .order("attendance_date", { ascending: false });

      if (sessionError) throw sessionError;

      if (!sessions || sessions.length === 0) {
        setReports([]);
        setSelectedReportId(null);
        return;
      }

      const groupIds = [...new Set(sessions.map((s) => s.group_id))];

      const { data: groups, error: groupError } = await supabase
        .from("class_groups")
        .select("id, class_id, group_name, group_type")
        .in("id", groupIds);

      if (groupError) throw groupError;

      const groupList = (groups || []) as ClassGroup[];
      const classIds = [...new Set(groupList.map((g) => g.class_id))];

      let classList: SchoolClass[] = [];

      if (classIds.length > 0) {
        const { data: classes, error: classError } = await supabase
          .from("classes")
          .select("id, class_name, school_level")
          .in("id", classIds);

        if (classError) throw classError;
        classList = (classes || []) as SchoolClass[];
      }

      const sessionIds = sessions.map((s) => s.id);

      const { data: attendanceRecords, error: recordsError } = await supabase
        .from("attendance_records")
        .select("id, session_id, student_id, attendance_status")
        .in("session_id", sessionIds);

      if (recordsError) throw recordsError;

      const records = (attendanceRecords || []) as AttendanceRecord[];
      const studentIds = [...new Set(records.map((r) => r.student_id))];

      let students: Student[] = [];

      if (studentIds.length > 0) {
        const { data: studentData, error: studentError } = await supabase
          .from("students")
          .select("id, full_name, exam_number")
          .in("id", studentIds);

        if (studentError) throw studentError;
        students = (studentData || []) as Student[];
      }

      const reportData: Report[] = sessions.map((session) => {
        const group = groupList.find((g) => g.id === session.group_id);
        const schoolClass = classList.find(
          (c) => c.id === group?.class_id
        );

        const sessionRecords = records
          .filter((r) => r.session_id === session.id)
          .map((record) => {
            const student = students.find(
              (s) => s.id === record.student_id
            );

            return {
              studentName: student?.full_name || "Unknown Student",
              examNumber: student?.exam_number || "-",
              status: record.attendance_status,
            };
          });

        return {
          session,
          groupName: group?.group_name || "Unknown Group",
          groupType: group?.group_type || "-",
          className: schoolClass?.class_name || "-",
          schoolLevel: schoolClass?.school_level || "-",
          records: sessionRecords,
        };
      });

      setReports(reportData);

      // Ondoa report iliyochaguliwa ikiwa haipo tena kwenye orodha.
      setSelectedReportId((currentId) =>
        currentId &&
        reportData.some((r) => r.session.id === currentId)
          ? currentId
          : null
      );
      
} catch (err: unknown) {
  console.error(
    "ACADEMIC DASHBOARD ERROR:",
    JSON.stringify(err, Object.getOwnPropertyNames(err as object), 2)
  );

  const message =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err !== null
        ? JSON.stringify(err)
        : String(err);

  setError(message || "Imeshindwa kupakia taarifa za Academic Office.");
}
finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const reviewReport = async (decision: "approve" | "return") => {
    if (!selectedReport || processing) return;

    if (decision === "return" && !remarks.trim()) {
      setError("Andika sababu ya kurudisha ripoti kwa Class Patron.");
      return;
    }

    const confirmed =
      decision === "approve"
        ? window.confirm(
            "Una uhakika unataka kuidhinisha ripoti hii na kuipeleka kwa Headmaster?"
          )
        : window.confirm(
            "Una uhakika unataka kurudisha ripoti hii kwa Class Patron?"
          );

    if (!confirmed) return;

    setProcessing(true);
    setError("");
    setSuccess("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: role, error: roleError } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", user.id)
        .eq("role", "academic")
        .eq("is_active", true)
        .maybeSingle();

      if (roleError) throw roleError;
      if (!role) throw new Error("Huna ruhusa ya Academic Office.");

      const newStatus =
        decision === "approve"
          ? "approved_by_academic"
          : "returned_to_patron";

      const { data: updated, error: updateError } = await supabase
        .from("attendance_sessions")
        .update({
          status: newStatus,
          academic_reviewed_by: user.id,
          academic_reviewed_at: new Date().toISOString(),
          academic_remarks: remarks.trim() || null,
        })
        .eq("id", selectedReport.session.id)
        .eq("status", "submitted_to_academic")
        .select("id")
        .maybeSingle();

      if (updateError) throw updateError;

      if (!updated) {
        throw new Error(
          "Ripoti haikubadilishwa. Inaweza kuwa tayari imefanyiwa kazi au huna ruhusa."
        );
      }

      setSuccess(
        decision === "approve"
          ? "Ripoti imeidhinishwa na kupelekwa kwa Headmaster."
          : "Ripoti imerudishwa kwa Class Patron kwa marekebisho."
      );

      setSelectedReportId(null);
      setRemarks("");

      await loadData();
    } catch (err) {
      console.error("ACADEMIC REVIEW ERROR:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Imeshindikana kuhifadhi uamuzi."
      );
    } finally {
      setProcessing(false);
    }
  };

  const totalStudents = reports.reduce(
    (sum, report) => sum + report.records.length,
    0
  );

  const countStatus = (status: string) =>
    reports.reduce(
      (sum, report) =>
        sum +
        report.records.filter((r) => r.status === status).length,
      0
    );

  const formatDate = (date: string) =>
    new Date(date + "T00:00:00").toLocaleDateString("en-GB");

  const statusLabel = (status: string) => {
    switch (status) {
      case "present":
        return "Present";
      case "absent":
        return "Absent";
      case "late":
        return "Late";
      case "excused":
        return "Excused";
      default:
        return status;
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-6">
        <div className="mx-auto max-w-7xl">
          <p className="text-gray-600">
            Loading Academic Office Dashboard...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Academic Office
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Attendance Reports received from Class Patrons
            </p>
          </div>

          <button
            onClick={() => void loadData()}
            disabled={loading || processing}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Refresh Reports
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

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Pending Reports</p>
            <p className="mt-2 text-3xl font-bold text-blue-700">
              {reports.length}
            </p>
          </div>
          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Students</p>
            <p className="mt-2 text-3xl font-bold text-gray-900">
              {totalStudents}
            </p>
          </div>
          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Present</p>
            <p className="mt-2 text-3xl font-bold text-green-600">
              {countStatus("present")}
            </p>
          </div>
          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Absent</p>
            <p className="mt-2 text-3xl font-bold text-red-600">
              {countStatus("absent")}
            </p>
          </div>
          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Late / Excused</p>
            <p className="mt-2 text-3xl font-bold text-orange-600">
              {countStatus("late") + countStatus("excused")}
            </p>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <div className="border-b p-5">
            <h2 className="text-lg font-bold text-gray-900">
              Pending Attendance Reports
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Review each report before forwarding it to the Headmaster.
            </p>
          </div>

          {reports.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-semibold text-gray-700">
                No pending attendance reports.
              </p>
              <p className="mt-2 text-sm text-gray-500">
                Reports submitted by Class Patrons will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[750px] text-left text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4">Class</th>
                    <th className="px-5 py-4">Stream / Combination</th>
                    <th className="px-5 py-4">Students</th>
                    <th className="px-5 py-4">Present</th>
                    <th className="px-5 py-4">Absent</th>
                    <th className="px-5 py-4">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {reports.map((report) => (
                    <tr key={report.session.id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        {formatDate(report.session.attendance_date)}
                      </td>
                      <td className="px-5 py-4 font-medium capitalize">
                        {report.className}
                      </td>
                      <td className="px-5 py-4">
                        <span className="font-semibold">
                          {report.groupName}
                        </span>
                        <span className="ml-2 text-xs text-gray-500">
                          ({report.groupType})
                        </span>
                      </td>
                      <td className="px-5 py-4">{report.records.length}</td>
                      <td className="px-5 py-4 font-semibold text-green-600">
                        {report.records.filter((r) => r.status === "present").length}
                      </td>
                      <td className="px-5 py-4 font-semibold text-red-600">
                        {report.records.filter((r) => r.status === "absent").length}
                      </td>
                      <td className="px-5 py-4">
                        <button
                          onClick={() => {
                            setSelectedReportId(report.session.id);
                            setRemarks("");
                            setError("");
                            setSuccess("");
                          }}
                          className="rounded-lg bg-blue-50 px-3 py-2 font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          Review Report
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {selectedReport && (
          <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Review Attendance Report
                </h2>
                <p className="mt-1 text-sm text-gray-600">
                  {selectedReport.className} - {selectedReport.groupName} |{" "}
                  {formatDate(selectedReport.session.attendance_date)}
                </p>
              </div>
              <button
                onClick={() => setSelectedReportId(null)}
                disabled={processing}
                className="rounded-lg border px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Close Details
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
              {["present", "absent", "late", "excused"].map((status) => (
                <div key={status} className="rounded-lg bg-gray-50 p-4">
                  <p className="text-sm capitalize text-gray-500">
                    {statusLabel(status)}
                  </p>
                  <p className="mt-1 text-2xl font-bold text-gray-900">
                    {selectedReport.records.filter((r) => r.status === status).length}
                  </p>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-5 py-3">Student Name</th>
                    <th className="px-5 py-3">Exam Number</th>
                    <th className="px-5 py-3">Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {selectedReport.records.map((record, index) => (
                    <tr key={`${record.examNumber}-${index}`}>
                      <td className="px-5 py-3 font-medium">
                        {record.studentName}
                      </td>
                      <td className="px-5 py-3">{record.examNumber}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            record.status === "present"
                              ? "bg-green-100 text-green-700"
                              : record.status === "absent"
                              ? "bg-red-100 text-red-700"
                              : record.status === "late"
                              ? "bg-orange-100 text-orange-700"
                              : "bg-blue-100 text-blue-700"
                          }`}
                        >
                          {statusLabel(record.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-4 border-t p-5">
              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Academic Remarks / Correction Instructions
                </label>
                <textarea
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                  rows={3}
                  disabled={processing}
                  placeholder="Andika sababu au maelekezo hapa. Inahitajika ikiwa unarudisha ripoti."
                  className="w-full rounded-lg border border-gray-300 p-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
                />
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                <button
                  onClick={() => void reviewReport("return")}
                  disabled={processing}
                  className="rounded-lg bg-orange-600 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {processing ? "Processing..." : "Return for Correction"}
                </button>
                <button
                  onClick={() => void reviewReport("approve")}
                  disabled={processing}
                  className="rounded-lg bg-green-600 px-5 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                >
                  {processing ? "Processing..." : "Approve & Send to Headmaster"}
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
