
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type UserRole =
  | "admin"
  | "teacher"
  | "class_patron"
  | "stream_teacher"
  | "academic"
  | "headmaster";

const roleDetails: Record<
  UserRole,
  { title: string; description: string; path: string }
> = {
  admin: {
    title: "Administrator",
    description: "Usimamizi mkuu wa mfumo wa shule.",
    path: "/admin",
  },
  teacher: {
    title: "Teacher",
    description: "Dashibodi ya mwalimu.",
    path: "/teacher",
  },
  class_patron: {
    title: "Class Patron",
    description: "Usimamizi wa darasa, streams na mahudhurio.",
    path: "/class-patron",
  },
  stream_teacher: {
    title: "Stream Teacher",
    description: "Usimamizi wa stream na mahudhurio.",
    path: "/stream-teacher",
  },
  academic: {
    title: "Academic Office",
    description: "Mapitio ya taarifa za kitaaluma na mahudhurio.",
    path: "/academic",
  },
  headmaster: {
    title: "Headmaster",
    description: "Usimamizi na ufuatiliaji wa shule.",
    path: "/headmaster",
  },
};

export default function SelectRolePage() {
  const router = useRouter();

  const [roles, setRoles] = useState<UserRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [selecting, setSelecting] = useState<UserRole | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadRoles() {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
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
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      const { data, error: rolesError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("is_active", true);

      if (rolesError) {
        console.error("USER ROLES ERROR:", rolesError);
        setError("Imeshindikana kupata dashboard zako.");
        setLoading(false);
        return;
      }

      const validRoles = (data || [])
        .map((item) => item.role)
        .filter((role): role is UserRole =>
          Object.prototype.hasOwnProperty.call(roleDetails, role)
        );

      if (validRoles.length === 0) {
        setError("Akaunti hii haina dashboard yenye ruhusa.");
        setLoading(false);
        return;
      }

      setRoles(validRoles);

      if (validRoles.length === 1) {
        await selectDashboard(validRoles[0]);
      } else {
        setLoading(false);
      }
    }

    loadRoles();
  }, [router]);

  async function selectDashboard(role: UserRole) {
    setSelecting(role);
    setError("");

    try {
      const response = await fetch("/api/auth/select-role", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ role }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || "Imeshindikana kuchagua dashboard.");
        setSelecting(null);
        return;
      }

      router.replace(roleDetails[role].path);
      router.refresh();
    } catch (err) {
      console.error("ROLE SELECTION ERROR:", err);
      setError("Hitilafu ya mtandao. Jaribu tena.");
      setSelecting(null);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-100">
        <p className="text-slate-600 font-medium">
          Inapakia dashboard zako...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center p-5">
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-lg p-6 md:p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-blue-900">
            LONGIDO
          </h1>

          <p className="text-sm text-slate-500 mt-2">
            SCHOOL MANAGEMENT & RESULTS PORTAL
          </p>

          <h2 className="text-xl font-bold text-slate-800 mt-7">
            Chagua Dashboard
          </h2>

          <p className="text-sm text-slate-500 mt-2">
            Akaunti yako ina ruhusa za dashboard zaidi ya moja.
            Chagua sehemu unayotaka kuendelea nayo.
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {roles.map((role) => {
            const details = roleDetails[role];
            const isSelecting = selecting === role;

            return (
              <button
                key={role}
                type="button"
                disabled={selecting !== null}
                onClick={() => selectDashboard(role)}
                className="text-left border border-slate-200 rounded-xl p-5 hover:border-blue-600 hover:bg-blue-50 transition disabled:opacity-60"
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-bold text-blue-900">
                    {details.title}
                  </h3>

                  <span className="text-blue-700 text-xl">
                    →
                  </span>
                </div>

                <p className="text-sm text-slate-600 mt-3">
                  {details.description}
                </p>

                {isSelecting && (
                  <p className="text-xs text-blue-700 font-semibold mt-4">
                    Inafungua dashboard...
                  </p>
                )}
              </button>
            );
          })}
        </div>

        <div className="text-center mt-8">
          <button
            type="button"
            onClick={async () => {
              await supabase.auth.signOut();
              router.replace("/login");
            }}
            className="text-sm text-red-600 hover:underline"
            disabled={selecting !== null}
          >
            Logout
          </button>
        </div>

        <p className="text-center text-xs text-slate-400 mt-8">
          © 2026 Longido School Management System
        </p>
      </div>
    </main>
  );
}
