
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type PatronAssignment = {
  id: string;
  class_id: string;
  classes: {
    id: string;
    class_name: string;
    school_level: string;
  } | null;
};

export default function ClassPatronDashboard() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [assignments, setAssignments] = useState<PatronAssignment[]>([]);
  const [studentCount, setStudentCount] = useState(0);
  const [groupCount, setGroupCount] = useState(0);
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
          setError("Imeshindikana kupata taarifa za akaunti.");
          return;
        }

        if (profile.role !== "class_patron") {
          const destinations: Record<string, string> = {
            admin: "/admin",
            teacher: "/teacher",
            stream_teacher: "/stream-teacher",
            academic: "/academic",
            headmaster: "/headmaster",
          };

          router.replace(destinations[profile.role] || "/login");
          return;
        }

        setFullName(profile.full_name || "Class Patron");

        
        const { data: patronAssignments, error: assignmentError } =
          await supabase
            .from("class_patron_assignments")
            .select("id, class_id")
            .eq("teacher_id", userId)
            .eq("is_active", true);

      if (assignmentError) {
  console.error("ASSIGNMENT ERROR MESSAGE:", assignmentError.message);
  console.error("ASSIGNMENT ERROR CODE:", assignmentError.code);
  console.error("ASSIGNMENT ERROR DETAILS:", assignmentError.details);
  console.error("ASSIGNMENT ERROR HINT:", assignmentError.hint);

  setError(
    `Error: ${assignmentError.message || "Unknown error"} | Code: ${assignmentError.code || "N/A"}`
  );
  return;
}

        const classIds = (patronAssignments || [])
          .map((item) => item.class_id)
          .filter((id): id is string => Boolean(id));

        if (classIds.length === 0) {
          setAssignments([]);
          return;
        }

        const { data: classes, error: classesError } = await supabase
          .from("classes")
          .select("id, class_name, school_level")
          .in("id", classIds);

        if (classesError) {
          console.error("CLASSES ERROR:", classesError);
          setError(
            `Imeshindikana kupata taarifa za Form: ${classesError.message}`
          );
          return;
        }

        const loadedAssignments: PatronAssignment[] =
          (patronAssignments || []).map((assignment) => ({
            id: assignment.id,
            class_id: assignment.class_id,
            classes:
              classes?.find((item) => item.id === assignment.class_id) || null,
          }));

        setAssignments(loadedAssignments);

        const classNames = loadedAssignments
          .map((item) => item.classes?.class_name)
          .filter((name): name is string => Boolean(name));

        if (classNames.length > 0) {
          const { count: students, error: studentsError } = await supabase
            .from("students")
            .select("id", { count: "exact", head: true })
            .in("class_name", classNames);

          if (studentsError) {
            console.error("STUDENTS ERROR:", studentsError);
            setError(
              "Form imepatikana, lakini idadi ya wanafunzi haijapatikana."
            );
          } else {
            setStudentCount(students || 0);
          }
        }

        const { count: groups, error: groupsError } = await supabase
          .from("class_groups")
          .select("id", { count: "exact", head: true })
          .in("class_id", classIds);

        if (groupsError) {
  console.error("GROUP ERROR MESSAGE:", groupsError.message);
  console.error("GROUP ERROR CODE:", groupsError.code);
  console.error("GROUP ERROR DETAILS:", groupsError.details);
  console.error("GROUP ERROR HINT:", groupsError.hint);
} else {
  setGroupCount(groups || 0);
}
 {
          const { count: students, error: studentsError } =
            await supabase
              .from("students")
              .select("id", { count: "exact", head: true })
              .in(
                "class_name",
                loadedAssignments
                  .map((item) => item.classes?.class_name)
                  .filter((name): name is string => Boolean(name))
              );

          if (studentsError) {
            setError("Form imepatikana, lakini idadi ya wanafunzi haijapatikana.");
          } else {
            setStudentCount(students || 0);
          }

          const { count: groups, error: groupsError } = await supabase
            .from("class_groups")
            .select("id", { count: "exact", head: true })
            .in("class_id", classIds);

          if (!groupsError) {
            setGroupCount(groups || 0);
          }
        }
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

  const modules = [
    {
      icon: "👨‍🎓",
      title: "My Students",
      description: "Ona na simamia wanafunzi wa Form yako.",
      href: "#",
    },
    {
      icon: "🏫",
      title: "Streams & Combinations",
      description: "Simamia streams, combinations na walimu wake.",
      href: "#",
    },
    {
      icon: "📋",
      title: "Attendance Overview",
      description: "Pokea na kagua mahudhurio ya streams zote.",
      href: "#",
    },
    {
      icon: "📊",
      title: "Examination Results",
      description: "Fuatilia matokeo ya masomo yote.",
      href: "#",
    },
    {
      icon: "📈",
      title: "Student Performance",
      description: "Fuatilia maendeleo ya wanafunzi.",
      href: "#",
    },
    {
      icon: "📝",
      title: "Reports & Communication",
      description: "Wasilisha taarifa kwa Academic Office.",
      href: "#",
    },
    {
      icon: "📢",
      title: "Announcements",
      description: "Pata matangazo muhimu ya shule.",
      href: "#",
    },
  ];

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="bg-blue-950 text-white px-6 py-5 flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-xl font-bold">
            LONGIDO SECONDARY SCHOOL
          </h1>
          <p className="text-sm text-blue-200">
            Class Patron Dashboard
          </p>
        </div>

        <button
          onClick={handleLogout}
          className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg text-sm"
        >
          Logout
        </button>
      </header>

      <section className="max-w-7xl mx-auto p-6">
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <p className="text-gray-500 text-sm">Karibu Class Patron,</p>
          <h2 className="text-2xl font-bold text-gray-800 mt-1">
            {fullName}
          </h2>
          <p className="text-gray-500 mt-2">
            Hapa unaweza kusimamia Form uliopangiwa na kufuatilia
            maendeleo ya wanafunzi wake.
          </p>
        </div>

        {error && (
          <div className="bg-red-100 text-red-700 p-4 rounded-lg mb-6">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <div className="bg-white rounded-xl shadow-sm p-6">
            <p className="text-gray-500 text-sm">Forms Zangu</p>
            <p className="text-3xl font-bold text-blue-900 mt-2">
              {assignments.length}
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <p className="text-gray-500 text-sm">Jumla ya Wanafunzi</p>
            <p className="text-3xl font-bold text-blue-900 mt-2">
              {studentCount}
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <p className="text-gray-500 text-sm">
              Streams / Combinations
            </p>
            <p className="text-3xl font-bold text-blue-900 mt-2">
              {groupCount}
            </p>
          </div>
        </div>

        <h3 className="text-lg font-bold text-gray-800 mt-8 mb-4">
          Form Zangu
        </h3>

        {assignments.length === 0 ? (
          <div className="bg-white rounded-xl p-6 text-gray-500">
            Hujapangiwa Form yoyote. Wasiliana na Administrator.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {assignments.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-xl shadow-sm p-6 border-l-4 border-blue-800"
              >
                <p className="text-sm text-gray-500">
                  {item.classes?.school_level || "Secondary"}
                </p>
                <h4 className="text-xl font-bold text-gray-800 mt-2">
                  {item.classes?.class_name || "Form"}
                </h4>
                <p className="text-sm text-gray-500 mt-2">
                  Class Patron Assignment Active
                </p>
              </div>
            ))}
          </div>
        )}

        <h3 className="text-lg font-bold text-gray-800 mt-8 mb-4">
          Usimamizi wa Form
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {modules.map((module) => (
            <div
              key={module.title}
              className="bg-white rounded-xl shadow-sm p-6 border border-gray-100"
            >
              <div className="text-3xl mb-3">{module.icon}</div>
              <h4 className="font-bold text-gray-800">
                {module.title}
              </h4>
              <p className="text-sm text-gray-500 mt-2">
                {module.description}
              </p>
              <span className="inline-block mt-4 text-sm text-blue-800 font-semibold">
                Inakuja
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
