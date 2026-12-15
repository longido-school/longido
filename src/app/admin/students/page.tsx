
"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { supabase } from "@/lib/supabase";

type Student = {
  id: string;
  full_name: string;
  exam_number: string;
  class_name: string;
  gender: string;
  parent_phone: string;
};

export default function StudentRegistration() {
  const [students, setStudents] = useState<Student[]>([]);
  type SchoolClass = {
  id: string;
  school_level: string;
  class_name: string;
};

const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [name, setName] = useState("");
  const [examNumber, setExamNumber] = useState("");
  const [className, setClassName] = useState("");
  const [gender, setGender] = useState("");
  const [parentPhone, setParentPhone] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [search, setSearch] = useState("");
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editName, setEditName] = useState("");
  const [editExamNumber, setEditExamNumber] = useState("");
  const [editClassName, setEditClassName] = useState("");
  const [editGender, setEditGender] = useState("");
  const [editParentPhone, setEditParentPhone] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingStudentId, setDeletingStudentId] = useState<string | null>(null);

type ExcelStudent = {
  full_name: string;
  exam_number: string;
  class_name: string;
  gender: string;
  parent_phone: string;
};

const [excelStudents, setExcelStudents] = useState<ExcelStudent[]>([]);
const [excelMessage, setExcelMessage] = useState("");
const [excelLoading, setExcelLoading] = useState(false);
const [existingExamNumbers, setExistingExamNumbers] = useState<string[]>([]);
const [excelChecked, setExcelChecked] = useState(false);

useEffect(() => {
  async function checkExistingStudents() {
    if (excelStudents.length === 0) {
      setExistingExamNumbers([]);
      setExcelChecked(false);
      return;
    }

    setExcelChecked(false);

    const { data, error } = await supabase
      .from("students")
      .select("exam_number");

    if (error) {
      setExcelMessage("Imeshindikana kukagua wanafunzi waliopo.");
      setExcelChecked(false);
      return;
    }

    setExistingExamNumbers(
      (data || []).map((student) =>
        student.exam_number.trim().toLowerCase()
      )
    );

    setExcelChecked(true);
  }

  checkExistingStudents();
}, [excelStudents]);
const [excelFileName, setExcelFileName] = useState("");


  async function loadStudents() {
    setFetching(true);

    const { data, error } = await supabase
      .from("students")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage("Failed to load students: " + error.message);
    } else {
      setStudents(data || []);
    }

    setFetching(false);
  }
function handleExcelUpload(event: React.ChangeEvent<HTMLInputElement>) {
  const file = event.target.files?.[0];

  if (!file) return;

  setExcelFileName(file.name);
  setExcelMessage("");
  setExcelStudents([]);

  const reader = new FileReader();

  reader.onload = (e) => {
    try {
      const data = e.target?.result;

      if (!data) {
        setExcelMessage("Imeshindikana kusoma faili.");
        return;
      }

      const workbook = XLSX.read(data, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        sheet,
        { defval: "" }
      );

      const students: ExcelStudent[] = rows.map((row) => {
        const normalized: Record<string, string> = {};

        Object.keys(row).forEach((key) => {
          normalized[key.trim().toLowerCase()] = String(row[key]).trim();
        });

        return {
          full_name:
            normalized["student name"] || normalized["full name"] || "",
          exam_number:
            normalized["examination number"] ||
            normalized["exam number"] || "",
          class_name:
            normalized["class / form"] ||
            normalized["class"] ||
            normalized["form"] || "",
          gender: normalized["gender"] || "",
          parent_phone:
            normalized["parent phone"] ||
            normalized["parent phone number"] || "",
        };
      });

      setExcelStudents(students);
      setExcelMessage(
        students.length > 0
          ? `Faili limesomwa. Wanafunzi ${students.length} wamepatikana.`
          : "Hakuna taarifa za wanafunzi zilizopatikana."
      );
    } catch {
      setExcelMessage("Imeshindikana kusoma Excel. Hakikisha faili ni sahihi.");
    }
  };

  reader.readAsArrayBuffer(file);
}


  useEffect(() => {
    loadStudents();
  }, []);

  useEffect(() => {
  async function loadClasses() {
    const { data, error } = await supabase
      .from("classes")
      .select("id, school_level, class_name")
      .eq("school_level", "Secondary")
      .order("class_name");

    if (error) {
      console.error("Failed to load classes:", error.message);
      return;
    }

    setClasses(data || []);
  }

  loadClasses();
}, []);


  async function registerStudent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const { data, error } = await supabase
      .from("students")
      .insert({
        full_name: name.trim(),
        exam_number: examNumber.trim(),
        class_name: className,
        gender,
        parent_phone: parentPhone.trim(),
      })
      .select()
      .single();

    if (error) {
      setMessage(
        error.code === "23505"
          ? "This examination number already exists!"
          : "Registration failed: " + error.message
      );
      setLoading(false);
      return;
    }

    setStudents((previous) => [data, ...previous]);
    setName("");
    setExamNumber("");
    setClassName("");
    setGender("");
    setParentPhone("");
    setMessage("Student registered successfully!");
    setLoading(false);
  }

