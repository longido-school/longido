
"use client";

import { useEffect, useState } from "react";

type SchoolClass = {
  id: string;
  class_name: string;
  school_level: string;
};

type Assignment = {
  id: string;
  class_id: string;
  teacher_id: string;
  is_active: boolean;
  assigned_at: string;
  profiles: {
    full_name: string;
    role: string;
  } | null;
  classes: {
    class_name: string;
  } | null;
};

export default function ClassPatronsPage() {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [classId, setClassId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/class-patrons");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Imeshindikana kupata taarifa.");
      }

      setClasses(data.classes || []);
      setAssignments(data.assignments || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Hitilafu imetokea."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/class-patrons", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: fullName,
          email,
          class_id: classId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Usajili umeshindikana.");
      }

      setMessage(data.message || "Class Patron amesajiliwa.");
      setFullName("");
      setEmail("");
      setClassId("");

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Hitilafu imetokea."
      );
    } finally {
      setSaving(false);
    }
  }

  const assignedClassIds = new Set(
    assignments.map((item) => item.class_id)
  );

  const availableClasses = classes.filter(
    (schoolClass) => !assignedClassIds.has(schoolClass.id)
  );

  return (
    <main className="min-h-screen bg-slate-100 p-5 md:p-10">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-extrabold text-blue-950">
              Class Patron Management
            </h1>
            <p className="text-slate-500 mt-2">
              Register and assign Class Patrons to Secondary Forms.
            </p>
          </div>

          <a
            href="/admin"
            className="bg-blue-950 text-white px-5 py-3 rounded-lg hover:bg-blue-800"
          >
            ← Back to Dashboard
          </a>
        </div>

        {message && (
          <div className="bg-green-100 text-green-800 p-4 rounded-xl mb-5">
            {message}
          </div>
        )}

        {error && (
          <div className="bg-red-100 text-red-700 p-4 rounded-xl mb-5">
            {error}
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          <section className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-bold text-blue-950 mb-5">
              Register Class Patron
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full border rounded-lg p-3 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter email address"
                  className="w-full border rounded-lg p-3 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Assign Form
                </label>
                <select
                  required
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full border rounded-lg p-3 outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Form</option>
                  {availableClasses.map((schoolClass) => (
                    <option key={schoolClass.id} value={schoolClass.id}>
                      {schoolClass.class_name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={saving || loading || availableClasses.length === 0}
                className="w-full bg-blue-950 text-white p-3 rounded-lg font-bold hover:bg-blue-800 disabled:opacity-50"
              >
                {saving ? "Registering..." : "Register Class Patron"}
              </button>

              {availableClasses.length === 0 && !loading && (
                <p className="text-sm text-orange-600">
                  All available Forms already have an active Class Patron.
                </p>
              )}
            </form>
          </section>

          <section className="lg:col-span-2 bg-white rounded-2xl shadow-sm p-6">
            <div className="flex justify-between items-center gap-3 mb-5">
              <h2 className="text-xl font-bold text-blue-950">
                Assigned Class Patrons
              </h2>

              <button
                onClick={loadData}
                disabled={loading}
                className="text-sm bg-slate-100 px-4 py-2 rounded-lg hover:bg-slate-200"
              >
                Refresh
              </button>
            </div>

            {loading ? (
              <p className="text-slate-500">Loading records...</p>
            ) : assignments.length === 0 ? (
              <p className="text-slate-500 bg-slate-50 p-5 rounded-lg">
                No Class Patrons have been assigned yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b text-slate-500 text-sm">
                      <th className="py-3 pr-4">Class Patron</th>
                      <th className="py-3 pr-4">Assigned Form</th>
                      <th className="py-3">Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {assignments.map((assignment) => (
                      <tr key={assignment.id} className="border-b">
                        <td className="py-4 pr-4 font-semibold text-slate-800">
                          {assignment.profiles?.full_name || "Unknown"}
                        </td>
                        <td className="py-4 pr-4">
                          {assignment.classes?.class_name || "Unknown"}
                        </td>
                        <td className="py-4">
                          <span className="bg-green-100 text-green-700 text-xs font-bold px-3 py-1 rounded-full">
                            Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 mt-6">
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <p className="text-sm text-slate-500">Total Forms</p>
            <p className="text-3xl font-extrabold text-blue-950 mt-2">
              {classes.length}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm">
            <p className="text-sm text-slate-500">Assigned Forms</p>
            <p className="text-3xl font-extrabold text-green-600 mt-2">
              {assignments.length}
            </p>
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm">
            <p className="text-sm text-slate-500">Available Forms</p>
            <p className="text-3xl font-extrabold text-orange-600 mt-2">
              {availableClasses.length}
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
