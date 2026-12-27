
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type SchoolClass = {
  id: string;
  class_name: string;
  school_level: string;
};

type ClassGroup = {
  id: string;
  class_id: string;
  group_name: string;
  group_type: string;
  is_active: boolean;
};

type GroupTeacher = {
  id: string;
  group_id: string;
  teacher_id: string;
  is_active: boolean;
};

type FilterType = "all" | "active" | "archived";

export default function AdminStreamsPage() {
  const router = useRouter();

  const [userId, setUserId] = useState("");
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [groups, setGroups] = useState<ClassGroup[]>([]);
  const [assignments, setAssignments] = useState<GroupTeacher[]>([]);

  const [selectedClass, setSelectedClass] = useState("");
  const [groupName, setGroupName] = useState("");
  const [groupType, setGroupType] = useState("stream");
  const [editingId, setEditingId] = useState("");

  const [filter, setFilter] = useState<FilterType>("active");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        router.replace("/login");
        return;
      }

      const currentUserId = authData.user.id;
      setUserId(currentUserId);

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", currentUserId)
        .single();

      if (profileError || profile?.role !== "admin") {
        router.replace("/login");
        return;
      }

      const { data: classData, error: classError } = await supabase
        .from("classes")
        .select("id, class_name, school_level")
        .eq("school_level", "Secondary")
        .order("class_name");

      if (classError) throw classError;

      setClasses((classData || []) as SchoolClass[]);

      const { data: groupData, error: groupError } = await supabase
        .from("class_groups")
        .select("id, class_id, group_name, group_type, is_active")
        .order("group_name");

      if (groupError) throw groupError;

      setGroups((groupData || []) as ClassGroup[]);

      const groupIds = (groupData || []).map((group) => group.id);

      if (groupIds.length > 0) {
        const { data: assignmentData, error: assignmentError } =
          await supabase
            .from("group_teacher_assignments")
            .select("id, group_id, teacher_id, is_active")
            .in("group_id", groupIds);

        if (assignmentError) throw assignmentError;

        setAssignments((assignmentData || []) as GroupTeacher[]);
      } else {
        setAssignments([]);
      }
    } catch (err: unknown) {
      console.error("ADMIN STREAMS LOAD ERROR:", err);

      const dbError = err as {
        message?: string;
        details?: string;
        code?: string;
      };

      setError(
        dbError.message ||
          dbError.details ||
          "Imeshindikana kupakia taarifa za Streams na Combinations."
      );
    } finally {
      setLoading(false);
    }
  }

  async function recordActivity(
    action: string,
    targetId: string,
    details: Record<string, unknown>
  ) {
    const { error } = await supabase.from("activity_logs").insert({
      actor_id: userId,
      action,
      target_table: "class_groups",
      target_id: targetId,
      details,
    });

    if (error) {
      throw new Error(
        `Kitendo kimefanyika lakini kumbukumbu haijahifadhiwa: ${error.message}`
      );
    }
  }

  function resetForm() {
    setGroupName("");
    setGroupType("stream");
    setSelectedClass("");
    setEditingId("");
  }

  async function saveGroup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!selectedClass || !groupName.trim()) {
      setError("Chagua Form na ingiza jina la Stream/Combination.");
      return;
    }

    const normalizedGroupType = groupType.toLowerCase().trim();

    if (!["stream", "combination"].includes(normalizedGroupType)) {
      setError("Aina ya kundi si sahihi.");
      return;
    }

    setSaving(true);

    try {
      if (editingId) {
        const oldGroup = groups.find((item) => item.id === editingId);

        const { error: updateError } = await supabase
          .from("class_groups")
          .update({
            class_id: selectedClass,
            group_name: groupName.trim(),
            group_type: normalizedGroupType,
          })
          .eq("id", editingId);

        if (updateError) throw updateError;

        await recordActivity("ADMIN_UPDATE_CLASS_GROUP", editingId, {
          old_name: oldGroup?.group_name,
          new_name: groupName.trim(),
          old_class_id: oldGroup?.class_id,
          new_class_id: selectedClass,
          group_type: normalizedGroupType,
        });

        setSuccess("Stream/Combination imehaririwa kikamilifu.");
      } else {
        const { data: newGroup, error: insertError } = await supabase
          .from("class_groups")
          .insert({
            class_id: selectedClass,
            group_name: groupName.trim(),
            group_type: normalizedGroupType,
            is_active: true,
          })
          .select("id")
          .single();

        if (insertError) throw insertError;

        await recordActivity("ADMIN_CREATE_CLASS_GROUP", newGroup.id, {
          group_name: groupName.trim(),
          group_type: normalizedGroupType,
          class_id: selectedClass,
        });

        setSuccess("Stream/Combination imeundwa kikamilifu.");
      }

      resetForm();
      await loadData();
    } catch (err: unknown) {
      console.error("ADMIN SAVE GROUP ERROR:", err);

      const dbError = err as {
        message?: string;
        details?: string;
        code?: string;
      };

      setError(
        [
          dbError.message,
          dbError.details,
          dbError.code ? `Code: ${dbError.code}` : "",
        ]
          .filter(Boolean)
          .join(" | ") || "Imeshindikana kuhifadhi kundi."
      );
    } finally {
      setSaving(false);
    }
  }

  function editGroup(group: ClassGroup) {
    setEditingId(group.id);
    setSelectedClass(group.class_id);
    setGroupName(group.group_name);
    setGroupType(group.group_type);

    setError("");
    setSuccess("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggleArchive(group: ClassGroup) {
    const action = group.is_active ? "archive" : "restore";

    const confirmed = window.confirm(
      group.is_active
        ? `Una uhakika unataka ku-archive ${group.group_name}? Historia ya walimu haitafutwa.`
        : `Una uhakika unataka kurejesha ${group.group_name}?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const newStatus = !group.is_active;

      const { error: updateError } = await supabase
        .from("class_groups")
        .update({ is_active: newStatus })
        .eq("id", group.id);

      if (updateError) throw updateError;

      await recordActivity(
        newStatus
          ? "ADMIN_RESTORE_CLASS_GROUP"
          : "ADMIN_ARCHIVE_CLASS_GROUP",
        group.id,
        {
          group_name: group.group_name,
          group_type: group.group_type,
          class_id: group.class_id,
          previous_status: group.is_active,
          new_status: newStatus,
        }
      );

      setSuccess(
        newStatus
          ? "Kundi limerejeshwa kikamilifu."
          : "Kundi limewekwa Archive. Historia yake imehifadhiwa."
      );

      await loadData();
    } catch (err: unknown) {
      console.error("ADMIN ARCHIVE ERROR:", err);

      const dbError = err as { message?: string };

      setError(dbError.message || "Imeshindikana kubadilisha hali ya kundi.");
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const filteredGroups = groups.filter((group) => {
    if (filter === "active") return group.is_active;
    if (filter === "archived") return !group.is_active;
    return true;
  });

  const activeCount = groups.filter((group) => group.is_active).length;
  const archivedCount = groups.filter((group) => !group.is_active).length;

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-100">
        <p className="text-gray-600">
          Inapakia Streams & Combinations...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="bg-blue-950 text-white px-5 py-5 flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-xl font-bold">
            LONGIDO SECONDARY SCHOOL
          </h1>
          <p className="text-sm text-blue-200">
            Administrator — Streams & Combinations Management
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => router.push("/admin")}
            className="bg-blue-800 hover:bg-blue-700 px-4 py-2 rounded-lg text-sm"
          >
            Dashboard
          </button>

          <button
            onClick={handleLogout}
            className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg text-sm"
          >
            Logout
          </button>
        </div>
      </header>

      <section className="max-w-7xl mx-auto p-5">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-800">
            Streams & Combinations
          </h2>
          <p className="text-gray-600 mt-1">
            Simamia Streams na Combinations za Forms zote za Secondary.
          </p>
        </div>

        {error && (
          <div className="bg-red-100 text-red-800 p-4 rounded-lg mb-5">
            {error}
          </div>
        )}

        {success && (
          <div className="bg-green-100 text-green-800 p-4 rounded-lg mb-5">
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-xl shadow-sm p-5">
            <p className="text-sm text-gray-500">Jumla ya Makundi</p>
            <p className="text-3xl font-bold text-gray-800">
              {groups.length}
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-5">
            <p className="text-sm text-gray-500">Makundi Yanayotumika</p>
            <p className="text-3xl font-bold text-green-700">
              {activeCount}
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-5">
            <p className="text-sm text-gray-500">Makundi Yaliyo Archive</p>
            <p className="text-3xl font-bold text-orange-600">
              {archivedCount}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4">
            {editingId
              ? "Hariri Stream/Combination"
              : "Tengeneza Stream/Combination"}
          </h3>

          <form
            onSubmit={saveGroup}
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Form
              </label>

              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="w-full border rounded-lg p-3 text-gray-800"
                required
              >
                <option value="">Chagua Form</option>

                {classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.class_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Aina ya Kundi
              </label>

              <select
                value={groupType}
                onChange={(e) => setGroupType(e.target.value)}
                className="w-full border rounded-lg p-3 text-gray-800"
              >
                <option value="stream">Stream</option>
                <option value="combination">Combination</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Jina la Stream/Combination
              </label>

              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Mfano: A, B, PCM, PCB"
                className="w-full border rounded-lg p-3 text-gray-800"
                required
              />
            </div>

            <div className="md:col-span-3 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving || classes.length === 0}
                className="bg-blue-900 hover:bg-blue-800 disabled:opacity-50 text-white px-6 py-3 rounded-lg font-semibold"
              >
                {saving
                  ? "Inahifadhi..."
                  : editingId
                    ? "Hifadhi Mabadiliko"
                    : "Tengeneza Kundi"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-6 py-3 rounded-lg"
                >
                  Ghairi
                </button>
              )}
            </div>
          </form>

          {classes.length === 0 && (
            <p className="text-orange-700 text-sm mt-4">
              Hakuna Form za Secondary zilizopatikana.
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
          <h3 className="text-lg font-bold text-gray-800">
            Orodha ya Streams & Combinations ({filteredGroups.length})
          </h3>

          <button
            onClick={loadData}
            className="text-blue-900 font-semibold text-sm"
          >
            Refresh
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mb-5">
          <button
            onClick={() => setFilter("active")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
              filter === "active"
                ? "bg-blue-900 text-white"
                : "bg-white text-gray-700"
            }`}
          >
            Yanayotumika ({activeCount})
          </button>

          <button
            onClick={() => setFilter("archived")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
              filter === "archived"
                ? "bg-blue-900 text-white"
                : "bg-white text-gray-700"
            }`}
          >
            Archive ({archivedCount})
          </button>

          <button
            onClick={() => setFilter("all")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
              filter === "all"
                ? "bg-blue-900 text-white"
                : "bg-white text-gray-700"
            }`}
          >
            Yote ({groups.length})
          </button>
        </div>

        {filteredGroups.length === 0 ? (
          <div className="bg-white rounded-xl p-6 text-gray-500 shadow-sm">
            Hakuna makundi katika kipengele hiki.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredGroups.map((group) => {
              const schoolClass = classes.find(
                (item) => item.id === group.class_id
              );

              const groupAssignments = assignments.filter(
                (item) => item.group_id === group.id
              );

              const activeTeachers = groupAssignments.filter(
                (item) => item.is_active
              );

              return (
                <div
                  key={group.id}
                  className="bg-white rounded-xl shadow-sm border border-gray-200 p-5"
                >
                  <div className="flex justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold text-blue-800 bg-blue-50 px-2 py-1 rounded">
                        {group.group_type}
                      </span>

                      <h4 className="text-xl font-bold text-gray-800 mt-3">
                        {group.group_name}
                      </h4>

                      <p className="text-sm text-gray-500">
                        {schoolClass?.class_name || "Form"}
                      </p>

                      <p
                        className={`text-xs font-semibold mt-2 ${
                          group.is_active
                            ? "text-green-700"
                            : "text-orange-700"
                        }`}
                      >
                        {group.is_active ? "ACTIVE" : "ARCHIVED"}
                      </p>
                    </div>

                    <div className="flex flex-col gap-3 items-end">
                      <button
                        onClick={() => editGroup(group)}
                        className="text-blue-800 text-sm font-semibold"
                      >
                        Hariri
                      </button>

                      <button
                        onClick={() => toggleArchive(group)}
                        className={`text-sm font-semibold ${
                          group.is_active
                            ? "text-orange-700"
                            : "text-green-700"
                        }`}
                      >
                        {group.is_active ? "Archive" : "Rejesha"}
                      </button>
                    </div>
                  </div>

                  <div className="border-t my-4 pt-4">
                    <h5 className="font-semibold text-gray-800 mb-2">
                      Historia ya Walimu
                    </h5>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs text-gray-500">
                          Walimu hai
                        </p>
                        <p className="text-xl font-bold text-green-700">
                          {activeTeachers.length}
                        </p>
                      </div>

                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs text-gray-500">
                          Jumla ya historia
                        </p>
                        <p className="text-xl font-bold text-gray-800">
                          {groupAssignments.length}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-gray-500 mt-3">
                      Archive haiwezi kufuta historia ya walimu waliowahi
                      kupangiwa kundi hili.
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
