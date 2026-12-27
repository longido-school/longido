
import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse, connection } from "next/server";

const ALLOWED_ROLES = [
  "admin",
  "teacher",
  "class_patron",
  "stream_teacher",
  "academic",
  "headmaster",
] as const;

export async function GET(request: NextRequest) {
  // Must remain outside try/catch so Next.js can handle prerender bailout.
  await connection();

  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => {
              request.cookies.set(name, value);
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
        { error: "Hujathibitishwa kuingia." },
        { status: 401 }
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile || !profile.is_active) {
      return NextResponse.json(
        { error: "Akaunti haipo au imezimwa." },
        { status: 403 }
      );
    }

    const { data: roleRows, error: rolesError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("is_active", true);

    if (rolesError) {
      console.error("MY ROLES ERROR:", rolesError);

      return NextResponse.json(
        { error: "Imeshindikana kupata roles zako." },
        { status: 500 }
      );
    }

    const roles = [
      ...new Set(
        (roleRows || [])
          .map((row) => row.role)
          .filter((role): role is (typeof ALLOWED_ROLES)[number] =>
            ALLOWED_ROLES.includes(
              role as (typeof ALLOWED_ROLES)[number]
            )
          )
      ),
    ];

    if (roles.length === 0) {
      return NextResponse.json(
        { error: "Huna role yoyote active." },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { roles },
      {
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("MY ROLES API ERROR:", error);

    return NextResponse.json(
      { error: "Hitilafu ya mfumo imetokea." },
      { status: 500 }
    );
  }
}
