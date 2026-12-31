
"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { supabase } from "@/lib/supabase";

type SchoolClass = {
  id: string;
  school_level: string;
  class_name: string;
};

type Exam = {
  id: string;
  class_id: string;
  exam_name: string;
  exam_type: string;
  academic_year: number;
  description: string | null;
  status: string;
  access_fee_tsh: number;
  created_at: string;
  published_at: string | null;
};

type ExcelRow = {
  exam_number: string;
  student_name: string;
  subject_marks: Record<string, string>;
};

type PreviewRow = {
  exam_number: string;
  student_name: string;
  student_id: string | null;
  subject_marks: Record<string, number>;
  status: "Ready" | "Error" | "Duplicate" | "Already Saved";
  message: string;
};

type SavedResultRow = {
  id: string;
  student_id: string;
  full_name: string;
  exam_number: string;
  subject_marks: Record<string, number>;
  total: number;
  average: number;
};

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[_-]/g, " ");
}

export default function ResultsManagement() {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);

  const [loading, setLoading] = useState(true);
  const [savingExam, setSavingExam] = useState(false);
  const [message, setMessage] = useState("");

  const [classId, setClassId] = useState("");
  const [examName, setExamName] = useState("");
  const [examType, setExamType] = useState("Terminal");
  const [academicYear, setAcademicYear] = useState("");
  const [description, setDescription] = useState("");

  const [selectedExamId, setSelectedExamId] = useState("");
  const [excelRows, setExcelRows] = useState<ExcelRow[]>([]);
  const [excelSubjects, setExcelSubjects] = useState<string[]>([]);
  const [excelFileName, setExcelFileName] = useState("");
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [reviewing, setReviewing] = useState(false);
  const [savingResults, setSavingResults] = useState(false);
  const [excelMessage, setExcelMessage] = useState("");

  const [publishing, setPublishing] = useState(false);

  const [savedPreviewRows, setSavedPreviewRows] = useState<SavedResultRow[]>([]);
  const [savedPreviewExam, setSavedPreviewExam] = useState<Exam | null>(null);
  const [loadingSavedPreview, setLoadingSavedPreview] = useState(false);
  const [verifiedExamIds, setVerifiedExamIds] = useState<string[]>([]);

  async function loadData() {
    setLoading(true);

    const [classResult, examResult] = await Promise.all([
      supabase
        .from("classes")
        .select("id, school_level, class_name")
        .eq("school_level", "Secondary")
        .order("class_name"),

      supabase
        .from("exams")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    if (classResult.error) {
      setMessage("Imeshindikana kupakia madarasa: " + classResult.error.message);
    } else {
      setClasses(classResult.data || []);
    }

    if (examResult.error) {
      setMessage("Imeshindikana kupakia mitihani: " + examResult.error.message);
    } else {
      setExams(examResult.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  const selectedExam = useMemo(
    () => exams.find((exam) => exam.id === selectedExamId),
    [exams, selectedExamId]
  );

  const selectedClass = useMemo(
    () => classes.find((item) => item.id === selectedExam?.class_id),
    [classes, selectedExam]
  );

  const readyCount = previewRows.filter(
    (row) => row.status === "Ready"
  ).length;

  const savedPreviewSubjects = useMemo(() => {
    const subjects = new Set<string>();

    savedPreviewRows.forEach((row) => {
      Object.keys(row.subject_marks).forEach((subject) => {
        subjects.add(subject);
      });
    });

    return Array.from(subjects).sort();
  }, [savedPreviewRows]);

  const isSavedPreviewVerified =
    savedPreviewExam !== null &&
    verifiedExamIds.includes(savedPreviewExam.id);

  async function createExam(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setSavingExam(true);
    setMessage("");

    if (!classId) {
      setMessage("Tafadhali chagua Form.");
      setSavingExam(false);
      return;
    }

    const year = Number(academicYear);

    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      setMessage("Weka mwaka sahihi wa masomo.");
      setSavingExam(false);
      return;
    }

    const { data: authData } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("exams")
      .insert({
        class_id: classId,
        exam_name: examName.trim(),
        exam_type: examType.toLowerCase(),
        academic_year: year,
        description: description.trim() || null,
       access_fee_tsh: 500,
        created_by: authData.user?.id ?? null,
      })
      .select("*")
      .single();

    if (error) {
      setMessage("Imeshindikana kuunda mtihani: " + error.message);
      setSavingExam(false);
      return;
    }

    setExams((previous) => [data, ...previous]);
    setExamName("");
    setDescription("");
    setClassId("");
    setMessage("Mtihani umeundwa kikamilifu.");

    setSavingExam(false);
  }

  function handleExcelUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setExcelFileName(file.name);
    setExcelMessage("");
    setExcelRows([]);
    setExcelSubjects([]);
    setPreviewRows([]);

    try {
      const reader = new FileReader();

      reader.onload = (e) => {
        try {
          const data = e.target?.result;

          if (!data) {
            setExcelMessage("Imeshindikana kusoma Excel.");
            return;
          }

          const workbook = XLSX.read(data, { type: "array" });
          const sheet = workbook.Sheets[workbook.SheetNames[0]];

          const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
            sheet,
            { defval: "" }
          );

          if (rows.length === 0) {
            setExcelMessage("Excel haina taarifa za wanafunzi.");
            return;
          }

          const headers = Object.keys(rows[0]);

          const examHeader = headers.find((header) =>
            ["exam number", "examination number", "exam no"].includes(
              normalizeHeader(header)
            )
          );

          const nameHeader = headers.find((header) =>
            ["student name", "full name", "student full name"].includes(
              normalizeHeader(header)
            )
          );

          if (!examHeader) {
            setExcelMessage(
              "Column ya Exam Number au Examination Number haipo."
            );
            return;
          }

          const reservedHeaders = [
            "exam number",
            "examination number",
            "exam no",
            "student name",
            "full name",
            "student full name",
          ];

          const subjects = headers.filter(
            (header) =>
              !reservedHeaders.includes(normalizeHeader(header))
          );

          if (subjects.length === 0) {
            setExcelMessage("Hakuna columns za masomo zilizopatikana.");
            return;
          }

          const parsedRows: ExcelRow[] = rows.map((row) => {
            const marks: Record<string, string> = {};

            subjects.forEach((subject) => {
              marks[subject.trim()] = String(row[subject] ?? "").trim();
            });

            return {
              exam_number: String(row[examHeader] ?? "").trim(),
              student_name: nameHeader
                ? String(row[nameHeader] ?? "").trim()
                : "",
              subject_marks: marks,
            };
          });

          setExcelSubjects(subjects);
          setExcelRows(parsedRows);

          setExcelMessage(
            `Excel imesomwa. Wanafunzi ${parsedRows.length} na masomo ${subjects.length} wamepatikana.`
          );
        } catch (error) {
          console.error(error);
          setExcelMessage("Imeshindikana kusoma Excel. Hakikisha faili ni sahihi.");
        }
      };

      reader.readAsArrayBuffer(file);
    } catch {
      setExcelMessage("Hitilafu wakati wa kufungua Excel.");
    }
  }

  async function reviewExcel() {
    if (!selectedExam) {
      setExcelMessage("Chagua mtihani kwanza.");
      return;
    }

    if (excelRows.length === 0) {
      setExcelMessage("Pakia Excel yenye matokeo kwanza.");
      return;
    }

    setReviewing(true);
    setExcelMessage("");
    setPreviewRows([]);

    try {
      const selectedClass = classes.find(
        (item) => item.id === selectedExam.class_id
      );

      if (!selectedClass) {
        throw new Error("Darasa la mtihani halijapatikana.");
      }

      const { data: students, error: studentError } = await supabase
        .from("students")
        .select("id, full_name, exam_number, class_name")
        .eq("class_name", selectedClass.class_name);

      if (studentError) throw studentError;

      const { data: existingResults, error: resultError } = await supabase
        .from("exam_results")
        .select("student_id")
        .eq("exam_id", selectedExam.id);

      if (resultError) throw resultError;

      const studentMap = new Map(
        (students || []).map((student) => [
          normalize(student.exam_number),
          student,
        ])
      );

      const existingIds = new Set(
        (existingResults || []).map((item) => item.student_id)
      );

      const seenNumbers = new Set<string>();

      const preview: PreviewRow[] = excelRows.map((row) => {
        const number = normalize(row.exam_number);

        if (!number) {
          return {
            ...row,
            student_id: null,
            subject_marks: {},
            status: "Error",
            message: "Namba ya mtihani haipo.",
          };
        }

        if (seenNumbers.has(number)) {
          return {
            ...row,
            student_id: null,
            subject_marks: {},
            status: "Duplicate",
            message: "Namba hii imejirudia ndani ya Excel.",
          };
        }

        seenNumbers.add(number);

        const student = studentMap.get(number);

        if (!student) {
          return {
            ...row,
            student_id: null,
            subject_marks: {},
            status: "Error",
            message: "Mwanafunzi hajapatikana kwenye Form hii.",
          };
        }

        if (existingIds.has(student.id)) {
          return {
            ...row,
            student_id: student.id,
            subject_marks: {},
            status: "Already Saved",
            message: "Matokeo ya mwanafunzi huyu tayari yamehifadhiwa.",
          };
        }

        const numericMarks: Record<string, number> = {};
        let invalidMark = "";

        Object.entries(row.subject_marks).forEach(([subject, value]) => {
          if (value === "") return;

          const mark = Number(value);

          if (!Number.isFinite(mark) || mark < 0 || mark > 100) {
            invalidMark = `Alama ya ${subject} lazima iwe kati ya 0 na 100.`;
          } else {
            numericMarks[subject] = mark;
          }
        });

        if (invalidMark) {
          return {
            ...row,
            student_id: student.id,
            subject_marks: numericMarks,
            status: "Error",
            message: invalidMark,
          };
        }

        if (Object.keys(numericMarks).length === 0) {
          return {
            ...row,
            student_id: student.id,
            subject_marks: {},
            status: "Error",
            message: "Hakuna alama za masomo zilizowekwa.",
          };
        }

        return {
          ...row,
          student_name: student.full_name,
          student_id: student.id,
          subject_marks: numericMarks,
          status: "Ready",
          message: "Tayari kuhifadhiwa.",
        };
      });

      setPreviewRows(preview);

      setExcelMessage(
        `Ukaguzi umekamilika. Tayari: ${preview.filter((r) => r.status === "Ready").length}, Makosa: ${preview.filter((r) => r.status === "Error").length}, Zilizojirudia: ${preview.filter((r) => r.status === "Duplicate").length}, Zilizohifadhiwa: ${preview.filter((r) => r.status === "Already Saved").length}.`
      );
    } catch (error) {
      console.error(error);
      setExcelMessage(
        error instanceof Error
          ? error.message
          : "Imeshindikana kukagua Excel."
      );
    } finally {
      setReviewing(false);
    }
  }

  async function saveResults() {
    const readyRows = previewRows.filter(
      (row) => row.status === "Ready" && row.student_id
    );

    if (readyRows.length === 0) {
      setExcelMessage("Hakuna matokeo mapya ya kuhifadhi.");
      return;
    }

    if (!selectedExamId) {
      setExcelMessage("Chagua mtihani kwanza.");
      return;
    }

    setSavingResults(true);
    setExcelMessage("");

    try {
      const { data: authData } = await supabase.auth.getUser();

      const records = readyRows.map((row) => ({
        exam_id: selectedExamId,
        student_id: row.student_id,
        subject_marks: row.subject_marks,
        created_by: authData.user?.id ?? null,
      }));

      const { error } = await supabase
        .from("exam_results")
        .insert(records);

      if (error) throw error;

      setExcelMessage(
        `Hongera! Matokeo ya wanafunzi ${records.length} yamehifadhiwa.`
      );

      setPreviewRows((previous) =>
        previous.map((row) =>
          row.status === "Ready"
            ? {
                ...row,
                status: "Already Saved",
                message: "Yamehifadhiwa kikamilifu.",
              }
            : row
        )
      );

      setVerifiedExamIds((previous) =>
        previous.filter((id) => id !== selectedExamId)
      );

      if (savedPreviewExam?.id === selectedExamId) {
        setSavedPreviewRows([]);
        setSavedPreviewExam(null);
      }

      await loadData();
    } catch (error) {
      console.error(error);
      setExcelMessage(
        error instanceof Error
          ? "Hitilafu: " + error.message
          : "Imeshindikana kuhifadhi matokeo."
      );
    } finally {
      setSavingResults(false);
    }
  }

  async function previewSavedResults(exam: Exam) {
    setLoadingSavedPreview(true);
    setSavedPreviewRows([]);
    setSavedPreviewExam(exam);

    setVerifiedExamIds((previous) =>
      previous.filter((id) => id !== exam.id)
    );

    try {
      const { data: results, error: resultsError } = await supabase
        .from("exam_results")
        .select("id, student_id, subject_marks")
        .eq("exam_id", exam.id);

      if (resultsError) throw resultsError;

      if (!results || results.length === 0) {
        throw new Error("Hakuna matokeo yaliyohifadhiwa kwenye mtihani huu.");
      }

      const studentIds = [
        ...new Set(results.map((result) => result.student_id)),
      ];

      const { data: students, error: studentsError } = await supabase
        .from("students")
        .select("id, full_name, exam_number")
        .in("id", studentIds);

      if (studentsError) throw studentsError;

      const studentMap = new Map(
        (students || []).map((student) => [student.id, student])
      );

      const preview: SavedResultRow[] = results.map((result) => {
        const student = studentMap.get(result.student_id);

        if (!student) {
          throw new Error(
            `Taarifa za mwanafunzi mwenye ID ${result.student_id} hazijapatikana.`
          );
        }

        const marks = result.subject_marks as Record<string, number>;

        if (!marks || Object.keys(marks).length === 0) {
          throw new Error(
            `Matokeo ya ${student.full_name} hayana alama za masomo.`
          );
        }

        const values = Object.values(marks).map(Number);

        if (
          values.some(
            (mark) => !Number.isFinite(mark) || mark < 0 || mark > 100
          )
        ) {
          throw new Error(
            `Kuna alama zisizo sahihi kwenye matokeo ya ${student.full_name}.`
          );
        }

        const total = values.reduce((sum, mark) => sum + mark, 0);
        const average = total / values.length;

        return {
          id: result.id,
          student_id: result.student_id,
          full_name: student.full_name,
          exam_number: student.exam_number,
          subject_marks: marks,
          total,
          average,
        };
      });

      setSavedPreviewRows(preview);
    } catch (error) {
      console.error(error);

      setMessage(
        error instanceof Error
          ? "Imeshindikana kuonyesha Preview: " + error.message
          : "Hitilafu wakati wa kuonyesha Preview."
      );

      setSavedPreviewExam(null);
    } finally {
      setLoadingSavedPreview(false);
    }
  }

  async function publishExam(exam: Exam) {
    if (
      !savedPreviewExam ||
      savedPreviewExam.id !== exam.id ||
      savedPreviewRows.length === 0 ||
      !verifiedExamIds.includes(exam.id)
    ) {
      setMessage(
        "Tafadhali fungua Preview Results na uhakiki matokeo kabla ya kuchapisha."
      );
      return;
    }

    const confirmed = window.confirm(
      `Una uhakika unataka kuchapisha matokeo ya ${exam.exam_name}?`
    );

    if (!confirmed) return;

    setPublishing(true);
    setMessage("");

    try {
      const { data: existing, error: countError } = await supabase
        .from("exam_results")
        .select("id")
        .eq("exam_id", exam.id)
        .limit(1);

      if (countError) throw countError;

      if (!existing || existing.length === 0) {
        throw new Error("Huwezi kuchapisha mtihani ambao hauna matokeo.");
      }

      const { data: authData } = await supabase.auth.getUser();

      const { error } = await supabase
        .from("exams")
        .update({
          status: "published",
          published_at: new Date().toISOString(),
          published_by: authData.user?.id ?? null,
        })
        .eq("id", exam.id);

      if (error) throw error;

      setMessage("Matokeo yamechapishwa kikamilifu.");
      setVerifiedExamIds((previous) =>
        previous.filter((id) => id !== exam.id)
      );

      await loadData();
    } catch (error) {
      console.error(error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Imeshindikana kuchapisha matokeo."
      );
    } finally {
      setPublishing(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-800">
      <div className="max-w-7xl mx-auto px-4 py-7 md:px-8 md:py-10">
        <header className="mb-8">
          <a
            href="/admin"
            className="text-sm font-semibold text-blue-700 hover:text-blue-900"
          >
            ← Back to Dashboard
          </a>

          <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 mt-4">
            Examination Results
          </h1>

          <p className="text-slate-500 mt-2">
            Create examinations, upload Excel results and publish examination
            results.
          </p>
        </header>

        {message && (
          <div className="mb-6 rounded-xl bg-white border border-slate-200 p-4 text-sm font-semibold">
            {message}
          </div>
        )}

        {/* CREATE EXAMINATION */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 md:p-8 mb-8">
          <h2 className="text-xl font-bold text-slate-900">
            1. Create Examination
          </h2>

          <p className="text-sm text-slate-500 mt-1 mb-6">
            Create an examination before uploading its results.
          </p>

          <form onSubmit={createExam} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Class / Form *
                </label>

                <select
                  required
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-3 text-slate-900"
                >
                  <option value="">Select Form</option>
                  {classes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.class_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Examination Name *
                </label>

                <input
                  required
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  placeholder="e.g. Terminal Examination"
                  className="w-full border border-slate-300 rounded-xl p-3 text-slate-900"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Examination Type *
                </label>

                <select
                  value={examType}
                  onChange={(e) => setExamType(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-3 text-slate-900"
                >
                  <option value="Weekly">Weekly</option>
                  <option value="Monthly">Monthly</option>
                  <option value="Mock">Mock</option>
                  <option value="Midterm">Midterm</option>
                  <option value="Terminal">Terminal</option>
                  <option value="Annual">Annual</option>
                  <option value="Special">Special</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Academic Year *
                </label>

                <input
                  required
                  type="number"
                  min="2000"
                  max="2100"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-3 text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">
                Description (Optional)
              </label>

              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Additional examination information..."
                className="w-full border border-slate-300 rounded-xl p-3 text-slate-900"
              />
            </div>

            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-900">
              Results access fee: <strong>TSh 500</strong> per examination.
            </div>

            <button
              type="submit"
              disabled={savingExam || loading}
              className="bg-blue-950 hover:bg-blue-900 disabled:bg-slate-400 text-white font-bold px-7 py-3 rounded-xl"
            >
              {savingExam ? "Creating..." : "+ Create Examination"}
            </button>
          </form>
        </section>

        {/* EXISTING EXAMINATIONS */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 md:p-8 mb-8">
          <h2 className="text-xl font-bold text-slate-900 mb-5">
            2. Examination Records
          </h2>

          {loading ? (
            <p className="text-slate-500">Loading examinations...</p>
          ) : exams.length === 0 ? (
            <p className="text-slate-500">
              No examinations have been created yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-blue-950 text-white">
                  <tr>
                    <th className="p-3">Examination</th>
                    <th className="p-3">Form</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Year</th>
                    <th className="p-3">Fee</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {exams.map((exam) => {
                    const examClass = classes.find(
                      (item) => item.id === exam.class_id
                    );

                    return (
                      <tr key={exam.id} className="border-b border-slate-100">
                        <td className="p-3 font-semibold">
                          {exam.exam_name}
                        </td>
                        <td className="p-3">
                          {examClass?.class_name || "Unknown"}
                        </td>
                        <td className="p-3">{exam.exam_type}</td>
                        <td className="p-3">{exam.academic_year}</td>
                        <td className="p-3">
                          TSh {exam.access_fee_tsh}
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold ${
                              exam.status === "published"
                                ? "bg-green-100 text-green-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {exam.status}
                          </span>
                        </td>

                        <td className="p-3">
                          <div className="flex flex-col gap-2">
                            <button
                              type="button"
                              disabled={loadingSavedPreview}
                              onClick={() => previewSavedResults(exam)}
                              className="bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white rounded-lg px-3 py-2 text-xs font-bold"
                            >
                              Preview Results
                            </button>

                            {exam.status !== "published" ? (
                              <button
                                type="button"
                                disabled={
                                  publishing ||
                                  !verifiedExamIds.includes(exam.id)
                                }
                                onClick={() => publishExam(exam)}
                                className="bg-green-700 hover:bg-green-800 disabled:bg-slate-400 text-white rounded-lg px-3 py-2 text-xs font-bold"
                              >
                                Publish
                              </button>
                            ) : (
                              <span className="text-green-700 font-semibold">
                                Published
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* SAVED RESULTS PREVIEW */}
        {savedPreviewExam && (
          <section className="bg-white rounded-2xl border border-blue-200 shadow-sm p-6 md:p-8 mb-8">
            <div className="flex flex-wrap justify-between items-start gap-4 mb-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  3. Results Preview & Verification
                </h2>

                <p className="text-sm text-slate-500 mt-2">
                  {savedPreviewExam.exam_name} —{" "}
                  {classes.find(
                    (item) => item.id === savedPreviewExam.class_id
                  )?.class_name || "Form"}{" "}
                  — {savedPreviewExam.academic_year}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSavedPreviewExam(null);
                  setSavedPreviewRows([]);
                }}
                className="text-sm font-semibold text-red-600 hover:text-red-800"
              >
                Close Preview
              </button>
            </div>

            {loadingSavedPreview ? (
              <p className="text-slate-500 py-5">
                Loading saved results...
              </p>
            ) : savedPreviewRows.length === 0 ? (
              <p className="text-red-600 font-semibold py-5">
                Hakuna matokeo ya kuonyesha kwa mtihani huu.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-5">
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-xs text-blue-700">Students</p>
                    <p className="text-2xl font-bold text-blue-950">
                      {savedPreviewRows.length}
                    </p>
                  </div>

                  <div className="bg-purple-50 rounded-xl p-4">
                    <p className="text-xs text-purple-700">Subjects</p>
                    <p className="text-2xl font-bold text-purple-950">
                      {savedPreviewSubjects.length}
                    </p>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-4">
                    <p className="text-xs text-slate-600">Examination</p>
                    <p className="text-sm font-bold text-slate-900">
                      {savedPreviewExam.exam_name}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto max-h-[550px] border border-slate-200 rounded-xl">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-blue-950 text-white sticky top-0">
                      <tr>
                        <th className="p-3">Exam Number</th>
                        <th className="p-3">Student Name</th>

                        {savedPreviewSubjects.map((subject) => (
                          <th key={subject} className="p-3">
                            {subject}
                          </th>
                        ))}

                        <th className="p-3">Total</th>
                        <th className="p-3">Average</th>
                      </tr>
                    </thead>

                    <tbody>
                      {savedPreviewRows.map((row) => (
                        <tr
                          key={row.id}
                          className="border-b border-slate-100"
                        >
                          <td className="p-3 font-medium">
                            {row.exam_number}
                          </td>

                          <td className="p-3 font-semibold">
                            {row.full_name}
                          </td>

                          {savedPreviewSubjects.map((subject) => (
                            <td key={subject} className="p-3">
                              {row.subject_marks[subject] ?? "—"}
                            </td>
                          ))}

                          <td className="p-3 font-bold">
                            {row.total}
                          </td>

                          <td className="p-3 font-bold">
                            {row.average.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-5 rounded-xl bg-amber-50 border border-amber-200 p-4">
                  <p className="text-sm text-amber-900 font-semibold">
                    Hakiki majina, namba za mitihani na alama zote kabla ya
                    kuchapisha. Jumla na wastani hapa ni hesabu za alama
                    zilizohifadhiwa; hazijumuishi grading au ranking.
                  </p>
                </div>

                {savedPreviewExam.status !== "published" ? (
                  <div className="mt-5">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isSavedPreviewVerified}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setVerifiedExamIds((previous) =>
                              previous.includes(savedPreviewExam.id)
                                ? previous
                                : [...previous, savedPreviewExam.id]
                            );
                          } else {
                            setVerifiedExamIds((previous) =>
                              previous.filter(
                                (id) => id !== savedPreviewExam.id
                              )
                            );
                          }
                        }}
                        className="mt-1 h-5 w-5"
                      />

                      <span className="text-sm font-semibold text-slate-800">
                        Nimehakiki majina na alama zote. Nimeridhika kuwa
                        matokeo haya yako sahihi na yako tayari kuchapishwa.
                      </span>
                    </label>

                    {isSavedPreviewVerified && (
                      <p className="text-sm text-green-700 font-bold mt-3">
                        Uhakiki umekamilika. Sasa unaweza kutumia kitufe cha
                        Publish kwenye Examination Records.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-green-700 font-bold mt-5">
                    Mtihani huu tayari umechapishwa.
                  </p>
                )}
              </>
            )}
          </section>
        )}

        {/* EXCEL RESULTS */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 md:p-8 mb-8">
        <h2 className="text-xl font-bold text-slate-900">
  Upload Examination Results
</h2>
          <p className="text-sm text-slate-500 mt-2 mb-6">
            Upload an Excel file with one student per row and subjects in
            separate columns.
          </p>

          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 mb-6">
            <p className="font-bold text-blue-950 text-sm mb-2">
              Excel format example
            </p>

            <div className="overflow-x-auto">
              <table className="text-xs text-left min-w-full">
                <thead>
                  <tr>
                    <th className="p-2">Exam Number</th>
                    <th className="p-2">Student Name</th>
                    <th className="p-2">Mathematics</th>
                    <th className="p-2">English</th>
                    <th className="p-2">Biology</th>
                  </tr>
                </thead>

                <tbody>
                  <tr>
                    <td className="p-2">S1234/001</td>
                    <td className="p-2">Amani John</td>
                    <td className="p-2">78</td>
                    <td className="p-2">65</td>
                    <td className="p-2">80</td>
                  </tr>
                  <tr>
                    <td className="p-2">S1234/002</td>
                    <td className="p-2">Neema Peter</td>
                    <td className="p-2">85</td>
                    <td className="p-2">74</td>
                    <td className="p-2">76</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="text-xs text-blue-800 mt-3">
              Required column: Exam Number. Student Name is recommended.
              Other columns are treated as subjects.
            </p>
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-sm font-semibold mb-2">
                Select Examination *
              </label>

              <select
                value={selectedExamId}
                onChange={(e) => {
                  setSelectedExamId(e.target.value);
                  setPreviewRows([]);
                  setExcelMessage("");
                }}
                className="w-full border border-slate-300 rounded-xl p-3 text-slate-900"
              >
                <option value="">Select Examination</option>

                {exams.map((exam) => {
                  const examClass = classes.find(
                    (item) => item.id === exam.class_id
                  );

                  return (
                    <option key={exam.id} value={exam.id}>
                      {exam.exam_name} - {examClass?.class_name || "Form"} -{" "}
                      {exam.academic_year}
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedExam && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm">
                <p>
                  <strong>Examination:</strong> {selectedExam.exam_name}
                </p>
                <p>
                  <strong>Form:</strong>{" "}
                  {selectedClass?.class_name || "Loading..."}
                </p>
                <p>
                  <strong>Year:</strong> {selectedExam.academic_year}
                </p>
              </div>
            )}

            <div className="border-2 border-dashed border-blue-200 bg-blue-50 rounded-2xl p-6">
              <div className="text-4xl text-center">📊</div>

              <p className="font-bold text-center mt-3">
                Upload Results Excel
              </p>

              <p className="text-xs text-slate-500 text-center mt-2">
                Supported formats: .xlsx and .xls
              </p>

              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleExcelUpload}
                className="block w-full mt-5 text-sm text-slate-700"
              />

              {excelFileName && (
                <p className="text-sm text-blue-800 mt-3 font-semibold">
                  Selected: {excelFileName}
                </p>
              )}
            </div>

            {excelRows.length > 0 && (
              <div className="border border-slate-200 rounded-xl p-4">
                <p className="font-bold text-slate-900">
                  Excel Summary
                </p>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="bg-blue-50 rounded-xl p-3">
                    <p className="text-xs text-blue-700">Students</p>
                    <p className="text-2xl font-bold text-blue-950">
                      {excelRows.length}
                    </p>
                  </div>

                  <div className="bg-purple-50 rounded-xl p-3">
                    <p className="text-xs text-purple-700">Subjects</p>
                    <p className="text-2xl font-bold text-purple-950">
                      {excelSubjects.length}
                    </p>
                  </div>
                </div>

                <p className="text-sm font-semibold mt-4">
                  Subjects detected:
                </p>

                <div className="flex flex-wrap gap-2 mt-2">
                  {excelSubjects.map((subject) => (
                    <span
                      key={subject}
                      className="bg-slate-100 border border-slate-200 rounded-lg px-3 py-1 text-xs"
                    >
                      {subject}
                    </span>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-3 mt-5">
                  <button
                    type="button"
                    onClick={reviewExcel}
                    disabled={reviewing || !selectedExamId}
                    className="flex-1 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white font-bold rounded-xl py-3"
                  >
                    {reviewing ? "Checking..." : "Check Excel"}
                  </button>

                  <button
                    type="button"
                    onClick={saveResults}
                    disabled={
                      savingResults ||
                      readyCount === 0 ||
                      previewRows.length === 0
                    }
                    className="flex-1 bg-green-700 hover:bg-green-800 disabled:bg-slate-400 text-white font-bold rounded-xl py-3"
                  >
                    {savingResults
                      ? "Saving..."
                      : `Save Results (${readyCount})`}
                  </button>
                </div>
              </div>
            )}

            {excelMessage && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-semibold">
                {excelMessage}
              </div>
            )}

            {previewRows.length > 0 && (
              <div className="border border-slate-200 rounded-xl p-4">
                <div className="flex flex-wrap justify-between gap-3 mb-4">
                  <h3 className="font-bold text-slate-900">
                    Results Validation
                  </h3>

                  <span className="text-sm font-bold text-green-700">
                    Ready: {readyCount}
                  </span>
                </div>

                <div className="overflow-x-auto max-h-[500px]">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-blue-950 text-white sticky top-0">
                      <tr>
                        <th className="p-3">Exam Number</th>
                        <th className="p-3">Student Name</th>
                        <th className="p-3">Marks</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Details</th>
                      </tr>
                    </thead>

                    <tbody>
                      {previewRows.map((row, index) => (
                        <tr
                          key={`${row.exam_number}-${index}`}
                          className="border-b border-slate-100"
                        >
                          <td className="p-3 font-medium">
                            {row.exam_number}
                          </td>

                          <td className="p-3">
                            {row.student_name || "Not matched"}
                          </td>

                          <td className="p-3">
                            {Object.keys(row.subject_marks).length}
                          </td>

                          <td className="p-3">
                            <span
                              className={`text-xs font-bold ${
                                row.status === "Ready"
                                  ? "text-green-700"
                                  : row.status === "Already Saved"
                                  ? "text-blue-700"
                                  : "text-red-700"
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>

                          <td className="p-3 text-xs text-slate-600">
                            {row.message}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </section>

        <footer className="text-center text-xs text-slate-500 mt-10">
          © 2026 LONGIDO SCHOOL MANAGEMENT SYSTEM
        </footer>
      </div>
    </main>
  );
}
