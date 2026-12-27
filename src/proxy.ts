
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const roleHome: Record<string, string> = {
  admin: "/admin",
  teacher: "/teacher",
  class_patron: "/class-patron",
  stream_teacher: "/stream-teacher",
  academic: "/academic",
  headmaster: "/headmaster",
};

const VALID_ROLES = Object.keys(roleHome);

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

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
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  function redirectWithCookies(path: string) {
    const response = NextResponse.redirect(
      new URL(path, request.url)
    );

    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie);
    });

    return response;
  }

  const pathname = request.nextUrl.pathname;

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return redirectWithCookies("/login");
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
    return redirectWithCookies("/login");
  }

  // Ruhusu mtumiaji kufungua ukurasa wa kuchagua dashboard.
  // Hapa bado hahitaji kuwa na active role cookie.
  if (pathname === "/select-role" || pathname.startsWith("/select-role/")) {
    return supabaseResponse;
  }

  // Soma role iliyochaguliwa kutoka HTTP-only cookie.
  const activeRole = request.cookies.get(
    "longido-active-role"
  )?.value;

  if (!activeRole || !VALID_ROLES.includes(activeRole)) {
    return redirectWithCookies("/select-role");
  }

  // Hakikisha role iliyochaguliwa bado ipo na ni active kwenye database.
  const { data: userRole, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", activeRole)
    .eq("is_active", true)
    .maybeSingle();

  if (roleError || !userRole) {
    const response = redirectWithCookies("/select-role");

    response.cookies.set("longido-active-role", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });

    return response;
  }

  const correctHome = roleHome[activeRole];

  // Admin Dashboard
  if (pathname.startsWith("/admin")) {
    if (activeRole !== "admin") {
      return redirectWithCookies(correctHome);
    }
  }

  // Teacher Dashboard
  if (pathname.startsWith("/teacher")) {
    if (activeRole !== "teacher") {
      return redirectWithCookies(correctHome);
    }
  }

  // Class Patron Dashboard
  if (pathname.startsWith("/class-patron")) {
    if (activeRole !== "class_patron") {
      return redirectWithCookies(correctHome);
    }
  }

  // Stream Teacher Dashboard
  // Teacher au stream_teacher anaweza kufungua hapa
  // ikiwa ana active stream assignment.
  if (pathname.startsWith("/stream-teacher")) {
    if (
      activeRole !== "teacher" &&
      activeRole !== "stream_teacher"
    ) {
      return redirectWithCookies(correctHome);
    }

    const {
      data: hasAssignment,
      error: assignmentError,
    } = await supabase.rpc(
      "current_user_has_active_stream_assignment"
    );

    if (assignmentError || hasAssignment !== true) {
      console.error(
        "STREAM TEACHER ACCESS ERROR:",
        assignmentError
      );

      return redirectWithCookies("/login?error=access");
    }
  }

  // Academic Office Dashboard
  if (pathname.startsWith("/academic")) {
    if (activeRole !== "academic") {
      return redirectWithCookies(correctHome);
    }
  }

  // Headmaster Dashboard
  if (pathname.startsWith("/headmaster")) {
    if (activeRole !== "headmaster") {
      return redirectWithCookies(correctHome);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/select-role/:path*",
    "/admin/:path*",
    "/teacher/:path*",
    "/class-patron/:path*",
    "/stream-teacher/:path*",
    "/academic/:path*",
    "/headmaster/:path*",
  ],
};