async function importExcelStudents() {
  if (excelStudents.length === 0) {
    setExcelMessage("Hakuna wanafunzi wa kuingiza.");
    return;
  }

  if (excelValidation.length > 0) {
    setExcelMessage(
      `Kuna makosa ${excelValidation.length}. Rekebisha Excel kabla ya kuendelea.`
    );
    return;
  }

  setExcelLoading(true);
  setExcelMessage("");

  try {
    
    if (!excelChecked) {
          setExcelMessage("Subiri ukaguzi wa database ukamilike.");
          return;
        }

        const newStudents = excelNewStudents;

    if (newStudents.length === 0) {
      setExcelMessage("Wanafunzi wote kwenye Excel tayari wamesajiliwa.");
      return;
    }

    const { error: insertError } = await supabase
      .from("students")
      .insert(newStudents);

    if (insertError) throw insertError;

    setExcelMessage(
      `Umefanikiwa kusajili wanafunzi ${newStudents.length}.`
    );

    setExcelStudents([]);
    setExcelFileName("");
    await loadStudents();
  } catch (error) {
    console.error("Excel import error:", error);
    setExcelMessage("Imeshindikana kuingiza wanafunzi. Jaribu tena.");
  } finally {
    setExcelLoading(false);
  }
}

const excelValidation = useMemo(() => {
  const errors: string[] = [];
  const seenExamNumbers = new Set<string>();

  excelStudents.forEach((student, index) => {
    const row = index + 2;

    if (!student.full_name.trim()) {
      errors.push(`Mstari ${row}: Jina la mwanafunzi halipo.`);
    }

    if (!student.exam_number.trim()) {
      errors.push(`Mstari ${row}: Namba ya mtihani haipo.`);
    } else {
      const exam = student.exam_number.trim().toLowerCase();

      if (seenExamNumbers.has(exam)) {
        errors.push(`Mstari ${row}: Namba ya mtihani ${student.exam_number} imejirudia.`);
      }

      seenExamNumbers.add(exam);
    }

    if (!student.class_name.trim()) {
  errors.push(`Mstari ${row}: Darasa/Form halipo.`);
} else if (
  !classes.some(
    (item) =>
      item.class_name.trim().toLowerCase() ===
      student.class_name.trim().toLowerCase()
  )
) {
  errors.push(
    `Mstari ${row}: Darasa ${student.class_name} halijasajiliwa kwenye Secondary.`
  );
}

    if (!["male", "female"].includes(student.gender.trim().toLowerCase())) {
      errors.push(`Mstari ${row}: Jinsia lazima iwe Male au Female.`);
    }

    if (!student.parent_phone.trim()) {
      errors.push(`Mstari ${row}: Namba ya mzazi haipo.`);
    }
  });

  return errors;
}, [excelStudents, classes]);

const excelAlreadyRegistered = useMemo(() => {
  return excelStudents.filter((student) =>
    existingExamNumbers.includes(
      student.exam_number.trim().toLowerCase()
    )
  );
}, [excelStudents, existingExamNumbers]);

