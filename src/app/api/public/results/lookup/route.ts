
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const allowedClasses = [
  "form one",
  "form two",
  "form three",
  "form four",
  "form five",
  "form six",
];

function normalizeTerm(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const term =
      typeof body?.term === "string"
        ? normalizeTerm(body.term)
        : "";

    const className =
      typeof body?.class_name === "string"
        ? normalizeTerm(body.class_name).toLowerCase()
        : "";

    if (!allowedClasses.includes(className)) {
      return NextResponse.json(
        { success: false, message: "Tafadhali chagua kidato sahihi." },
        { status: 400 }
      );
    }

    if (term.length < 3 || term.length > 100) {
      return NextResponse.json(
        {
          success: false,
          message: "Andika angalau herufi 3 au namba ya mtihani.",
        },
        { status: 400 }
      );
    }

    const { data: nameMatches, error: nameError } =
      await supabaseAdmin
        .from("students")
        .select("id, full_name, exam_number, class_name")
        .ilike("class_name", className)
        .ilike("full_name", `%${term}%`)
        .limit(10);

    if (nameError) {
      console.error("STUDENT NAME LOOKUP ERROR:", nameError);

      return NextResponse.json(
        {
          success: false,
          message: "Imeshindikana kutafuta mwanafunzi.",
        },
        { status: 500 }
      );
    }

    const { data: examMatches, error: examError } =
      await supabaseAdmin
        .from("students")
        .select("id, full_name, exam_number, class_name")
        .ilike("class_name", className)
        .ilike("exam_number", term)
        .limit(10);

    if (examError) {
      console.error("STUDENT EXAM LOOKUP ERROR:", examError);

      return NextResponse.json(
        {
          success: false,
          message: "Imeshindikana kutafuta mwanafunzi.",
        },
        { status: 500 }
      );
    }

    const students = Array.from(
      new Map(
        [...(nameMatches ?? []), ...(examMatches ?? [])].map(
          (student) => [student.id, student]
        )
      ).values()
    ).slice(0, 10);

    return NextResponse.json({
      success: true,
      students,
      message:
        students.length > 0
          ? "Chagua mwanafunzi sahihi kuendelea."
          : "Hakuna mwanafunzi aliyepatikana katika kidato hiki. Hakiki jina au namba ya mtihani.",
    });
  } catch (error) {
    console.error("PUBLIC STUDENT LOOKUP ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Kuna hitilafu. Tafadhali jaribu tena.",
      },
      { status: 500 }
    );
  }
}
