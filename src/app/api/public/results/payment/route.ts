
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase-admin";

function normalizePhone(value: string): string | null {
  const cleaned = value.replace(/[\s\-()]/g, "");

  let phone = cleaned;

  if (phone.startsWith("+")) {
    phone = phone.slice(1);
  }

  if (phone.startsWith("0")) {
    phone = "255" + phone.slice(1);
  } else if (phone.length === 9 && /^[67]/.test(phone)) {
    phone = "255" + phone;
  }

  return /^255[67]\d{8}$/.test(phone) ? phone : null;
}

const allowedNetworks = [
  "AirtelMoney",
  "TigoPesa",
  "HaloPesa",
  "Mpesa",
] as const;

export async function POST(request: NextRequest) {
  let paymentId: string | null = null;

  try {
    const body = await request.json();

    const studentId =
      typeof body?.student_id === "string" ? body.student_id : "";

    const examId =
      typeof body?.exam_id === "string" ? body.exam_id : "";

    const rawPhone =
      typeof body?.phone_number === "string"
        ? body.phone_number
        : "";

    const network =
      typeof body?.network === "string"
        ? body.network
        : "";

    if (!studentId || !examId || !rawPhone || !network) {
      return NextResponse.json(
        {
          success: false,
          message: "Tafadhali jaza taarifa zote za malipo.",
        },
        { status: 400 }
      );
    }

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(studentId) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(examId)
    ) {
      return NextResponse.json(
        { success: false, message: "Taarifa za mwanafunzi au mtihani si sahihi." },
        { status: 400 }
      );
    }

    if (!allowedNetworks.includes(network as typeof allowedNetworks[number])) {
      return NextResponse.json(
        { success: false, message: "Mtandao wa malipo haukubaliki." },
        { status: 400 }
      );
    }

    const phoneNumber = normalizePhone(rawPhone);

    if (!phoneNumber) {
      return NextResponse.json(
        {
          success: false,
          message: "Namba ya simu ya Tanzania si sahihi.",
        },
        { status: 400 }
      );
    }

    const apiKey = process.env.STAKABA_API_KEY;
    const baseUrl = process.env.STAKABA_BASE_URL;

    if (!apiKey || !baseUrl) {
      console.error("STAKABA ENVIRONMENT VARIABLES MISSING");

      return NextResponse.json(
        { success: false, message: "Huduma ya malipo haijasanidiwa." },
        { status: 500 }
      );
    }

    // Verify student
    const { data: student, error: studentError } =
      await supabaseAdmin
        .from("students")
       .select("id, class_name, group_id")
        .eq("id", studentId)
        .maybeSingle();

    if (studentError || !student) {
      return NextResponse.json(
        { success: false, message: "Mwanafunzi hakupatikana." },
        { status: 404 }
      );
    }

    // Verify published examination and get amount from database
    const { data: exam, error: examError } =
      await supabaseAdmin
        .from("exams")
        .select("id, class_id, access_fee_tsh, academic_year, status")
        .eq("id", examId)
        .eq("status", "published")
        .maybeSingle();

    if (examError || !exam) {
      return NextResponse.json(
        { success: false, message: "Mtihani haupatikani au haujachapishwa." },
        { status: 404 }
      );
    }
// Verify that the student belongs to the examination's class
let studentClassId: string | null = null;

if (student.group_id) {
  const { data: studentGroup, error: groupError } =
    await supabaseAdmin
      .from("class_groups")
      .select("class_id")
      .eq("id", student.group_id)
      .maybeSingle();

  if (groupError) {
    throw new Error("Failed to verify student's class group.");
  }

  studentClassId = studentGroup?.class_id ?? null;
}

if (!studentClassId && student.class_name) {
  const { data: studentClass, error: classError } =
    await supabaseAdmin
      .from("classes")
      .select("id")
      .ilike("class_name", student.class_name)
      .eq("school_level", "Secondary")
      .maybeSingle();

  if (classError) {
    throw new Error("Failed to verify student's class.");
  }

  studentClassId = studentClass?.id ?? null;
}

if (!studentClassId || studentClassId !== exam.class_id) {
  return NextResponse.json(
    {
      success: false,
      message: "Mwanafunzi huyu si wa darasa la mtihani uliochaguliwa.",
    },
    { status: 403 }
  );
}
    const amount = Number(exam.access_fee_tsh);

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return NextResponse.json(
        { success: false, message: "Ada ya mtihani si sahihi." },
        { status: 400 }
      );
    }

    // Ensure this student has results for this examination
    const { data: result, error: resultError } =
      await supabaseAdmin
        .from("exam_results")
        .select("id")
        .eq("student_id", studentId)
        .eq("exam_id", examId)
        .maybeSingle();

    if (resultError || !result) {
      return NextResponse.json(
        { success: false, message: "Matokeo ya mwanafunzi hayajapatikana." },
        { status: 404 }
      );
    }

    // Check whether access was already granted
    const { data: existingGrant, error: grantError } =
      await supabaseAdmin
        .from("exam_access_grants")
        .select("id")
        .eq("student_id", studentId)
        .eq("exam_id", examId)
        .maybeSingle();

    if (grantError) {
      throw new Error("Failed to check existing exam access.");
    }

    if (existingGrant) {
      return NextResponse.json({
        success: true,
        already_paid: true,
        message: "Mtihani huu tayari umelipiwa.",
      });
    }

    // Prevent another payment prompt while one is pending
    const { data: pendingPayments, error: pendingError } =
      await supabaseAdmin
        .from("exam_payments")
        .select("id, merchant_reference")
        .eq("student_id", studentId)
        .eq("exam_id", examId)
        .eq("status", "pending")
        .limit(1);

    if (pendingError) {
      throw new Error("Failed to check pending payments.");
    }

    if (pendingPayments && pendingPayments.length > 0) {
      return NextResponse.json(
        {
          success: false,
          pending: true,
          message:
            "Ombi la malipo tayari lipo. Subiri uthibitisho kabla ya kujaribu tena.",
        },
        { status: 409 }
      );
    }

    // Create local payment record first
    const merchantReference = randomUUID();

    const { data: payment, error: insertError } =
      await supabaseAdmin
        .from("exam_payments")
        .insert({
          student_id: studentId,
          exam_id: examId,
          amount_tsh: amount,
          currency: "TZS",
          provider: "stakaba",
          merchant_reference: merchantReference,
          phone_number: phoneNumber,
          status: "pending",
        })
        .select("id")
        .single();

    if (insertError || !payment) {
      console.error("PAYMENT RECORD INSERT ERROR:", insertError);
      throw new Error("Failed to create local payment record.");
    }

    paymentId = payment.id;

    // Initiate Stakaba mobile money collection
    const response = await fetch(
      `${baseUrl.replace(/\/+$/, "")}/api/v1/payments/collection`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
        },
        body: JSON.stringify({
          grossAmount: amount,
          currency: "TZS",
          mobileNumber: phoneNumber,
          network,
          metadata: {
            paymentId: payment.id,
            studentId,
            examId,
            idempotencyKey: merchantReference,
          },
        }),
        cache: "no-store",
      }
    );

    const gatewayData = await response.json().catch(() => null);

    if (!response.ok) {
      await supabaseAdmin
        .from("exam_payments")
        .update({
          status: "failed",
          gateway_response: gatewayData ?? {
            message: "Payment provider request failed.",
            http_status: response.status,
          },
          updated_at: new Date().toISOString(),
        })
        .eq("id", payment.id);

      console.error("STAKABA COLLECTION ERROR:", response.status);

      return NextResponse.json(
        {
          success: false,
          message: "Imeshindikana kuanzisha ombi la malipo. Jaribu tena.",
        },
        { status: 502 }
      );
    }

    const internalReference =
      typeof gatewayData?.internalReference === "string"
        ? gatewayData.internalReference
        : "";

    if (!internalReference) {
      console.error("STAKABA RESPONSE MISSING INTERNAL REFERENCE");

      return NextResponse.json(
        {
          success: false,
          message: "Ombi limetumwa lakini uthibitisho wa kumbukumbu haujapatikana. Wasiliana na shule.",
        },
        { status: 502 }
      );
    }

    const { error: updateError } = await supabaseAdmin
      .from("exam_payments")
      .update({
        provider_transaction_id: internalReference,
        gateway_response: gatewayData,
        updated_at: new Date().toISOString(),
      })
      .eq("id", payment.id);

    if (updateError) {
      console.error("SAVE STAKABA REFERENCE ERROR:", updateError);
      throw new Error("Failed to save provider reference.");
    }

    return NextResponse.json({
      success: true,
      status: "pending",
      message:
        "Ombi la malipo limetumwa. Tafadhali angalia simu yako na uthibitishe malipo.",
      payment_reference: internalReference,
    });
  } catch (error) {
    console.error("PUBLIC PAYMENT API ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Kuna hitilafu wakati wa kuanzisha malipo.",
      },
      { status: 500 }
    );
  }
}