const excelNewStudents = useMemo(() => {
  return excelStudents.filter(
    (student) =>
      !existingExamNumbers.includes(
        student.exam_number.trim().toLowerCase()
      )
  );
}, [excelStudents, existingExamNumbers]);

  const filteredStudents = useMemo(() => {
    const term = search.toLowerCase().trim();

    return students.filter((student) =>
      student.full_name.toLowerCase().includes(term) ||
      student.exam_number.toLowerCase().includes(term) ||
      student.class_name.toLowerCase().includes(term)
    );
  }, [students, search]);

  const maleCount = students.filter((s) => s.gender === "Male").length;
  const femaleCount = students.filter((s) => s.gender === "Female").length;

  function startEditing(student: Student) {
    setEditingStudent(student);
    setEditName(student.full_name);
    setEditExamNumber(student.exam_number);
    setEditClassName(student.class_name);
    setEditGender(student.gender);
    setEditParentPhone(student.parent_phone);
    setMessage("");
  }

  async function saveStudentChanges(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingStudent) return;

    setSavingEdit(true);
    setMessage("");

    const { data, error } = await supabase
      .from("students")
      .update({
        full_name: editName.trim(),
        exam_number: editExamNumber.trim(),
        class_name: editClassName,
        gender: editGender,
        parent_phone: editParentPhone.trim(),
      })
      .eq("id", editingStudent.id)
      .select()
      .single();

    if (error) {
      setMessage(
        error.code === "23505"
          ? "Namba hii ya mtihani tayari inatumiwa na mwanafunzi mwingine."
          : "Imeshindikana kusasisha taarifa: " + error.message
      );
      setSavingEdit(false);
      return;
    }

    setStudents((previous) =>
      previous.map((student) =>
        student.id === editingStudent.id ? data : student
      )
    );
    setEditingStudent(null);
    setMessage("Taarifa za mwanafunzi zimesasishwa kikamilifu.");
    setSavingEdit(false);
  }

  async function deleteStudent(student: Student) {
    const confirmed = window.confirm(
      `Una uhakika unataka kufuta rekodi ya ${student.full_name} (${student.exam_number})?`
    );
    if (!confirmed) return;

    setDeletingStudentId(student.id);
    setMessage("");

    // Preserve historical results: never delete a student who has exam results.
    const { count, error: resultsError } = await supabase
      .from("exam_results")
      .select("id", { count: "exact", head: true })
      .eq("student_id", student.id);

    if (resultsError) {
      setMessage(
        "Imeshindikana kuthibitisha kama mwanafunzi ana matokeo. Hakuna kilichofutwa: " +
          resultsError.message
      );
      setDeletingStudentId(null);
      return;
    }

    if ((count ?? 0) > 0) {
      setMessage(
        `Mwanafunzi ${student.full_name} ana matokeo ${count}. Hawezi kufutwa ili kulinda historia ya mitihani.`
      );
      setDeletingStudentId(null);
      return;
    }

    const { error: deleteError } = await supabase
      .from("students")
      .delete()
      .eq("id", student.id);

    if (deleteError) {
      setMessage("Imeshindikana kufuta mwanafunzi: " + deleteError.message);
      setDeletingStudentId(null);
      return;
    }

    setStudents((previous) =>
      previous.filter((item) => item.id !== student.id)
    );
    setMessage("Mwanafunzi amefutwa kikamilifu.");
    setDeletingStudentId(null);
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-800">
      <div className="max-w-7xl mx-auto px-4 py-7 md:px-8 md:py-10">

        <header className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <a
              href="/admin"
              className="text-sm font-semibold text-blue-700 hover:text-blue-900"
            >
              ← Back to Dashboard
            </a>
            <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 mt-4">
              Student Registration
            </h1>
            <p className="text-slate-500 mt-2">
              Register, organize and manage school student records.
            </p>
          </div>

          <div className="bg-white border border-slate-200 shadow-sm rounded-xl px-5 py-3">
            <p className="text-xs font-semibold text-slate-500">
              SCHOOL MANAGEMENT
            </p>
            <p className="font-bold text-blue-950 mt-1">
              LONGIDO PORTAL
            </p>
          </div>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <p className="text-sm font-medium text-slate-500">
              Total Students
            </p>
            <div className="flex justify-between items-center mt-3">
              <h2 className="text-3xl font-extrabold text-slate-900">
                {students.length}
              </h2>
              <span className="bg-blue-100 rounded-xl p-3 text-2xl">🎓</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <p className="text-sm font-medium text-slate-500">
              Male Students
            </p>
            <div className="flex justify-between items-center mt-3">
              <h2 className="text-3xl font-extrabold text-slate-900">
                {maleCount}
              </h2>
              <span className="bg-green-100 rounded-xl p-3 text-2xl">👦</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <p className="text-sm font-medium text-slate-500">
              Female Students
            </p>
            <div className="flex justify-between items-center mt-3">
              <h2 className="text-3xl font-extrabold text-slate-900">
                {femaleCount}
              </h2>
              <span className="bg-purple-100 rounded-xl p-3 text-2xl">👧</span>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-7 mb-8">

          <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8">
            <div className="mb-7">
              <h2 className="text-xl font-bold text-slate-900">
                Register New Student
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Enter the student's details in the fields below.
              </p>
            </div>

            <form onSubmit={registerStudent} className="space-y-5">

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Student Full Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter student's full name"
                  className="w-full bg-white border border-slate-300 rounded-xl p-3.5 text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Examination Number *
                  </label>
                  <input
                    required
                    value={examNumber}
                    onChange={(e) => setExamNumber(e.target.value)}
                    placeholder="e.g. S1234/0001"
                    className="w-full bg-white border border-slate-300 rounded-xl p-3.5 text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Class / Form *
                  </label>
                  <select
  required
  value={className}
  onChange={(e) => setClassName(e.target.value)}
  className="w-full bg-white border border-slate-300 rounded-xl p-3.5 text-slate-900 outline-none focus:ring-2 focus:ring-blue-500"
>
  <option value="">Select Form</option>

  {classes.map((item) => (
    <option key={item.id} value={item.class_name}>
      {item.class_name}
    </option>
  ))}
</select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Gender *
                  </label>
                  <select
                    required
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-3.5 text-slate-900 outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Parent Phone Number *
                  </label>
                  <input
                    required
                    type="tel"
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    placeholder="e.g. 07XXXXXXXX"
                    className="w-full bg-white border border-slate-300 rounded-xl p-3.5 text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {message && (
                <div className={`rounded-xl p-4 text-sm font-medium ${
                  message.includes("successfully")
                    ? "bg-green-50 text-green-800 border border-green-200"
                    : "bg-red-50 text-red-800 border border-red-200"
                }`}>
                  {message}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-950 hover:bg-blue-900 text-white font-bold rounded-xl p-4 transition disabled:opacity-60"
              >
                {loading ? "Saving Student..." : "+ Register Student"}
              </button>
            </form>
          </div>

              
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <h2 className="text-xl font-bold text-slate-900">
          Excel Import
        </h2>

        <p className="text-sm text-slate-500 mt-2 leading-6">
          Bulk student registration using an Excel spreadsheet.
        </p>

        <div className="border-2 border-dashed border-blue-200 bg-blue-50 rounded-2xl p-7 text-center mt-7">
          <div className="text-5xl">📊</div>

          <p className="font-bold text-slate-800 mt-4">
            Upload Student Excel
          </p>

          <p className="text-xs text-slate-500 mt-2">
            Supported formats: .xlsx and .xls
          </p>

          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={handleExcelUpload}
            className="block w-full mt-5 text-sm text-slate-600"
          />

          {excelFileName && (
            <p className="text-sm text-blue-700 mt-3">
              Selected: {excelFileName}
            </p>
          )}

          {excelMessage && (
            <p className="text-sm font-semibold text-slate-700 mt-3">
              {excelMessage}
            </p>
          )}

          {excelStudents.length > 0 && (
            <div className="mt-5 text-left">
              <p className="font-bold text-slate-800">
                Students found: {excelStudents.length}
              </p>

{excelChecked && (
  <div className="grid grid-cols-2 gap-3 mt-4">
    <div className="bg-green-50 border border-green-200 rounded-xl p-3">
      <p className="text-xs text-green-700">New Students</p>
      <p className="text-2xl font-bold text-green-700">
        {excelNewStudents.length}
      </p>
    </div>

    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
      <p className="text-xs text-amber-700">Already Registered</p>
      <p className="text-2xl font-bold text-amber-700">
        {excelAlreadyRegistered.length}
      </p>
    </div>
  </div>
)}

<div className="mt-4 overflow-x-auto max-h-80 overflow-y-auto border border-slate-200 rounded-xl">
  <table className="w-full text-sm text-left">
    <thead className="bg-slate-100 sticky top-0">
      <tr>
        <th className="p-3">Name</th>
        <th className="p-3">Exam No.</th>
        <th className="p-3">Class</th>
        <th className="p-3">Gender</th>
        <th className="p-3">Parent Phone</th>
      </tr>
    </thead>

    <tbody>
      {excelStudents.map((student, index) => (
        <tr key={index} className="border-t border-slate-100">
          <td className="p-3">{student.full_name}</td>
          <td className="p-3">{student.exam_number}</td>
          <td className="p-3">{student.class_name}</td>
          <td className="p-3">{student.gender}</td>
          <td className="p-3">{student.parent_phone}</td>
        </tr>
      ))}
    </tbody>
  </table>
</div>

              <p className="text-sm text-red-600 mt-2">
                Validation errors: {excelValidation.length}
              </p>

              {excelValidation.slice(0, 10).map((error, index) => (
                <p key={index} className="text-xs text-red-600 mt-1">
                  {error}
                </p>
              ))}

              <button
                type="button"
                onClick={importExcelStudents}
                disabled={excelLoading || excelValidation.length > 0 || !excelChecked || excelNewStudents.length === 0}
                className="w-full mt-5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-bold py-3 rounded-xl"
              >
                {excelLoading ? "Importing..." : "Import Students"}
              </button>
            </div>
          )}
        </div>
      </div>

        </section>

        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8">
          <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Registered Students
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                View and search registered student records.
              </p>
            </div>

            <span className="bg-blue-50 text-blue-900 font-bold px-4 py-2 rounded-lg text-sm">
              Total: {students.length}
            </span>
          </div>

          <div className="mb-5">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by student name, exam number or class..."
              className="w-full md:max-w-md border border-slate-300 rounded-xl p-3.5 text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-blue-950 text-white">
                <tr>
                  <th className="p-4 rounded-tl-lg">Student Name</th>
                  <th className="p-4">Exam Number</th>
                  <th className="p-4">Class</th>
                  <th className="p-4">Gender</th>
                  <th className="p-4">Parent Phone</th>
                  <th className="p-4 rounded-tr-lg">Actions</th>
                </tr>
              </thead>

              <tbody className="text-slate-800">
                {filteredStudents.map((student) => (
                  <tr
                    key={student.id}
                    className="border-b border-slate-200 hover:bg-blue-50"
                  >
                    <td className="p-4 font-semibold text-slate-900">
                      {student.full_name}
                    </td>
                    <td className="p-4 font-medium">
                      {student.exam_number}
                    </td>
                    <td className="p-4">{student.class_name}</td>
                    <td className="p-4">{student.gender}</td>
                    <td className="p-4 font-medium">
                      {student.parent_phone}
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => startEditing(student)}
                          className="rounded-lg bg-amber-100 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-200"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteStudent(student)}
                          disabled={deletingStudentId === student.id}
                          className="rounded-lg bg-red-100 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-200 disabled:opacity-50"
                        >
                          {deletingStudentId === student.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {!fetching && filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-500">
                      No students found.
                    </td>
                  </tr>
                )}

                {fetching && (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-500">
                      Loading students...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {editingStudent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
              <div className="mb-6 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Edit Student Details
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Update the student's registration information.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="rounded-lg px-3 py-2 text-xl font-bold text-slate-500 hover:bg-slate-100"
                  aria-label="Close edit form"
                >
                  ×
                </button>
              </div>

              <form onSubmit={saveStudentChanges} className="space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Student Full Name *
                  </label>
                  <input
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 p-3 text-slate-900 outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Examination Number *
                    </label>
                    <input
                      required
                      value={editExamNumber}
                      onChange={(e) => setEditExamNumber(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 p-3 text-slate-900 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Class / Form *
                    </label>
                    <select
                      required
                      value={editClassName}
                      onChange={(e) => setEditClassName(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 p-3 text-slate-900 outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select Form</option>
                      {classes.map((item) => (
                        <option key={item.id} value={item.class_name}>
                          {item.class_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Gender *
                    </label>
                    <select
                      required
                      value={editGender}
                      onChange={(e) => setEditGender(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 p-3 text-slate-900 outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Parent Phone Number *
                    </label>
                    <input
                      required
                      type="tel"
                      value={editParentPhone}
                      onChange={(e) => setEditParentPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 p-3 text-slate-900 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setEditingStudent(null)}
                    disabled={savingEdit}
                    className="rounded-xl border border-slate-300 px-5 py-3 font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="rounded-xl bg-blue-950 px-5 py-3 font-bold text-white hover:bg-blue-900 disabled:opacity-60"
                  >
                    {savingEdit ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <footer className="text-center text-xs text-slate-500 mt-10">
          © 2026 LONGIDO SCHOOL MANAGEMENT SYSTEM
        </footer>
      </div>
    </main>
  );
}
