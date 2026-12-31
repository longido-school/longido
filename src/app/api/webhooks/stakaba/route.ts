
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
export async function GET() {
  return NextResponse.json({
    success: true,
    message: "Stakaba webhook endpoint is active.",
  });
}
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (body?.event !== "transaction.updated" || !body?.transaction) {
      return NextResponse.json(
        { received: true, message: "Event ignored." },
        { status: 200 }
      );
    }

    const webhookTransaction = body.transaction;

    const internalReference =
      typeof webhookTransaction.internalReference === "string"
        ? webhookTransaction.internalReference
        : "";

    if (!internalReference) {
      return NextResponse.json(
        { received: false, message: "Missing transaction reference." },
        { status: 400 }
      );
    }

    // Find our local payment
    const { data: payment, error: paymentError } =
      await supabaseAdmin
        .from("exam_payments")
        .select(
          "id, student_id, exam_id, amount_tsh, phone_number, status, provider_transaction_id"
        )
        .eq("provider", "stakaba")
        .eq("provider_transaction_id", internalReference)
        .maybeSingle();

    if (paymentError) {
      throw new Error("Could not find local payment.");
    }

    if (!payment) {
      console.error("UNKNOWN STAKABA PAYMENT:", internalReference);

      return NextResponse.json(
        { received: false, message: "Payment not found." },
        { status: 404 }
      );
    }

    // Verify directly with Stakaba
    const apiKey = process.env.STAKABA_API_KEY;
    const baseUrl = process.env.STAKABA_BASE_URL;

    if (!apiKey || !baseUrl) {
      throw new Error("Stakaba environment variables are missing.");
    }

    const verificationResponse = await fetch(
      `${baseUrl.replace(/\/+$/, "")}/api/v1/transactions/${encodeURIComponent(internalReference)}`,
      {
        method: "GET",
        headers: {
          "x-api-key": apiKey,
          "Content-Type": "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      }
    );

    if (!verificationResponse.ok) {
      throw new Error("Stakaba transaction verification failed.");
    }

    const verificationData = await verificationResponse.json();
    const transaction = verificationData?.transaction;

    if (!transaction) {
      throw new Error("Invalid Stakaba verification response.");
    }

    // Match the verified transaction to our local payment
    if (
      transaction.internalReference !== internalReference ||
      transaction.type !== "COLLECTION" ||
      Number(transaction.grossAmount) !== payment.amount_tsh ||
      transaction.currency !== "TZS" ||
      transaction.mobileNumber !== payment.phone_number
    ) {
      console.error("STAKABA TRANSACTION MISMATCH:", internalReference);

      return NextResponse.json(
        { received: false, message: "Transaction details do not match." },
        { status: 400 }
      );
    }

    const verifiedStatus = transaction.status;

    if (verifiedStatus === "PENDING") {
      return NextResponse.json(
        { received: true, status: "pending" },
        { status: 200 }
      );
    }

    if (verifiedStatus === "FAILED") {
      if (payment.status !== "successful") {
        const { error } = await supabaseAdmin
          .from("exam_payments")
          .update({
            status: "failed",
            gateway_response: verificationData,
            callback_received_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", payment.id);

        if (error) throw error;
      }

      return NextResponse.json(
        { received: true, status: "failed" },
        { status: 200 }
      );
    }

    if (verifiedStatus !== "SUCCESS") {
      return NextResponse.json(
        { received: false, message: "Unknown transaction status." },
        { status: 400 }
      );
    }

    // Read academic year for the access grant
    const { data: exam, error: examError } =
      await supabaseAdmin
        .from("exams")
        .select("academic_year")
        .eq("id", payment.exam_id)
        .maybeSingle();

    if (examError || !exam) {
      throw new Error("Examination record not found.");
    }

    // Mark payment successful
    const now = new Date().toISOString();

    const { error: updateError } = await supabaseAdmin
      .from("exam_payments")
      .update({
        status: "successful",
        gateway_response: verificationData,
        paid_at: now,
        callback_received_at: now,
        updated_at: now,
      })
      .eq("id", payment.id);

    if (updateError) throw updateError;

    // Grant access once for this student and examination
    const { error: grantError } = await supabaseAdmin
      .from("exam_access_grants")
      .upsert(
        {
          student_id: payment.student_id,
          exam_id: payment.exam_id,
          payment_id: payment.id,
          academic_year: exam.academic_year,
        },
        {
          onConflict: "student_id,exam_id",
          ignoreDuplicates: true,
        }
      );

    if (grantError) {
      console.error("EXAM ACCESS GRANT ERROR:", grantError);
      throw new Error("Could not grant examination access.");
    }

    return NextResponse.json(
      {
        received: true,
        status: "successful",
        message: "Payment verified and access granted.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("STAKABA WEBHOOK ERROR:", error);

    return NextResponse.json(
      { received: false, message: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
