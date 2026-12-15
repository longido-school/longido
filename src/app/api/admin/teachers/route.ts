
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

function getClassIds(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;

  return Array.from(
    new Set(
      value.filter(
        (id): id is string =>
          typeof id === "string" && id.trim().length > 0
      )
    )
  );
}

function validEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// GET: Orodha ya walimu, email, madarasa na assignments
export async function GET() {
  try {
    const auth = await authorizeAdmin();

    if (!auth.authorized) {
      return NextResponse.json(
        { error: "Huna ruhusa ya kufanya kitendo hiki." },
        { status: 403 }
      );
    }

    const [
      teachersResult,
      classesResult,
      assignmentsResult,
      usersResult,
    ] = await Promise.all([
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

      supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      }),
    ]);

    if (teachersResult.error) throw teachersResult.error;
    if (classesResult.error) throw classesResult.error;
    if (assignmentsResult.error) throw assignmentsResult.error;
    if (usersResult.error) throw usersResult.error;

    const emailMap = new Map(
      usersResult.data.users.map((user) => [
        user.id,
        user.email ?? "",
      ])
    );

    const teachers = teachersResult.data.map((teacher) => ({
      ...teacher,
      email: emailMap.get(teacher.id) ?? "",
    }));

    return NextResponse.json({
      teachers,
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
      typeof body.full_name === "string"
        ? body.full_name.trim()
        : "";

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const classIds = getClassIds(body.class_ids);

    if (!fullName || !email || classIds === null) {
      return NextResponse.json(
        { error: "Jina, email na orodha ya madarasa vinahitajika." },
        { status: 400 }
      );
    }

    if (
      fullName.length > 150 ||
      email.length > 254 ||
      !validEmail(email)
    ) {
      return NextResponse.json(
        { error: "Jina au email si sahihi." },
        { status: 400 }
      );
    }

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

    const { data: inviteData, error: inviteError } =
      await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
        data: { full_name: fullName },
        redirectTo: "https://www.longidosec.sc.tz/update-password",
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

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .insert({
        id: createdUserId,
        full_name: fullName,
        role: "teacher",
      });

    if (profileError) throw profileError;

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

// PATCH: Kuhariri jina, email au madarasa ya mwalimu
export async function PATCH(request: NextRequest) {
  try {
    const auth = await authorizeAdmin();

    if (!auth.authorized) {
      return NextResponse.json(
        { error: "Huna ruhusa ya kufanya kitendo hiki." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const teacherId =
      typeof body.teacher_id === "string"
        ? body.teacher_id.trim()
        : "";

    if (!teacherId) {
      return NextResponse.json(
        { error: "ID ya mwalimu inahitajika." },
        { status: 400 }
      );
    }

    const { data: teacher, error: teacherError } = await supabaseAdmin
      .from("profiles")
      .select("id, role")
      .eq("id", teacherId)
      .single();

    if (teacherError || !teacher || teacher.role !== "teacher") {
      return NextResponse.json(
        { error: "Mwalimu huyo hajapatikana." },
        { status: 404 }
      );
    }

    const hasName = body.full_name !== undefined;
    const hasEmail = body.email !== undefined;
    const hasClasses = body.class_ids !== undefined;

    if (!hasName && !hasEmail && !hasClasses) {
      return NextResponse.json(
        { error: "Hakuna taarifa mpya za kuhifadhi." },
        { status: 400 }
      );
    }

    let fullName: string | undefined;
    let email: string | undefined;
    let classIds: string[] | undefined;

    if (hasName) {
      if (typeof body.full_name !== "string") {
        return NextResponse.json(
          { error: "Jina si sahihi." },
          { status: 400 }
        );
      }

      fullName = body.full_name.trim();

      if (!fullName || fullName.length > 150) {
        return NextResponse.json(
          { error: "Jina linahitajika na lisizidi herufi 150." },
          { status: 400 }
        );
      }
    }

    if (hasEmail) {
  if (typeof body.email !== "string") {
    return NextResponse.json(
      { error: "Email si sahihi." },
      { status: 400 }
    );
  }

  const newEmail = body.email.trim().toLowerCase();

  if (!validEmail(newEmail) || newEmail.length > 254) {
    return NextResponse.json(
      { error: "Email uliyoingiza si sahihi." },
      { status: 400 }
    );
  }

  email = newEmail;
}

    if (hasClasses) {
      classIds = getClassIds(body.class_ids) ?? undefined;

      if (!classIds) {
        return NextResponse.json(
          { error: "Orodha ya madarasa si sahihi." },
          { status: 400 }
        );
      }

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
    }

    // Sasisha jina kwenye profile
    if (fullName !== undefined) {
      const { error } = await supabaseAdmin
        .from("profiles")
        .update({ full_name: fullName })
        .eq("id", teacherId);

      if (error) throw error;
    }

    // Badilisha assignments za mwalimu
    if (classIds !== undefined) {
      const { error: deleteError } = await supabaseAdmin
        .from("teacher_classes")
        .delete()
        .eq("teacher_id", teacherId);

      if (deleteError) throw deleteError;

      if (classIds.length > 0) {
        const assignments = classIds.map((classId) => ({
          teacher_id: teacherId,
          class_id: classId,
        }));

        const { error: insertError } = await supabaseAdmin
          .from("teacher_classes")
          .insert(assignments);

        if (insertError) throw insertError;
      }
    }

    // Badilisha email kupitia Supabase Auth.
    // Supabase inaweza kuhitaji uthibitisho wa email mpya.
    if (email !== undefined) {
      const { error: emailError } =
        await supabaseAdmin.auth.admin.updateUserById(teacherId, {
          email,
        });

      if (emailError) {
        return NextResponse.json(
          {
            error: `Jina/madarasa yamehifadhiwa, lakini email haikubadilika: ${emailError.message}`,
          },
          { status: 400 }
        );
      }
    }

    return NextResponse.json({
      message: "Taarifa za mwalimu zimehifadhiwa.",
    });

  } catch (error) {
  console.error("PATCH teacher error:", error);

  return NextResponse.json(
    {
      error: "Imeshindikana kuhifadhi mabadiliko ya mwalimu.",
    },
    { status: 500 }
  );
}
}


// DELETE: Kufuta mwalimu ikiwa hana historia ya mitihani/matokeo
export async function DELETE(request: NextRequest) {
  let deleteStage = "starting";

  try {
    deleteStage = "authorize admin";

    const auth = await authorizeAdmin();

    if (!auth.authorized) {
      return NextResponse.json(
        { error: "Huna ruhusa ya kufanya kitendo hiki." },
        { status: 403 }
      );
    }

    deleteStage = "read request";

    const body = await request.json();

    const teacherId =
      typeof body.teacher_id === "string"
        ? body.teacher_id.trim()
        : "";

    if (!teacherId) {
      return NextResponse.json(
        { error: "ID ya mwalimu inahitajika." },
        { status: 400 }
      );
    }

    deleteStage = "find teacher";

    const { data: teacher, error: teacherError } =
      await supabaseAdmin
        .from("profiles")
        .select("id, role")
        .eq("id", teacherId)
        .single();

    if (teacherError || !teacher || teacher.role !== "teacher") {
      return NextResponse.json(
        { error: "Mwalimu huyo hajapatikana." },
        { status: 404 }
      );
    }

    deleteStage = "check teacher history";

    const [
      createdExams,
      publishedExams,
      createdResults,
    ] = await Promise.all([
      supabaseAdmin
        .from("exams")
        .select("id", { count: "exact", head: true })
        .eq("created_by", teacherId),

      supabaseAdmin
        .from("exams")
        .select("id", { count: "exact", head: true })
        .eq("published_by", teacherId),

      supabaseAdmin
        .from("exam_results")
        .select("id", { count: "exact", head: true })
        .eq("created_by", teacherId),
    ]);

    if (
      createdExams.error ||
      publishedExams.error ||
      createdResults.error
    ) {
      throw (
        createdExams.error ||
        publishedExams.error ||
        createdResults.error
      );
    }

    const historyCount =
      (createdExams.count ?? 0) +
      (publishedExams.count ?? 0) +
      (createdResults.count ?? 0);

    if (historyCount > 0) {
      return NextResponse.json(
        {
          error:
            "Mwalimu ana rekodi za kihistoria za mitihani au matokeo. Akaunti haiwezi kufutwa ili kulinda historia ya shule.",
          history_count: historyCount,
        },
        { status: 409 }
      );
    }

    deleteStage = "delete teacher_classes";

    const { error: assignmentError } = await supabaseAdmin
      .from("teacher_classes")
      .delete()
      .eq("teacher_id", teacherId);

    if (assignmentError) throw assignmentError;

    deleteStage = "delete profiles";

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .delete()
      .eq("id", teacherId)
      .eq("role", "teacher");

    if (profileError) throw profileError;

    deleteStage = "delete Supabase Auth user";

    const { error: deleteUserError } =
      await supabaseAdmin.auth.admin.deleteUser(teacherId);

    if (deleteUserError) throw deleteUserError;

    return NextResponse.json({
      message: "Akaunti ya mwalimu imefutwa.",
    });

  } catch (error) {
    console.error("DELETE teacher failed at:", deleteStage);
    console.error("Full error:", error);

    return NextResponse.json(
      { error: "Imeshindikana kufuta akaunti ya mwalimu." },
      { status: 500 }
    );
  }
}
