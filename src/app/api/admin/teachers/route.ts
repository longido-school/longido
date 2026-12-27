
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const STAFF_ROLES = [
  "teacher",
  "class_patron",
  "stream_teacher",
  "academic",
  "headmaster",
] as const;

type StaffRole = (typeof STAFF_ROLES)[number];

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
            // Cookie updates may not be available in every context.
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

  const { data: profile, error } = await supabaseAdmin
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (
    error ||
    profile?.role !== "admin" ||
    profile.is_active !== true
  ) {
    return { authorized: false as const };
  }

  return {
    authorized: true as const,
    actorId: user.id,
  };
}

function getClassIds(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;

  const ids = value.filter(
    (id): id is string =>
      typeof id === "string" && id.trim().length > 0
  );

  if (ids.length !== value.length) return null;

  return [...new Set(ids.map((id) => id.trim()))];
}

function getValidRoles(value: unknown): StaffRole[] | null {
  if (!Array.isArray(value) || value.length === 0) {
    return null;
  }

  if (
    value.some(
      (role) =>
        typeof role !== "string" ||
        !STAFF_ROLES.includes(role as StaffRole)
    )
  ) {
    return null;
  }

  return [...new Set(value)] as StaffRole[];
}

function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function writeActivityLog(
  actorId: string,
  action: string,
  targetId: string,
  details: Record<string, unknown>
) {
  const { error } = await supabaseAdmin
    .from("activity_logs")
    .insert({
      actor_id: actorId,
      action,
      target_table: "profiles",
      target_id: targetId,
      details,
    });

  if (error) {
    console.error("ACTIVITY LOG ERROR:", error);
  }
}

async function validateSecondaryClasses(classIds: string[]) {
  if (classIds.length === 0) return true;

  const { data, error } = await supabaseAdmin
    .from("classes")
    .select("id")
    .eq("school_level", "Secondary")
    .in("id", classIds);

  if (error) throw error;

  return data?.length === classIds.length;
}

