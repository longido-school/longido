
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
          } catch {}
        },
      },
    }
  );

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return false;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

 return profile?.role === "admin" ? user.id : null;
}

function validEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// GET: Orodha ya madarasa na Class Patrons
export async function GET() {
  try {
   const adminId = await authorizeAdmin();

if (!adminId) {
      return NextResponse.json(
        { error: "Huna ruhusa." },
        { status: 403 }
      );
    }

    const [classesResult, assignmentsResult] =
      await Promise.all([
        supabaseAdmin
          .from("classes")
          .select("id, class_name, school_level")
          .eq("school_level", "Secondary")
          .order("class_name"),

        supabaseAdmin
          .from("class_patron_assignments")
          .select(`
            id,
            class_id,
            teacher_id,
            is_active,
            assigned_at,
            profiles:teacher_id (
              full_name,
              role
            ),
            classes:class_id (
              class_name
            )
          `)
          .eq("is_active", true),
      ]);

    if (classesResult.error) throw classesResult.error;
    if (assignmentsResult.error) throw assignmentsResult.error;

    return NextResponse.json({
      classes: classesResult.data,
      assignments: assignmentsResult.data,
    });
  } catch (error) {
    console.error("GET class patrons:", error);

    return NextResponse.json(
      { error: "Imeshindikana kupata taarifa." },
      { status: 500 }
    );
  }
}

// POST: Kusajili Class Patron na kumpangia Form

export async function POST(request: NextRequest) {
  let createdUserId: string | null = null;
  let existingUserId: string | null = null;
  let previousRole: string | null = null;
  let assignmentId: string | null = null;

  try {
    const adminId = await authorizeAdmin();

    if (!adminId) {
      return NextResponse.json(
        { error: "Huna ruhusa." },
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

    const classId =
      typeof body.class_id === "string"
        ? body.class_id.trim()
        : "";

    if (
      !fullName ||
      fullName.length > 150 ||
      !validEmail(email) ||
      email.length > 254 ||
      !classId
    ) {
      return NextResponse.json(
        { error: "Jina, email na Form vinahitajika." },
        { status: 400 }
      );
    }

    const { data: schoolClass, error: classError } =
      await supabaseAdmin
        .from("classes")
        .select("id, class_name, school_level")
        .eq("id", classId)
        .eq("school_level", "Secondary")
        .single();

    if (classError || !schoolClass) {
      return NextResponse.json(
        { error: "Form haijapatikana." },
        { status: 404 }
      );
    }

    const { data: existingAssignment, error: existingError } =
      await supabaseAdmin
        .from("class_patron_assignments")
        .select("id")
        .eq("class_id", classId)
        .eq("is_active", true)
        .maybeSingle();

    if (existingError) throw existingError;

    if (existingAssignment) {
      return NextResponse.json(
        { error: "Form hii tayari ina Class Patron." },
        { status: 409 }
      );
    }

    // Tafuta kama email tayari ipo Supabase Auth.
    const { data: usersData, error: usersError } =
      await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });

    if (usersError) throw usersError;

    const existingUser = usersData.users.find(
      (user) => user.email?.toLowerCase() === email
    );

    let userId: string;

    if (existingUser) {
      userId = existingUser.id;
      existingUserId = userId;

      const { data: profile, error: profileError } =
        await supabaseAdmin
          .from("profiles")
          .select("id, role")
          .eq("id", userId)
          .maybeSingle();

      if (profileError) throw profileError;

      if (!profile) {
        return NextResponse.json(
          { error: "Akaunti hii haina profile. Kagua kwanza." },
          { status: 409 }
        );
      }

      if (profile.role !== "teacher") {
        return NextResponse.json(
          {
            error:
              "Email hii tayari ina role nyingine. Akaunti hiyo haiwezi kubadilishwa.",
          },
          { status: 409 }
        );
      }

      previousRole = profile.role;

      const { error: updateError } = await supabaseAdmin
        .from("profiles")
        .update({
          full_name: fullName,
          role: "class_patron",
        })
        .eq("id", userId);

      if (updateError) throw updateError;
    } else {
      const { data: inviteData, error: inviteError } =
        await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
          data: { full_name: fullName },
          redirectTo:
            "https://www.longidosec.sc.tz/update-password",
        });

      if (inviteError || !inviteData.user) {
        return NextResponse.json(
          {
            error:
              inviteError?.message ||
              "Imeshindikana kutuma mwaliko.",
          },
          { status: 400 }
        );
      }

      userId = inviteData.user.id;
      createdUserId = userId;

      const { error: profileError } = await supabaseAdmin
        .from("profiles")
        .insert({
          id: userId,
          full_name: fullName,
          role: "class_patron",
        });

      if (profileError) throw profileError;
    }

    const { data: assignment, error: assignmentError } =
      await supabaseAdmin
        .from("class_patron_assignments")
        .insert({
          class_id: classId,
          teacher_id: userId,
          is_active: true,
        })
        .select("id")
        .single();

    if (assignmentError) throw assignmentError;

    assignmentId = assignment.id;

    const { error: logError } = await supabaseAdmin
      .from("activity_logs")
      .insert({
        actor_id: adminId,
        action: "class_patron_assigned",
        target_table: "class_patron_assignments",
        target_id: assignment.id,
        details: {
          class_name: schoolClass.class_name,
          patron_name: fullName,
          patron_email: email,
          reused_existing_account: Boolean(existingUserId),
        },
      });

    if (logError) throw logError;

    return NextResponse.json(
      {
        message: existingUserId
          ? "Akaunti iliyokuwepo imebadilishwa kuwa Class Patron na kupangiwa Form."
          : "Class Patron amesajiliwa na kupangiwa Form.",
        teacher_id: userId,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST class patron:", error);

    if (assignmentId) {
      await supabaseAdmin
        .from("class_patron_assignments")
        .delete()
        .eq("id", assignmentId);
    }

    if (existingUserId && previousRole) {
      await supabaseAdmin
        .from("profiles")
        .update({ role: previousRole })
        .eq("id", existingUserId);
    }

    if (createdUserId) {
      await supabaseAdmin
        .from("profiles")
        .delete()
        .eq("id", createdUserId);

      await supabaseAdmin.auth.admin.deleteUser(createdUserId);
    }

    return NextResponse.json(
      { error: "Usajili wa Class Patron umeshindikana." },
      { status: 500 }
    );
  }
}

