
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

const classes = [
  { label: "FORM ONE", value: "form one" },
  { label: "FORM TWO", value: "form two" },
  { label: "FORM THREE", value: "form three" },
  { label: "FORM FOUR", value: "form four" },
  { label: "FORM FIVE", value: "form five" },
  { label: "FORM SIX", value: "form six" },
];

const networks = [
  { label: "Airtel Money", value: "AirtelMoney" },
  { label: "Mixx by Yas", value: "TigoPesa" },
  { label: "HaloPesa", value: "HaloPesa" },
  { label: "M-Pesa", value: "Mpesa" },
];

export default function PublicResultsPage() {
  const [selectedClass, setSelectedClass] = useState("");

  const [term, setTerm] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] =
    useState<Student | null>(null);

  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExam, setSelectedExam] =
    useState<Exam | null>(null);

  const [phoneNumber, setPhoneNumber] = useState("");
  const [selectedNetwork, setSelectedNetwork] =
    useState("AirtelMoney");

  const [loading, setLoading] = useState(false);
  const [loadingExams, setLoadingExams] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [examMessage, setExamMessage] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");
  const [paymentError, setPaymentError] = useState("");

  function resetResults() {
    setTerm("");
    setStudents([]);
    setSelectedStudent(null);
    setExams([]);
    setSelectedExam(null);
    setPhoneNumber("");
    setPaymentMessage("");
    setPaymentError("");
    setError("");
    setMessage("");
    setExamMessage("");
  }

  function chooseClass(className: string) {
    setSelectedClass(className);
    resetResults();
  }

  async function searchStudent(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!selectedClass) {
      setError("Tafadhali chagua kidato kwanza.");
      return;
    }

    if (term.trim().length < 3) {
      setError("Andika angalau herufi 3 au namba ya mtihani.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");
    setExamMessage("");
    setStudents([]);
    setSelectedStudent(null);
    setExams([]);
    setSelectedExam(null);
    setPaymentMessage("");
    setPaymentError("");

    try {
      const response = await fetch(
        "/api/public/results/lookup",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            term: term.trim(),
            class_name: selectedClass,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(
          data.message || "Imeshindikana kutafuta mwanafunzi."
        );
        return;
      }

      setStudents(data.students || []);
      setMessage(data.message || "");
    } catch {
      setError(
        "Imeshindikana kuwasiliana na server. Jaribu tena."
      );
    } finally {
      setLoading(false);
    }
  }

  async function selectStudent(student: Student) {
    setSelectedStudent(student);
    setExams([]);
    setSelectedExam(null);
    setExamMessage("");
    setPaymentMessage("");
    setPaymentError("");
    setError("");
    setLoadingExams(true);

    try {
      const response = await fetch(
        "/api/public/results/exams",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            student_id: student.id,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        setExamMessage(
          data.message ||
            "Imeshindikana kupata mitihani ya mwanafunzi."
        );
        return;
      }

      setExams(data.exams || []);
      setExamMessage(
        data.message ||
          "Chagua mtihani unaotaka kuona matokeo."
      );
    } catch {
      setExamMessage(
        "Imeshindikana kuwasiliana na server. Jaribu tena."
      );
    } finally {
      setLoadingExams(false);
    }
  }

  async function initiatePayment(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!selectedStudent || !selectedExam) {
      setPaymentError("Chagua mwanafunzi na mtihani kwanza.");
      return;
    }

    if (!phoneNumber.trim()) {
      setPaymentError("Ingiza namba ya simu ya malipo.");
      return;
    }

    setPaymentLoading(true);
    setPaymentError("");
    setPaymentMessage("");

    try {
      const response = await fetch(
        "/api/public/results/payment",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            student_id: selectedStudent.id,
            exam_id: selectedExam.id,
            phone_number: phoneNumber.trim(),
            network: selectedNetwork,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        if (data.already_paid) {
          setPaymentMessage(
            "Mtihani huu tayari umelipiwa. Tunathibitisha ruhusa yako."
          );

          await selectStudent(selectedStudent);
          setSelectedExam(null);
          return;
        }

        setPaymentError(
          data.message || "Imeshindikana kuanzisha malipo."
        );
        return;
      }

      if (data.already_paid) {
        setPaymentMessage(data.message);
        await selectStudent(selectedStudent);
        setSelectedExam(null);
        return;
      }

      setPaymentMessage(
        data.message ||
          "Ombi la malipo limetumwa. Tafadhali angalia simu yako."
      );
    } catch {
      setPaymentError(
        "Imeshindikana kuwasiliana na huduma ya malipo. Hakiki hali ya ombi kabla ya kujaribu tena."
      );
    } finally {
      setPaymentLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <header className="mb-8 text-center">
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
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-slate-900">
            Angalia Matokeo ya Mtihani
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Chagua kidato cha mwanafunzi ili kutafuta jina au
            namba yake ya mtihani.
          </p>

          {/* CLASS SELECTION */}
          <div className="mt-6">
            <h3 className="mb-3 text-sm font-bold text-slate-800">
              CHAGUA KIDATO
            </h3>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {classes.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => chooseClass(item.value)}
                  className={`rounded-xl border px-3 py-4 text-sm font-bold transition ${
                    selectedClass === item.value
                      ? "border-blue-900 bg-blue-900 text-white shadow-md"
                      : "border-slate-200 bg-white text-slate-800 hover:border-blue-500 hover:bg-blue-50"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* STUDENT SEARCH */}
          {selectedClass && (
            <div className="mt-7 border-t border-slate-200 pt-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-bold text-blue-900">
                  {selectedClass.toUpperCase()}
                </h3>

                <button
                  type="button"
                  onClick={() => chooseClass("")}
                  className="text-sm font-semibold text-red-700 hover:underline"
                >
                  Badilisha kidato
                </button>
              </div>

              <form
                onSubmit={searchStudent}
                className="space-y-4"
              >
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Jina la mwanafunzi au namba ya mtihani
                  </label>

                  <input
                    type="text"
                    value={term}
                    onChange={(event) =>
                      setTerm(event.target.value)
                    }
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
                  {loading
                    ? "Inatafuta..."
                    : "TAFUTA MWANAFUNZI"}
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
                      disabled={loadingExams}
                      onClick={() => selectStudent(student)}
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
      Mwanafunzi anaepatikana
    </p>

    <p className="mt-1 text-sm text-green-800">
      {selectedStudent.full_name} — {selectedStudent.exam_number}
    </p>
  </div>
)}

              {loadingExams && (
                <p className="mt-5 text-center text-sm text-blue-800">
                  Inatafuta mitihani...
                </p>
              )}

              {examMessage && !loadingExams && (
                <p className="mt-5 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
                  {examMessage}
                </p>
              )}

              {/* AVAILABLE EXAMS */}
              {exams.length > 0 && (
                <div className="mt-6 space-y-3">
                  <h3 className="font-bold text-slate-900">
                    Matokeo yaliyochapishwa
                  </h3>

                  {exams.map((exam) => (
                    <div
                      key={exam.id}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <p className="font-bold text-slate-900">
                        {exam.exam_name}
                      </p>

                      <p className="mt-1 text-sm text-slate-600">
                        Academic Year: {exam.academic_year}
                      </p>

                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        Ada: TSh{" "}
                        {exam.access_fee_tsh.toLocaleString("en-US")}
                      </p>

                      {exam.access_granted ? (
                        <p className="mt-3 text-sm font-semibold text-green-700">
                          ✓ Tayari imelipiwa
                        </p>
                      ) : (
                        <div className="mt-3">
                          <p className="text-sm font-semibold text-orange-700">
                            Malipo yanahitajika
                          </p>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedExam(exam);
                              setPaymentError("");
                              setPaymentMessage("");
                            }}
                            className="mt-3 w-full rounded-lg bg-blue-900 px-4 py-3 font-semibold text-white hover:bg-blue-800"
                          >
                            TAZAMA MATOKEO
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* PAYMENT FORM */}
              {selectedExam && selectedStudent && (
                <form
                  onSubmit={initiatePayment}
                  className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-5"
                >
                  <h3 className="text-lg font-bold text-slate-900">
                    Lipa Ada ya Mtihani
                  </h3>

                  <p className="mt-3 text-sm text-slate-700">
                    Mwanafunzi: {selectedStudent.full_name}
                  </p>

                  <p className="text-sm text-slate-700">
                    Mtihani: {selectedExam.exam_name}
                  </p>

                  <p className="mt-2 text-lg font-extrabold text-blue-900">
                    TSh{" "}
                    {selectedExam.access_fee_tsh.toLocaleString("en-US")}
                  </p>

                  <label className="mt-4 block text-sm font-semibold text-slate-700">
                    Chagua mtandao wa malipo
                  </label>

                  <select
                    value={selectedNetwork}
                    onChange={(event) =>
                      setSelectedNetwork(event.target.value)
                    }
                    className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-blue-600"
                  >
                    {networks.map((network) => (
                      <option
                        key={network.value}
                        value={network.value}
                      >
                        {network.label}
                      </option>
                    ))}
                  </select>

                  <label className="mt-4 block text-sm font-semibold text-slate-700">
                    Namba ya simu ya malipo
                  </label>

                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(event) => {
                      setPhoneNumber(event.target.value);
                      setPaymentError("");
                    }}
                    placeholder="Mfano: 07XXXXXXXX"
                    className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    required
                  />

                  {paymentError && (
                    <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                      {paymentError}
                    </p>
                  )}

                  {paymentMessage && (
                    <p className="mt-3 rounded-lg bg-green-50 p-3 text-sm text-green-800">
                      {paymentMessage}
                    </p>
                  )}

                  <p className="mt-3 text-xs leading-5 text-slate-600">
                    Utapokea ombi la malipo kwenye simu yako.
                    PIN utaingiza kwenye simu yako, siyo kwenye
                    tovuti hii.
                  </p>

                  <button
                    type="submit"
                    disabled={paymentLoading}
                    className="mt-5 w-full rounded-xl bg-blue-900 px-5 py-3 font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {paymentLoading
                      ? "Inatuma ombi..."
                      : "ENDELEA NA MALIPO"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedExam(null);
                      setPaymentError("");
                      setPaymentMessage("");
                    }}
                    className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    GHAIRI
                  </button>
                </form>
              )}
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