async function getActiveRoles(userId: string): Promise<StaffRole[]> {
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role, is_active")
    .eq("user_id", userId);

  if (error) throw error;

  return (data ?? [])
    .filter(
      (item) =>
        item.is_active &&
        STAFF_ROLES.includes(item.role as StaffRole)
    )
    .map((item) => item.role as StaffRole);
}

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
      profilesResult,
      rolesResult,
      classesResult,
      assignmentsResult,
      usersResult,
    ] = await Promise.all([
      supabaseAdmin
        .from("profiles")
        .select("id, full_name, role, is_active, created_at")
        .order("created_at", { ascending: false }),

      supabaseAdmin
        .from("user_roles")
        .select("user_id, role, is_active"),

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

    if (profilesResult.error) throw profilesResult.error;
    if (rolesResult.error) throw rolesResult.error;
    if (classesResult.error) throw classesResult.error;
    if (assignmentsResult.error) throw assignmentsResult.error;
    if (usersResult.error) throw usersResult.error;

    const emailMap = new Map(
      usersResult.data.users.map((user) => [
        user.id,
        user.email ?? "",
      ])
    );

    const rolesMap = new Map<string, StaffRole[]>();

    for (const item of rolesResult.data ?? []) {
      if (
        item.is_active &&
        STAFF_ROLES.includes(item.role as StaffRole)
      ) {
        const existing = rolesMap.get(item.user_id) ?? [];
        existing.push(item.role as StaffRole);
        rolesMap.set(item.user_id, existing);
      }
    }

    const teachers = profilesResult.data
      .filter((profile) => {
        const roles = rolesMap.get(profile.id) ?? [];

        return (
          STAFF_ROLES.includes(profile.role as StaffRole) ||
          roles.length > 0
        );
      })
      .map((profile) => {
        const roles = rolesMap.get(profile.id) ?? [];

        const effectiveRoles =
          roles.length > 0
            ? roles
            : STAFF_ROLES.includes(profile.role as StaffRole)
              ? [profile.role as StaffRole]
              : [];

        return {
          ...profile,
          email: emailMap.get(profile.id) ?? "",
          roles: effectiveRoles,
        };
      });

    return NextResponse.json({
      teachers,
      classes: classesResult.data,
      assignments: assignmentsResult.data,
    });
  } catch (error) {
    console.error("GET staff error:", error);

    return NextResponse.json(
      { error: "Imeshindikana kupata taarifa za watumishi." },
      { status: 500 }
    );
  }
}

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
    const roles = body.roles === undefined
      ? ["teacher"] as StaffRole[]
      : getValidRoles(body.roles);

    if (!fullName || !email || classIds === null || !roles) {
      return NextResponse.json(
        { error: "Jina, email, roles na madarasa si sahihi." },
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

    if (
      classIds.length > 0 &&
      !roles.includes("teacher")
    ) {
      return NextResponse.json(
        { error: "Madarasa yanaweza kuhusishwa na role ya teacher pekee." },
        { status: 400 }
      );
    }

    if (!(await validateSecondaryClasses(classIds))) {
      return NextResponse.json(
        { error: "Kuna darasa lisilo sahihi au lisilo la Secondary." },
        { status: 400 }
      );
    }

    const { data: inviteData, error: inviteError } =
      await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
        data: { full_name: fullName },
        redirectTo: "https://longidosec.sc.tz/update-password",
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

    createdUserId = inviteData.user.id;

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .insert({
        id: createdUserId,
        full_name: fullName,
        role: roles[0],
        is_active: true,
      });

    if (profileError) throw profileError;

    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert(
        roles.map((role) => ({
          user_id: createdUserId!,
          role,
          is_active: true,
          assigned_by: auth.actorId,
        }))
      );

    if (roleError) throw roleError;

    if (classIds.length > 0) {
      const { error: assignmentError } = await supabaseAdmin
        .from("teacher_classes")
        .insert(
          classIds.map((classId) => ({
            teacher_id: createdUserId!,
            class_id: classId,
          }))
        );

      if (assignmentError) throw assignmentError;
    }

    await writeActivityLog(
      auth.actorId,
      "REGISTER_STAFF",
      createdUserId,
      {
        full_name: fullName,
        email,
        roles,
        class_ids: classIds,
      }
    );

    return NextResponse.json(
      {
        message: "Akaunti imesajiliwa na mwaliko umetumwa kwenye email.",
        teacher_id: createdUserId,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST staff error:", error);

    if (createdUserId) {
      await supabaseAdmin
        .from("teacher_classes")
        .delete()
        .eq("teacher_id", createdUserId);

      await supabaseAdmin
        .from("user_roles")
        .delete()
        .eq("user_id", createdUserId);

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

    const staffId =
      typeof body.teacher_id === "string"
        ? body.teacher_id.trim()
        : "";

    if (!staffId) {
      return NextResponse.json(
        { error: "ID ya mtumishi inahitajika." },
        { status: 400 }
      );
    }

    if (staffId === auth.actorId) {
      return NextResponse.json(
        { error: "Huwezi kubadilisha akaunti yako kupitia ukurasa huu." },
        { status: 403 }
      );
    }

    const { data: staff, error: staffError } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, role, is_active")
      .eq("id", staffId)
      .single();

    if (staffError || !staff) {
      return NextResponse.json(
        { error: "Mtumishi huyo hajapatikana." },
        { status: 404 }
      );
    }

    const currentRoles = await getActiveRoles(staffId);

    const effectiveCurrentRoles =
      currentRoles.length > 0
        ? currentRoles
        : STAFF_ROLES.includes(staff.role as StaffRole)
          ? [staff.role as StaffRole]
          : [];

    // PASSWORD RESET
    if (
      body.password !== undefined ||
      body.confirm_password !== undefined
    ) {
      if (
        typeof body.password !== "string" ||
        typeof body.confirm_password !== "string"
      ) {
        return NextResponse.json(
          { error: "Password na uthibitisho wake vinahitajika." },
          { status: 400 }
        );
      }

      if (
        body.password.length < 8 ||
        body.password.length > 72 ||
        body.password !== body.confirm_password
      ) {
        return NextResponse.json(
          { error: "Password lazima iwe na herufi 8–72 na zote zifanane." },
          { status: 400 }
        );
      }

      const { error } = await supabaseAdmin.auth.admin.updateUserById(
        staffId,
        { password: body.password }
      );

      if (error) throw error;

      await writeActivityLog(
        auth.actorId,
        "RESET_STAFF_PASSWORD",
        staffId,
        { full_name: staff.full_name }
      );

      return NextResponse.json({
        message: "Password imebadilishwa kikamilifu.",
      });
    }

    // ACTIVATE / DEACTIVATE
    if (body.is_active !== undefined) {
      if (typeof body.is_active !== "boolean") {
        return NextResponse.json(
          { error: "Hali ya akaunti si sahihi." },
          { status: 400 }
        );
      }

      const newStatus = body.is_active;

      if (staff.is_active === newStatus) {
        return NextResponse.json({
          message: newStatus
            ? "Akaunti tayari iko active."
            : "Akaunti tayari imesimamishwa.",
        });
      }

      const { error: authError } =
        await supabaseAdmin.auth.admin.updateUserById(staffId, {
          ban_duration: newStatus ? "none" : "876000h",
        });

      if (authError) throw authError;

      const { error: profileError } = await supabaseAdmin
        .from("profiles")
        .update({ is_active: newStatus })
        .eq("id", staffId);

      if (profileError) {
        await supabaseAdmin.auth.admin.updateUserById(staffId, {
          ban_duration: newStatus ? "876000h" : "none",
        });

        throw profileError;
      }

      await writeActivityLog(
        auth.actorId,
        newStatus ? "ACTIVATE_STAFF" : "DEACTIVATE_STAFF",
        staffId,
        {
          full_name: staff.full_name,
          previous_status: staff.is_active,
          new_status: newStatus,
        }
      );

      return NextResponse.json({
        message: newStatus
          ? "Akaunti imerejeshwa kikamilifu."
          : "Akaunti imesimamishwa.",
      });
    }

    // UPDATE ROLES
    if (body.roles !== undefined) {
      const newRoles = getValidRoles(body.roles);

      if (!newRoles) {
        return NextResponse.json(
          { error: "Lazima uchague angalau role moja sahihi." },
          { status: 400 }
        );
      }

      const rolesToAdd = newRoles.filter(
        (role) => !currentRoles.includes(role)
      );

      const rolesToRemove = currentRoles.filter(
        (role) => !newRoles.includes(role)
      );

      if (rolesToAdd.length > 0) {
        const { error } = await supabaseAdmin
          .from("user_roles")
          .upsert(
            rolesToAdd.map((role) => ({
              user_id: staffId,
              role,
              is_active: true,
              assigned_by: auth.actorId,
            })),
            { onConflict: "user_id,role" }
          );

        if (error) throw error;
      }

      if (rolesToRemove.length > 0) {
        const { error } = await supabaseAdmin
          .from("user_roles")
          .update({ is_active: false })
          .eq("user_id", staffId)
          .in("role", rolesToRemove);

        if (error) throw error;
      }

      const primaryRole = newRoles.includes(staff.role as StaffRole)
        ? staff.role
        : newRoles[0];

      const { error } = await supabaseAdmin
        .from("profiles")
        .update({ role: primaryRole })
        .eq("id", staffId);

      if (error) throw error;

      await writeActivityLog(
        auth.actorId,
        "UPDATE_STAFF_ROLES",
        staffId,
        {
          previous_roles: effectiveCurrentRoles,
          new_roles: newRoles,
          primary_role: primaryRole,
        }
      );
    }

    // PROFILE DETAILS
    const hasName = body.full_name !== undefined;
    const hasEmail = body.email !== undefined;
    const hasClasses = body.class_ids !== undefined;

    if (
      !hasName &&
      !hasEmail &&
      !hasClasses &&
      body.roles === undefined
    ) {
      return NextResponse.json(
        { error: "Hakuna taarifa mpya za kuhifadhi." },
        { status: 400 }
      );
    }

    let updatedName: string | null = null;
    let updatedEmail: string | null = null;
    let updatedClassIds: string[] | null = null;

    if (hasName) {
      if (typeof body.full_name !== "string") {
        return NextResponse.json(
          { error: "Jina si sahihi." },
          { status: 400 }
        );
      }

      const fullName = body.full_name.trim();

      if (!fullName || fullName.length > 150) {
        return NextResponse.json(
          { error: "Jina linahitajika na lisizidi herufi 150." },
          { status: 400 }
        );
      }

      const { error } = await supabaseAdmin
        .from("profiles")
        .update({ full_name: fullName })
        .eq("id", staffId);

      if (error) throw error;

      updatedName = fullName;
    }

    if (hasEmail) {
      if (typeof body.email !== "string") {
        return NextResponse.json(
          { error: "Email si sahihi." },
          { status: 400 }
        );
      }

      const email = body.email.trim().toLowerCase();

      if (!validEmail(email) || email.length > 254) {
        return NextResponse.json(
          { error: "Email uliyoingiza si sahihi." },
          { status: 400 }
        );
      }

      const { error } = await supabaseAdmin.auth.admin.updateUserById(
        staffId,
        { email }
      );

      if (error) {
        return NextResponse.json(
          { error: `Email haikubadilika: ${error.message}` },
          { status: 400 }
        );
      }

      updatedEmail = email;
    }

    if (hasClasses) {
      const classIds = getClassIds(body.class_ids);

      if (classIds === null) {
        return NextResponse.json(
          { error: "Orodha ya madarasa si sahihi." },
          { status: 400 }
        );
      }

      if (!(await validateSecondaryClasses(classIds))) {
        return NextResponse.json(
          { error: "Kuna darasa lisilo sahihi au lisilo la Secondary." },
          { status: 400 }
        );
      }

      const resultingRoles =
        body.roles !== undefined
          ? getValidRoles(body.roles)
          : effectiveCurrentRoles;

      if (!resultingRoles) {
        return NextResponse.json(
          { error: "Roles zilizochaguliwa si sahihi." },
          { status: 400 }
        );
      }

      if (
        classIds.length > 0 &&
        !resultingRoles.includes("teacher")
      ) {
        return NextResponse.json(
          { error: "Madarasa yanahitaji role ya teacher." },
          { status: 400 }
        );
      }

      const { data: currentAssignments, error } =
        await supabaseAdmin
          .from("teacher_classes")
          .select("class_id")
          .eq("teacher_id", staffId);

      if (error) throw error;

      const currentIds = (currentAssignments ?? []).map(
        (item) => item.class_id
      );

      const toAdd = classIds.filter(
        (id) => !currentIds.includes(id)
      );

      const toRemove = currentIds.filter(
        (id) => !classIds.includes(id)
      );

      if (toAdd.length > 0) {
        const { error: addError } = await supabaseAdmin
          .from("teacher_classes")
          .insert(
            toAdd.map((classId) => ({
              teacher_id: staffId,
              class_id: classId,
            }))
          );

        if (addError) throw addError;
      }

      if (toRemove.length > 0) {
        const { error: removeError } = await supabaseAdmin
          .from("teacher_classes")
          .delete()
          .eq("teacher_id", staffId)
          .in("class_id", toRemove);

        if (removeError) throw removeError;
      }

      updatedClassIds = classIds;
    }

    await writeActivityLog(
      auth.actorId,
      "UPDATE_STAFF",
      staffId,
      {
        updated_name: updatedName,
        updated_email: updatedEmail,
        updated_class_ids: updatedClassIds,
        updated_roles: body.roles ?? null,
      }
    );

    return NextResponse.json({
      message: "Taarifa za mtumishi zimehifadhiwa.",
    });
  } catch (error) {
    console.error("PATCH staff error:", error);

    return NextResponse.json(
      { error: "Imeshindikana kuhifadhi mabadiliko ya mtumishi." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  return NextResponse.json(
    {
      error:
        "Kufuta akaunti kumezuiwa. Tumia Deactivate kuhifadhi historia na assignments.",
    },
    { status: 405 }
  );
}
