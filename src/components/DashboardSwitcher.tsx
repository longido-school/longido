
"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

type StaffRole =
  | "admin"
  | "teacher"
  | "class_patron"
  | "stream_teacher"
  | "academic"
  | "headmaster";

const ROLE_INFO: Record<
  StaffRole,
  { label: string; path: string }
> = {
  admin: { label: "Admin", path: "/admin" },
  teacher: { label: "Teacher", path: "/teacher" },
  class_patron: { label: "Class Patron", path: "/class-patron" },
  stream_teacher: { label: "Stream Teacher", path: "/stream-teacher" },
  academic: { label: "Academic Office", path: "/academic" },
  headmaster: { label: "Headmaster", path: "/headmaster" },
};

export default function DashboardSwitcher() {
  const [roles, setRoles] = useState<StaffRole[]>([]);
  const [loadingRole, setLoadingRole] = useState<StaffRole | null>(null);

  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let mounted = true;

    async function loadRoles() {
      try {
        const response = await fetch("/api/auth/my-roles", {
          cache: "no-store",
        });

        const result = await response.json();

        if (mounted && response.ok && Array.isArray(result.roles)) {
          setRoles(result.roles);
        }
      } catch (error) {
        console.error("DASHBOARD ROLES ERROR:", error);
      }
    }

    loadRoles();

    return () => {
      mounted = false;
    };
  }, []);

  async function switchRole(role: StaffRole) {
    if (loadingRole || !ROLE_INFO[role]) return;

    setLoadingRole(role);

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
        alert(result.error || "Imeshindikana kubadilisha dashboard.");
        return;
      }

      router.push(ROLE_INFO[role].path);
      router.refresh();
    } catch (error) {
      console.error("ROLE SWITCH ERROR:", error);
      alert("Imeshindikana kubadilisha dashboard.");
    } finally {
      setLoadingRole(null);
    }
  }

  if (roles.length <= 1) return null;

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-3">
        <span className="mr-2 text-sm font-semibold text-slate-600">
          Switch Dashboard:
        </span>

        {roles.map((role) => {
          const info = ROLE_INFO[role];
          if (!info) return null;

          const active = pathname === info.path ||
            pathname.startsWith(`${info.path}/`);

          return (
            <button
              key={role}
              type="button"
              disabled={loadingRole !== null}
              onClick={() => switchRole(role)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                active
                  ? "border-blue-700 bg-blue-700 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {loadingRole === role ? "Inafungua..." : info.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
