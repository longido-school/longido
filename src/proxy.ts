
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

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
  const isAdminPage = path.startsWith("/admin");
  const isTeacherPage = path.startsWith("/teacher");

  function redirectWithCookies(destination: string) {
    const url = request.nextUrl.clone();
    url.pathname = destination;

    const response = NextResponse.redirect(url);

    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie);
    });

    return response;
  }

  if ((isAdminPage || isTeacherPage) && !user) {
    return redirectWithCookies("/login");
  }

  if (isAdminPage || isTeacherPage) {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user!.id)
      .single();

    if (error || !profile) {
      return redirectWithCookies("/login");
    }

    if (isAdminPage && profile.role !== "admin") {
      return redirectWithCookies("/teacher");
    }

    if (isTeacherPage && profile.role !== "teacher") {
      return redirectWithCookies("/admin");
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: ["/admin/:path*", "/teacher/:path*"],
};
