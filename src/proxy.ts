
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

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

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

          supabaseResponse = NextResponse.next({ request });

          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  const protectedAreas = [
    "/admin",
    "/teacher",
    "/class-patron",
    "/stream-teacher",
    "/academic",
    "/headmaster",
  ];

  const requestedArea = protectedAreas.find(
    (area) => path === area || path.startsWith(`${area}/`)
  );

  function redirectWithCookies(destination: string) {
    const url = request.nextUrl.clone();
    url.pathname = destination;

    const response = NextResponse.redirect(url);

    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie);
    });

    return response;
  }

  if (!requestedArea) {
    return supabaseResponse;
  }

  if (!user) {
    return redirectWithCookies("/login");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    return redirectWithCookies("/login");
  }

  const correctHome = roleHome[profile.role];

  if (!correctHome) {
    return redirectWithCookies("/login");
  }

  if (requestedArea !== correctHome) {
    return redirectWithCookies(correctHome);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/teacher/:path*",
    "/class-patron/:path*",
    "/stream-teacher/:path*",
    "/academic/:path*",
    "/headmaster/:path*",
  ],
};
