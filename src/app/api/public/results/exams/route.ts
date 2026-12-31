
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const studentId =
      typeof body?.student_id === "string" ? body.student_id : "";

    if (!studentId) {
      return NextResponse.json(
        { success: false, message: "Mwanafunzi hajachaguliwa." },
        { status: 400 }
      );
    }

    // Get student
    const { data: student, error: studentError } =
      await supabaseAdmin
        .from("students")
        .select("id, full_name, exam_number, class_name, group_id")
        .eq("id", studentId)
        .maybeSingle();

    if (studentError || !student) {
      console.error("PUBLIC EXAM STUDENT ERROR:", studentError);

      return NextResponse.json(
        { success: false, message: "Mwanafunzi hakupatikana." },
        { status: 404 }
      );
    }

    // Resolve student's class
    let classId: string | null = null;

    if (student.group_id) {
      const { data: group, error: groupError } =
        await supabaseAdmin
          .from("class_groups")
          .select("class_id")
          .eq("id", student.group_id)
          .maybeSingle();

      if (groupError) {
        console.error("STUDENT GROUP ERROR:", groupError);
        throw new Error("Imeshindikana kupata darasa la mwanafunzi.");
      }

      classId = group?.class_id ?? null;
    }

    // Fallback for students without group_id
    if (!classId) {
      const { data: classData, error: classError } =
        await supabaseAdmin
          .from("classes")
          .select("id")
          .ilike("class_name", student.class_name.trim())
          .eq("school_level", "Secondary")
          .limit(2);

      if (classError) {
        console.error("STUDENT CLASS ERROR:", classError);
        throw new Error("Imeshindikana kupata darasa la mwanafunzi.");
      }

      if (!classData || classData.length !== 1) {
        return NextResponse.json({
          success: true,
          student: {
            full_name: student.full_name,
            exam_number: student.exam_number,
            class_name: student.class_name,
          },
          exams: [],
          message: "Darasa la mwanafunzi halijathibitishwa. Wasiliana na shule.",
        });
      }

      classId = classData[0].id;
    }

    // Get published exams for the student's class
    const { data: exams, error: examsError } =
      await supabaseAdmin
        .from("exams")
        .select("id, exam_name, academic_year, access_fee_tsh")
        .eq("class_id", classId)
        .eq("status", "published")
        .order("created_at", { ascending: false });

    if (examsError) {
      console.error("PUBLISHED EXAMS ERROR:", examsError);
      throw new Error("Imeshindikana kupata mitihani.");
    }

    if (!exams || exams.length === 0) {
      return NextResponse.json({
        success: true,
        student: {
          full_name: student.full_name,
          exam_number: student.exam_number,
          class_name: student.class_name,
        },
        exams: [],
        message: "Hakuna mtihani uliochapishwa kwa darasa hili kwa sasa.",
      });
    }

    const examIds = exams.map((exam) => exam.id);

    // Only offer exams with existing results for this student
    const { data: results, error: resultsError } =
      await supabaseAdmin
        .from("exam_results")
        .select("exam_id")
        .eq("student_id", student.id)
        .in("exam_id", examIds);

    if (resultsError) {
      console.error("STUDENT EXAM RESULTS ERROR:", resultsError);
      throw new Error("Imeshindikana kuthibitisha matokeo.");
    }

    const resultExamIds = new Set(
      (results ?? []).map((result) => result.exam_id)
    );

    // Check permanent access grants
    const { data: grants, error: grantsError } =
      await supabaseAdmin
        .from("exam_access_grants")
        .select("exam_id")
        .eq("student_id", student.id)
        .in("exam_id", examIds);

    if (grantsError) {
      console.error("EXAM ACCESS GRANTS ERROR:", grantsError);
      throw new Error("Imeshindikana kuthibitisha malipo.");
    }

    const paidExamIds = new Set(
      (grants ?? []).map((grant) => grant.exam_id)
    );

    const availableExams = exams
      .filter((exam) => resultExamIds.has(exam.id))
      .map((exam) => ({
        id: exam.id,
        exam_name: exam.exam_name,
        academic_year: exam.academic_year,
        access_fee_tsh: exam.access_fee_tsh,
        access_granted: paidExamIds.has(exam.id),
      }));

    return NextResponse.json({
      success: true,
      student: {
        full_name: student.full_name,
        exam_number: student.exam_number,
        class_name: student.class_name,
      },
      exams: availableExams,
      message:
        availableExams.length > 0
          ? "Chagua mtihani unaotaka kuona matokeo."
          : "Hakuna matokeo yaliyochapishwa kwa mwanafunzi huyu kwa sasa.",
    });
  } catch (error) {
    console.error("PUBLIC EXAMS API ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Imeshindikana kupata mitihani. Tafadhali jaribu tena.",
      },
      { status: 500 }
    );
  }
}
