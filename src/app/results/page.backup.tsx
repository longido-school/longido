
"use client";

import { useState } from "react";

type Student = {
  id: string;
  full_name: string;
  exam_number: string;
  class_name: string;
};

type Exam = {
  id: string;
  exam_name: string;
  academic_year: number;
  access_fee_tsh: number;
  access_granted: boolean;
};
export default function PublicResultsPage() {
  const [term, setTerm] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
    const [exams, setExams] = useState<Exam[]>([]);
const [loadingExams, setLoadingExams] = useState(false);
const [examMessage, setExamMessage] = useState("");

  async function searchStudent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (term.trim().length < 3) {
      setError("Andika angalau herufi 3 au namba ya mtihani.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");
    setStudents([]);
    setSelectedStudent(null);

    try {
      const response = await fetch("/api/public/results/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ term: term.trim() }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.message || "Imeshindikana kutafuta mwanafunzi.");
        return;
      }

      setStudents(data.students || []);
      setMessage(data.message || "");
    } catch {
      setError("Imeshindikana kuwasiliana na server. Jaribu tena.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-900 text-3xl font-bold text-white">
            L
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            LONGIDO SECONDARY SCHOOL
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Student Examination Results Portal
          </p>
          <p className="mt-1 text-xs italic text-slate-500">
            Elimu ni ufunguo wa maisha
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-slate-900">
            Angalia Matokeo ya Mtihani
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Tafadhali tafuta mwanafunzi kwa kutumia jina lake au namba ya mtihani.
          </p>

          <form onSubmit={searchStudent} className="mt-6 space-y-4">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Jina la mwanafunzi au namba ya mtihani
              </label>
              <input
                type="text"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Mfano: John Michael au LON001"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                required
                minLength={3}
                maxLength={100}
              />
            </div>

            {error && (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-blue-900 px-5 py-3 font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Inatafuta..." : "TAFUTA MWANAFUNZI"}
            </button>
          </form>

          {message && (
            <p className="mt-5 text-sm font-medium text-slate-600">
              {message}
            </p>
          )}

          {students.length > 0 && (
            <div className="mt-5 space-y-3">
              <h3 className="font-bold text-slate-800">
                Chagua mwanafunzi sahihi
              </h3>

              {students.map((student) => (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => setSelectedStudent(student)}
                  className={`w-full rounded-xl border p-4 text-left transition ${
                    selectedStudent?.id === student.id
                      ? "border-blue-700 bg-blue-50"
                      : "border-slate-200 bg-white hover:border-blue-400"
                  }`}
                >
                  <p className="font-bold text-slate-900">
                    {student.full_name}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Exam Number: {student.exam_number}
                  </p>
                  <p className="text-sm text-slate-600">
                    Class: {student.class_name}
                  </p>
                </button>
              ))}
            </div>
          )}

          {selectedStudent && (
            <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-4">
              <p className="font-bold text-green-900">
                Mwanafunzi amechaguliwa
              </p>
              <p className="mt-1 text-sm text-green-800">
                {selectedStudent.full_name} — {selectedStudent.exam_number}
              </p>
              <p className="mt-2 text-sm text-green-800">
                Hatua inayofuata ni kuchagua mtihani na kuweka namba ya simu ya malipo.
              </p>
            </div>
          )}
        </section>

        <footer className="mt-6 text-center text-xs text-slate-500">
         © 2026 Longido Secondary School
        </footer>
      </div>
    </main>
  );
}
