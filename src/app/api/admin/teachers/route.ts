
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

async function authorizeAdmin() {
  const cookieStore = await cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Cookie updates may not be available in every server context.
          }
        },
      },
    }
  );

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { authorized: false as const };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (error || profile?.role !== "admin") {
    return { authorized: false as const };
  }

  return { authorized: true as const };
}

// GET: Orodha ya walimu, madarasa na assignments
export async function GET() {
  try {
    const auth = await authorizeAdmin();

    if (!auth.authorized) {
      return NextResponse.json(
        { error: "Huna ruhusa ya kufanya kitendo hiki." },
        { status: 403 }
      );
    }

    const [teachersResult, classesResult, assignmentsResult] =
      await Promise.all([
        supabaseAdmin
          .from("profiles")
          .select("id, full_name, created_at")
          .eq("role", "teacher")
          .order("created_at", { ascending: false }),

        supabaseAdmin
          .from("classes")
          .select("id, school_level, class_name")
          .eq("school_level", "Secondary")
          .order("class_name"),

        supabaseAdmin
          .from("teacher_classes")
          .select("id, teacher_id, class_id, created_at"),
      ]);

    if (teachersResult.error) throw teachersResult.error;
    if (classesResult.error) throw classesResult.error;
    if (assignmentsResult.error) throw assignmentsResult.error;

    return NextResponse.json({
      teachers: teachersResult.data,
      classes: classesResult.data,
      assignments: assignmentsResult.data,
    });
  } catch (error) {
    console.error("GET teachers error:", error);

    return NextResponse.json(
      { error: "Imeshindikana kupata taarifa za walimu." },
      { status: 500 }
    );
  }
}

// POST: Kusajili mwalimu na kumpangia madarasa
export async function POST(request: NextRequest) {
  let createdUserId: string | null = null;

  try {
    const auth = await authorizeAdmin();

    if (!auth.authorized) {
      return NextResponse.json(
        { error: "Huna ruhusa ya kufanya kitendo hiki." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const fullName =
      typeof body.full_name === "string" ? body.full_name.trim() : "";

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

  const rawClassIds: unknown = body.class_ids;

const classIds: string[] = Array.isArray(rawClassIds)
  ? Array.from(
      new Set(
        rawClassIds.filter(
          (id): id is string =>
            typeof id === "string" && id.trim().length > 0
        )
      )
    )
  : [];

    if (!fullName || !email) {
      return NextResponse.json(
        { error: "Jina kamili na email vinahitajika." },
        { status: 400 }
      );
    }

    if (fullName.length > 150 || email.length > 254) {
      return NextResponse.json(
        { error: "Jina au email ni ndefu kupita kiasi." },
        { status: 400 }
      );
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
      return NextResponse.json(
        { error: "Email uliyoingiza si sahihi." },
        { status: 400 }
      );
    }

    // Hakikisha madarasa yote ni ya Secondary
    if (classIds.length > 0) {
      const { data: validClasses, error: classError } =
        await supabaseAdmin
          .from("classes")
          .select("id")
          .eq("school_level", "Secondary")
          .in("id", classIds);

      if (classError) throw classError;

      if (!validClasses || validClasses.length !== classIds.length) {
        return NextResponse.json(
          { error: "Kuna darasa lisilo sahihi au lisilo la Secondary." },
          { status: 400 }
        );
      }
    }

    // Tuma mwaliko wa kujiunga kwa email
    const { data: inviteData, error: inviteError } =
      await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
        data: {
          full_name: fullName,
        },
        redirectTo: `${new URL(request.url).origin}/update-password`,
      });

    if (inviteError || !inviteData.user) {
      return NextResponse.json(
        {
          error:
            inviteError?.message ||
            "Imeshindikana kutuma mwaliko kwa mwalimu.",
        },
        { status: 400 }
      );
    }

    createdUserId = inviteData.user.id;

    // Tengeneza profile ya mwalimu
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .insert({
        id: createdUserId,
        full_name: fullName,
        role: "teacher",
      });

    if (profileError) throw profileError;

    // Mpe mwalimu madarasa aliyochaguliwa
    if (classIds.length > 0) {
      const assignments = classIds.map((classId) => ({
        teacher_id: createdUserId,
        class_id: classId,
      }));

      const { error: assignmentError } = await supabaseAdmin
        .from("teacher_classes")
        .insert(assignments);

      if (assignmentError) throw assignmentError;
    }

    return NextResponse.json(
      {
        message: "Mwalimu amesajiliwa. Mwaliko umetumwa kwenye email yake.",
        teacher_id: createdUserId,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST teacher error:", error);

    // Ondoa akaunti mpya ikiwa usajili haujakamilika
    if (createdUserId) {
      await supabaseAdmin
        .from("teacher_classes")
        .delete()
        .eq("teacher_id", createdUserId);

      await supabaseAdmin
        .from("profiles")
        .delete()
        .eq("id", createdUserId);

      await supabaseAdmin.auth.admin.deleteUser(createdUserId);
    }

    return NextResponse.json(
      { error: "Usajili umeshindikana. Kagua taarifa na ujaribu tena." },
      { status: 500 }
    );
  }
}
