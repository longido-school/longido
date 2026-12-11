
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type SchoolClass = {
  id: string;
  school_level: string;
  class_name: string;
  created_at: string;
};

export default function ClassesPage() {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [schoolLevel, setSchoolLevel] = useState("Primary");
  const [className, setClassName] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  async function loadClasses() {
    setFetching(true);

    const { data, error } = await supabase
      .from("classes")
      .select("*")
      .order("school_level")
      .order("class_name");

    if (error) {
      setMessage("Imeshindikana kupakia madarasa.");
    } else {
      setClasses(data || []);
    }

    setFetching(false);
  }

  useEffect(() => {
    loadClasses();
  }, []);

  async function addClass() {
    if (!className.trim()) {
      setMessage("Tafadhali ingiza jina la darasa.");
      return;
    }

    setLoading(true);
    setMessage("");

    const { error } = await supabase
      .from("classes")
      .insert({
        school_level: schoolLevel,
        class_name: className.trim(),
      });

    if (error) {
      if (error.code === "23505") {
        setMessage("Darasa hili tayari lipo.");
      } else {
      console.error("Add class error:", error);
      setMessage(error.message);
    }
    } else {
      setMessage("Darasa limeongezwa kikamilifu.");
      setClassName("");
      await loadClasses();
    }

    setLoading(false);
  }

  async function deleteClass(id: string) {
    const confirmed = window.confirm(
      "Una uhakika unataka kufuta darasa hili?"
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("classes")
      .delete()
      .eq("id", id);

    if (error) {
      setMessage("Imeshindikana kufuta darasa.");
    } else {
      setMessage("Darasa limefutwa.");
      await loadClasses();
    }
  }

  const levels = ["Nursery", "Primary", "Secondary"];

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-6xl mx-auto">

        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">
            Classes & Forms Management
          </h1>
          <p className="text-slate-500 mt-2">
            Manage Nursery, Primary and Secondary classes.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 mb-8">
          <h2 className="text-xl font-bold text-slate-900 mb-5">
            Add New Class
          </h2>

          <div className="grid md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold mb-2">
                School Level
              </label>

              <select
                value={schoolLevel}
                onChange={(e) => setSchoolLevel(e.target.value)}
                className="w-full border border-slate-300 rounded-xl p-3"
              >
                {levels.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">
                Class Name
              </label>

              <input
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="e.g. Standard One or Form One"
                className="w-full border border-slate-300 rounded-xl p-3"
              />
            </div>
          </div>

          <button
            onClick={addClass}
            disabled={loading}
            className="mt-5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-bold px-6 py-3 rounded-xl"
          >
            {loading ? "Saving..." : "Add Class"}
          </button>

          {message && (
            <p className="mt-4 text-sm font-semibold text-slate-700">
              {message}
            </p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <h2 className="text-xl font-bold text-slate-900 mb-5">
            Registered Classes
          </h2>

          {fetching ? (
            <p className="text-slate-500">Loading classes...</p>
          ) : classes.length === 0 ? (
            <p className="text-slate-500">
              No classes have been registered yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3">School Level</th>
                    <th className="p-3">Class Name</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {classes.map((item) => (
                    <tr key={item.id} className="border-t">
                      <td className="p-3">{item.school_level}</td>
                      <td className="p-3 font-semibold">
                        {item.class_name}
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => deleteClass(item.id)}
                          className="text-red-600 hover:text-red-800 font-semibold"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </main>
  );
}
