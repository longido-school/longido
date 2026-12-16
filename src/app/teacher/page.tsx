
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type TeacherClass = {
  id: string;
  class_id: string;
  classes: {
    id: string;
    class_name: string;
    school_level: string;
  } | null;
};

export default function TeacherDashboard() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [classes, setClasses] = useState<TeacherClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user) {
          router.replace("/login");
          return;
        }

        const userId = authData.user.id;

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("full_name, role")
          .eq("id", userId)
          .single();

        if (profileError || !profile) {
          setError("Imeshindikana kupata taarifa za mwalimu.");
          return;
        }

        if (profile.role !== "teacher") {
          router.replace(profile.role === "admin" ? "/admin" : "/login");
          return;
        }

        setFullName(profile.full_name || "Mwalimu");

        const { data: assignments, error: assignmentError } =
          await supabase
            .from("teacher_classes")
            .select(`
              id,
              class_id,
              classes (
                id,
                class_name,
                school_level
              )
            `)
            .eq("teacher_id", userId);

        if (assignmentError) {
          setError("Imeshindikana kupata madarasa uliyopangiwa.");
          return;
        }

        setClasses((assignments || []) as unknown as TeacherClass[]);
      } catch {
        setError("Hitilafu imetokea. Tafadhali jaribu tena.");
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, [router]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-100">
        <p className="text-gray-600">Inapakia taarifa...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="bg-blue-900 text-white px-6 py-5 flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-xl font-bold">LONGIDO SECONDARY SCHOOL</h1>
          <p className="text-sm text-blue-200">Teacher Dashboard</p>
        </div>

        <button
          onClick={handleLogout}
          className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg text-sm"
        >
          Logout
        </button>
      </header>

      <section className="max-w-6xl mx-auto p-6">
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <p className="text-gray-500 text-sm">Karibu mwalimu,</p>
          <h2 className="text-2xl font-bold text-gray-800 mt-1">
            {fullName}
          </h2>
          <p className="text-gray-500 mt-2">
            Haya ni madarasa uliyopangiwa kusimamia.
          </p>
        </div>

        {error && (
          <div className="bg-red-100 text-red-700 p-4 rounded-lg mb-6">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <div className="bg-white rounded-xl shadow-sm p-6">
            <p className="text-gray-500 text-sm">Madarasa Yangu</p>
            <p className="text-3xl font-bold text-blue-900 mt-2">
              {classes.length}
            </p>
          </div>
        </div>

        <h3 className="text-lg font-bold text-gray-800 mt-8 mb-4">
          Madarasa Yangu
        </h3>

        {classes.length === 0 ? (
          <div className="bg-white rounded-xl p-6 text-gray-500">
            Bado hujapangiwa darasa. Wasiliana na Administrator.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {classes.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-xl shadow-sm p-6 border-l-4 border-blue-800"
              >
                <p className="text-sm text-gray-500">
                  {item.classes?.school_level || "Secondary"}
                </p>

                <h4 className="text-xl font-bold text-gray-800 mt-2">
                  {item.classes?.class_name || "Darasa"}
                </h4>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
