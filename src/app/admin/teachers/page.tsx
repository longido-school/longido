
"use client";

import { useCallback, useEffect, useState } from "react";

type SchoolClass = {
  id: string;
  school_level: string;
  class_name: string;
};

type Teacher = {
  id: string;
  full_name: string;
  created_at: string;
};

type Assignment = {
  id: string;
  teacher_id: string;
  class_id: string;
};

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/teachers", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Imeshindikana kupata taarifa.");
      }

      setTeachers(result.teachers || []);
      setClasses(result.classes || []);
      setAssignments(result.assignments || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kuna tatizo la kupata taarifa."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function toggleClass(classId: string) {
    setSelectedClasses((current) =>
      current.includes(classId)
        ? current.filter((id) => id !== classId)
        : [...current, classId]
    );
  }

  async function registerTeacher(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/teachers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: fullName,
          email,
          class_ids: selectedClasses,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Usajili umeshindikana.");
      }

      setMessage(result.message || "Mwalimu amesajiliwa.");
      setFullName("");
      setEmail("");
      setSelectedClasses([]);

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kuna tatizo wakati wa usajili."
      );
    } finally {
      setSaving(false);
    }
  }

  function getTeacherClasses(teacherId: string) {
    const teacherClassIds = assignments
      .filter((item) => item.teacher_id === teacherId)
      .map((item) => item.class_id);

    return classes
      .filter((item) => teacherClassIds.includes(item.id))
      .map((item) => item.class_name);
  }

  return (
    <main className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 md:text-3xl">
              Teacher Management
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              Sajili walimu na wapangie madarasa ya Secondary.
            </p>
          </div>

          <a
            href="/admin"
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
          >
            ← Back to Dashboard
          </a>
        </div>

        {message && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            {message}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm md:p-7">
          <h2 className="mb-6 text-xl font-bold text-gray-900">
            Register New Teacher
          </h2>

          <form onSubmit={registerTeacher} className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter teacher's full name"
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teacher@example.com"
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <label className="text-sm font-semibold text-gray-700">
                  Assign Classes
                </label>
                <span className="text-xs text-gray-500">
                  Selected: {selectedClasses.length}
                </span>
              </div>

              {classes.length === 0 ? (
                <p className="rounded-lg bg-yellow-50 p-4 text-sm text-yellow-800">
                  Hakuna madarasa ya Secondary yaliyopatikana.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
                  {classes.map((schoolClass) => (
                    <label
                      key={schoolClass.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm ${
                        selectedClasses.includes(schoolClass.id)
                          ? "border-blue-500 bg-blue-50 text-blue-800"
                          : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedClasses.includes(schoolClass.id)}
                        onChange={() => toggleClass(schoolClass.id)}
                        className="h-4 w-4 accent-blue-600"
                      />
                      <span>{schoolClass.class_name}</span>
                    </label>
                  ))}
                </div>
              )}

              <p className="mt-2 text-xs text-gray-500">
                Unaweza kumpangia mwalimu darasa moja au zaidi.
              </p>
            </div>

            <button
              type="submit"
              disabled={saving || loading}
              className="rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Registering..." : "Register Teacher"}
            </button>
          </form>
        </section>

        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 p-5">
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                Registered Teachers
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Total Teachers: {teachers.length}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {loading ? "Loading..." : "Refresh"}
            </button>
          </div>

          {loading ? (
            <p className="p-8 text-center text-gray-500">
              Loading teachers...
            </p>
          ) : teachers.length === 0 ? (
            <p className="p-8 text-center text-gray-500">
              No teachers registered yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-5 py-4 font-semibold">#</th>
                    <th className="px-5 py-4 font-semibold">Teacher Name</th>
                    <th className="px-5 py-4 font-semibold">Assigned Classes</th>
                    <th className="px-5 py-4 font-semibold">Date Registered</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {teachers.map((teacher, index) => {
                    const teacherClasses = getTeacherClasses(teacher.id);

                    return (
                      <tr key={teacher.id} className="hover:bg-gray-50">
                        <td className="px-5 py-4 text-gray-500">
                          {index + 1}
                        </td>
                        <td className="px-5 py-4 font-semibold text-gray-900">
                          {teacher.full_name}
                        </td>
                        <td className="px-5 py-4 text-gray-700">
                          {teacherClasses.length > 0
                            ? teacherClasses.join(", ")
                            : "Not assigned"}
                        </td>
                        <td className="px-5 py-4 text-gray-600">
                          {new Date(teacher.created_at).toLocaleDateString(
                            "en-GB"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
