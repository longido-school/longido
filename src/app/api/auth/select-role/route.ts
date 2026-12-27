
import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

const ALLOWED_ROLES = [
  "admin",
  "teacher",
  "class_patron",
  "stream_teacher",
  "academic",
  "headmaster",
] as const;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const role = body?.role;

    if (
      typeof role !== "string" ||
      !ALLOWED_ROLES.includes(
        role as (typeof ALLOWED_ROLES)[number]
      )
    ) {
      return NextResponse.json(
        { error: "Role si sahihi." },
        { status: 400 }
      );
    }

    let response = NextResponse.json({ success: true });

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              request.cookies.set(name, value);
              response.cookies.set(name, value, options);
            });
          },
        },
      }
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Hujathibitishwa. Ingia tena." },
        { status: 401 }
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("is_active")
      .eq("id", user.id)
      .single();

    if (
      profileError ||
      !profile ||
      profile.is_active !== true
    ) {
      return NextResponse.json(
        { error: "Akaunti haijawezeshwa." },
        { status: 403 }
      );
    }

    const { data: userRole, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", role)
      .eq("is_active", true)
      .maybeSingle();

    if (roleError || !userRole) {
      return NextResponse.json(
        { error: "Huna ruhusa ya kutumia dashboard hii." },
        { status: 403 }
      );
    }

    response.cookies.set("longido-active-role", role, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return response;
  } catch (error) {
    console.error("SELECT ROLE API ERROR:", error);

    return NextResponse.json(
      { error: "Kuna hitilafu. Jaribu tena." },
      { status: 500 }
    );
  }
}
