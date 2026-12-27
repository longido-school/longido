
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

type Teacher = {
  id: string;
  full_name: string;
  role: string;
};

type GroupTeacher = {
  id: string;
  group_id: string;
  teacher_id: string;
  is_active: boolean;
};

type Student = {
  id: string;
  full_name: string;
  exam_number: string;
  class_name: string;
  group_id: string | null;
};

export default function StreamsPage() {
  const router = useRouter();

  const [userId, setUserId] = useState("");
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [groups, setGroups] = useState<ClassGroup[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [assignments, setAssignments] = useState<GroupTeacher[]>([]);
  const [students, setStudents] = useState<Student[]>([]);

  const [selectedClass, setSelectedClass] = useState("");
  const [groupName, setGroupName] = useState("");
  const [groupType, setGroupType] = useState("Stream");
  const [editingId, setEditingId] = useState("");

  const [selectedTeachers, setSelectedTeachers] = useState<
    Record<string, string>
  >({});

  const [selectedStudentGroups, setSelectedStudentGroups] = useState<
    Record<string, string>
  >({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [allocatingStudent, setAllocatingStudent] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        .select("role, is_active")
        .eq("id", currentUserId)
        .single();

      if (
        profileError ||
        profile?.role !== "class_patron" ||
        profile?.is_active !== true
      ) {
        router.replace("/login");
        return;
      }

      // Forms alizopangiwa Class Patron
      const { data: patronRows, error: patronError } = await supabase
        .from("class_patron_assignments")
        .select("class_id")
        .eq("teacher_id", currentUserId)
        .eq("is_active", true);

      if (patronError) throw patronError;

      const classIds = [
        ...new Set((patronRows || []).map((row) => row.class_id)),
      ];

      if (classIds.length === 0) {
        setClasses([]);
        setGroups([]);
        setAssignments([]);
        setTeachers([]);
        setStudents([]);
        return;
      }

      const { data: classData, error: classError } = await supabase
        .from("classes")
        .select("id, class_name, school_level")
        .in("id", classIds)
        .order("class_name");

      if (classError) throw classError;

      const availableClasses = (classData || []) as SchoolClass[];
      setClasses(availableClasses);

      if (
        !selectedClass ||
        !availableClasses.some((item) => item.id === selectedClass)
      ) {
        setSelectedClass(availableClasses[0]?.id || "");
      }

      // Streams na Combinations
      const { data: groupData, error: groupError } = await supabase
        .from("class_groups")
        .select("id, class_id, group_name, group_type, is_active")
        .in("class_id", classIds)
        .eq("is_active", true)
        .order("group_name");

      if (groupError) throw groupError;

      setGroups((groupData || []) as ClassGroup[]);

      // Wanafunzi wanaoonekana kupitia RLS ya Class Patron
      const { data: studentData, error: studentError } = await supabase
        .from("students")
        .select("id, full_name, exam_number, class_name, group_id")
        .order("full_name");

      if (studentError) throw studentError;

      setStudents((studentData || []) as Student[]);

      // Walimu wanaopatikana
      const { data: teacherData, error: teacherError } =
        await supabase.rpc("get_available_stream_teachers");

      if (teacherError) throw teacherError;

      setTeachers((teacherData || []) as Teacher[]);

      // Walimu waliopangiwa Streams/Combinations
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
      console.error("LOAD STREAMS ERROR:", err);

      const dbError = err as {
        message?: string;
        details?: string;
        hint?: string;
      };

      setError(
        dbError.message ||
          dbError.details ||
          dbError.hint ||
          "Imeshindikana kupakia taarifa."
      );
    } finally {
      setLoading(false);
    }
  }

  async function recordActivity(
    action: string,
    targetTable: string,
    targetId: string,
    details: Record<string, unknown>
  ) {
    const { error } = await supabase.from("activity_logs").insert({
      actor_id: userId,
      action,
      target_table: targetTable,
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
    setGroupType("Stream");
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
            group_name: groupName.trim(),
            group_type: normalizedGroupType,
          })
          .eq("id", editingId)
          .eq("class_id", selectedClass);

        if (updateError) throw updateError;

        await recordActivity(
          "UPDATE_CLASS_GROUP",
          "class_groups",
          editingId,
          {
            old_name: oldGroup?.group_name,
            new_name: groupName.trim(),
            group_type: normalizedGroupType,
            class_id: selectedClass,
          }
        );

        setSuccess("Taarifa za Stream/Combination zimebadilishwa.");
      } else {
        const { data: newGroup, error: insertError } = await supabase
          .from("class_groups")
          .insert({
            class_id: selectedClass,
            group_name: groupName.trim(),
            group_type: normalizedGroupType,
          })
          .select("id")
          .single();

        if (insertError) throw insertError;

        await recordActivity(
          "CREATE_CLASS_GROUP",
          "class_groups",
          newGroup.id,
          {
            group_name: groupName.trim(),
            group_type: normalizedGroupType,
            class_id: selectedClass,
          }
        );

        setSuccess("Stream/Combination imeundwa kikamilifu.");
      }

      resetForm();
      await loadData();
    } catch (err: unknown) {
      console.error("SAVE GROUP ERROR:", err);

      const dbError = err as {
        message?: string;
        details?: string;
        hint?: string;
        code?: string;
      };

      setError(
        [
          dbError.message,
          dbError.details,
          dbError.hint,
          dbError.code ? `Code: ${dbError.code}` : "",
        ]
          .filter(Boolean)
          .join(" | ") || "Imeshindikana kuhifadhi."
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

  async function deleteGroup(group: ClassGroup) {
    const studentsInGroup = students.filter(
      (student) => student.group_id === group.id
    );

    if (studentsInGroup.length > 0) {
      setError(
        `Kundi hili lina wanafunzi ${studentsInGroup.length}. Hamisha wanafunzi hao kwenye kundi jingine kabla ya kulifuta.`
      );
      return;
    }

    const confirmed = window.confirm(
      `Una uhakika unataka kufuta ${group.group_name}? Kitendo hiki hakiwezi kurejeshwa.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const groupAssignments = assignments.filter(
        (item) => item.group_id === group.id
      );

      if (groupAssignments.length > 0) {
        setError(
          "Kundi hili lina historia ya walimu waliopangiwa. Hatuwezi kulifuta. Tumia Archive kupitia Admin."
        );
        return;
      }

      const { error: deleteError } = await supabase
        .from("class_groups")
        .delete()
        .eq("id", group.id)
        .eq("class_id", group.class_id);

      if (deleteError) throw deleteError;

      await recordActivity(
        "DELETE_CLASS_GROUP",
        "class_groups",
        group.id,
        {
          group_name: group.group_name,
          group_type: group.group_type,
          class_id: group.class_id,
          deleted_at: new Date().toISOString(),
        }
      );

      setSuccess("Stream/Combination imefutwa.");
      await loadData();
    } catch (err: unknown) {
      console.error("DELETE GROUP ERROR:", err);

      const dbError = err as {
        message?: string;
        code?: string;
      };

      setError(dbError.message || "Imeshindikana kufuta.");
    }
  }

  async function assignTeacher(group: ClassGroup) {
    const teacherId = selectedTeachers[group.id];

    if (!teacherId) {
      setError("Chagua mwalimu kwanza.");
      return;
    }

    const alreadyAssigned = assignments.some(
      (item) =>
        item.group_id === group.id &&
        item.teacher_id === teacherId &&
        item.is_active
    );

    if (alreadyAssigned) {
      setError("Mwalimu huyu tayari amepangiwa kundi hili.");
      return;
    }

    setError("");
    setSuccess("");

    try {
      const { data: newAssignment, error: insertError } = await supabase
        .from("group_teacher_assignments")
        .insert({
          group_id: group.id,
          teacher_id: teacherId,
          is_active: true,
        })
        .select("id")
        .single();

      if (insertError) throw insertError;

      const teacher = teachers.find((item) => item.id === teacherId);

      await recordActivity(
        "ASSIGN_STREAM_TEACHER",
        "group_teacher_assignments",
        newAssignment.id,
        {
          group_id: group.id,
          group_name: group.group_name,
          teacher_id: teacherId,
          teacher_name: teacher?.full_name,
        }
      );

      setSuccess("Mwalimu amepangiwa kikamilifu.");

      setSelectedTeachers((previous) => ({
        ...previous,
        [group.id]: "",
      }));

      await loadData();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Imeshindikana kumpangia mwalimu."
      );
    }
  }

  async function removeTeacher(
    assignment: GroupTeacher,
    group: ClassGroup
  ) {
    const teacher = teachers.find(
      (item) => item.id === assignment.teacher_id
    );

    if (
      !window.confirm(
        `Una uhakika unataka kumwondoa ${
          teacher?.full_name || "mwalimu"
        } kwenye ${group.group_name}? Akaunti yake haitafutwa.`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const { error: updateError } = await supabase
        .from("group_teacher_assignments")
        .update({ is_active: false })
        .eq("id", assignment.id)
        .eq("group_id", group.id);

      if (updateError) throw updateError;

      await recordActivity(
        "REMOVE_STREAM_TEACHER",
        "group_teacher_assignments",
        assignment.id,
        {
          group_id: group.id,
          group_name: group.group_name,
          teacher_id: assignment.teacher_id,
          teacher_name: teacher?.full_name,
          reason: "Teacher removed from stream; account retained",
        }
      );

      setSuccess(
        "Mwalimu ameondolewa kwenye kundi hili. Akaunti yake bado ipo."
      );

      await loadData();
    } catch (err: unknown) {
      console.error("REMOVE TEACHER ERROR:", err);

      const dbError = err as {
        message?: string;
        code?: string;
      };

      setError(
        dbError.message || "Imeshindikana kumwondoa mwalimu."
      );
    }
  }

  // Kupanga au kuhamisha mwanafunzi
  async function allocateStudent(student: Student) {
    const newGroupId = selectedStudentGroups[student.id];

    if (!newGroupId) {
      setError("Chagua Stream/Combination kwanza.");
      return;
    }

    if (student.group_id === newGroupId) {
      setError("Mwanafunzi tayari yupo kwenye kundi hili.");
      return;
    }

    const targetGroup = groups.find(
      (group) =>
        group.id === newGroupId &&
        group.class_id === selectedClass &&
        group.is_active
    );

    if (!targetGroup) {
      setError("Kundi ulilochagua si sahihi.");
      return;
    }

    const confirmed = window.confirm(
      student.group_id
        ? `Una uhakika unataka kumhamisha ${student.full_name} kwenda ${targetGroup.group_name}?`
        : `Una uhakika unataka kumpangia ${student.full_name} kwenye ${targetGroup.group_name}?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setAllocatingStudent(student.id);

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "assign_student_to_group",
        {
          p_student_id: student.id,
          p_group_id: newGroupId,
        }
      );

      if (rpcError) throw rpcError;

      if (data?.success !== true) {
        throw new Error(
          data?.message || "Imeshindikana kupanga mwanafunzi."
        );
      }

      setSuccess(
        `${student.full_name} amepangiwa ${targetGroup.group_name} kikamilifu.`
      );

      setSelectedStudentGroups((previous) => ({
        ...previous,
        [student.id]: "",
      }));

      await loadData();
    } catch (err: unknown) {
      console.error("STUDENT ALLOCATION ERROR:", err);

      const dbError = err as {
        message?: string;
        details?: string;
        hint?: string;
      };

      setError(
        dbError.message ||
          dbError.details ||
          dbError.hint ||
          "Imeshindikana kupanga mwanafunzi."
      );
    } finally {
      setAllocatingStudent("");
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const currentClass = classes.find(
    (item) => item.id === selectedClass
  );

  const currentClassStudents = students.filter(
    (student) =>
      currentClass &&
      student.class_name.trim().toLowerCase() ===
        currentClass.class_name.trim().toLowerCase()
  );

  const currentClassGroups = groups.filter(
    (group) => group.class_id === selectedClass
  );

  const allocatedStudents = currentClassStudents.filter(
    (student) => student.group_id !== null
  );

  const unallocatedStudents = currentClassStudents.filter(
    (student) => student.group_id === null
  );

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
            Class Patron — Streams & Combinations
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => router.push("/class-patron")}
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
            Tengeneza makundi, wapangie walimu na gawa wanafunzi
            katika Form ulizopangiwa.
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

        {classes.length === 0 ? (
          <div className="bg-white rounded-xl p-6 shadow-sm">
            Hujapangiwa Form yoyote. Wasiliana na Administrator.
          </div>
        ) : (
          <>
            {/* STREAMS AND COMBINATIONS FORM */}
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
                    <option value="Stream">Stream</option>
                    <option value="Combination">Combination</option>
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
                    disabled={saving}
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
            </div>

            {/* EXISTING GROUPS */}
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-800">
                Makundi Yaliyopo ({currentClassGroups.length})
              </h3>

              <button
                onClick={loadData}
                className="text-blue-900 font-semibold text-sm"
              >
                Refresh
              </button>
            </div>

            {currentClassGroups.length === 0 ? (
              <div className="bg-white rounded-xl p-6 text-gray-500">
                Bado hakuna Stream au Combination iliyoundwa kwenye Form hii.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-10">
                {currentClassGroups.map((group) => {
                  const groupAssignments = assignments.filter(
                    (item) =>
                      item.group_id === group.id && item.is_active
                  );

                  const groupStudents = students.filter(
                    (student) => student.group_id === group.id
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
                            {currentClass?.class_name || "Form"}
                          </p>

                          <p className="text-sm font-semibold text-green-700 mt-2">
                            Wanafunzi: {groupStudents.length}
                          </p>
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => editGroup(group)}
                            className="text-blue-800 text-sm font-semibold"
                          >
                            Hariri
                          </button>

                          <button
                            onClick={() => deleteGroup(group)}
                            className="text-red-600 text-sm font-semibold"
                          >
                            Futa
                          </button>
                        </div>
                      </div>

                      <div className="border-t my-4 pt-4">
                        <h5 className="font-semibold text-gray-800 mb-3">
                          Walimu wa Kundi ({groupAssignments.length})
                        </h5>

                        {groupAssignments.length === 0 ? (
                          <p className="text-sm text-gray-500 mb-3">
                            Hakuna mwalimu aliyepangiwa kundi hili.
                          </p>
                        ) : (
                          <div className="space-y-2 mb-4">
                            {groupAssignments.map((assignment) => {
                              const teacher = teachers.find(
                                (item) =>
                                  item.id === assignment.teacher_id
                              );

                              return (
                                <div
                                  key={assignment.id}
                                  className="flex justify-between items-center bg-gray-50 rounded-lg p-3"
                                >
                                  <span className="text-sm text-gray-800">
                                    {teacher?.full_name || "Mwalimu"}
                                  </span>

                                  <button
                                    onClick={() =>
                                      removeTeacher(assignment, group)
                                    }
                                    className="text-red-600 text-xs font-semibold"
                                  >
                                    Ondoa
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="flex flex-col sm:flex-row gap-2">
                          <select
                            value={selectedTeachers[group.id] || ""}
                            onChange={(e) =>
                              setSelectedTeachers((previous) => ({
                                ...previous,
                                [group.id]: e.target.value,
                              }))
                            }
                            className="flex-1 border rounded-lg p-3 text-sm text-gray-800"
                          >
                            <option value="">Chagua mwalimu</option>

                            {teachers.map((teacher) => (
                              <option
                                key={teacher.id}
                                value={teacher.id}
                              >
                                {teacher.full_name}
                              </option>
                            ))}
                          </select>

                          <button
                            onClick={() => assignTeacher(group)}
                            disabled={teachers.length === 0}
                            className="bg-blue-900 hover:bg-blue-800 disabled:opacity-50 text-white px-4 py-3 rounded-lg text-sm"
                          >
                            Mpangie Mwalimu
                          </button>
                        </div>

                        {teachers.length === 0 && (
                          <p className="text-xs text-orange-700 mt-2">
                            Hakuna akaunti yenye role ya teacher inayopatikana.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* STUDENT ALLOCATION */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 md:p-6">
              <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-3 mb-5">
                <div>
                  <h3 className="text-xl font-bold text-gray-800">
                    Student Stream Allocation
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">
                    Panga wanafunzi kwenye Streams au Combinations
                    za Form yako.
                  </p>
                </div>

                <button
                  onClick={loadData}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-800 px-4 py-2 rounded-lg text-sm font-semibold"
                >
                  Refresh Wanafunzi
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                <div className="bg-blue-50 rounded-lg p-4">
                  <p className="text-sm text-blue-800">
                    Jumla ya Wanafunzi
                  </p>
                  <p className="text-2xl font-bold text-blue-950">
                    {currentClassStudents.length}
                  </p>
                </div>

                <div className="bg-green-50 rounded-lg p-4">
                  <p className="text-sm text-green-800">
                    Waliopangiwa Kundi
                  </p>
                  <p className="text-2xl font-bold text-green-900">
                    {allocatedStudents.length}
                  </p>
                </div>

                <div className="bg-orange-50 rounded-lg p-4">
                  <p className="text-sm text-orange-800">
                    Hawajapangiwa Kundi
                  </p>
                  <p className="text-2xl font-bold text-orange-900">
                    {unallocatedStudents.length}
                  </p>
                </div>
              </div>

              {currentClassStudents.length === 0 ? (
                <div className="bg-gray-50 rounded-lg p-6 text-center">
                  <p className="font-semibold text-gray-700">
                    Hakuna wanafunzi waliopatikana kwenye Form hii.
                  </p>
                  <p className="text-sm text-gray-500 mt-2">
                    Hakikisha wanafunzi wamesajiliwa kwenye mfumo
                    na class_name yao inalingana na Form.
                  </p>
                </div>
              ) : currentClassGroups.length === 0 ? (
                <div className="bg-orange-50 text-orange-800 rounded-lg p-5">
                  Tengeneza Stream au Combination kwanza kabla ya
                  kupanga wanafunzi.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[750px] text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-100 text-gray-700 text-sm">
                        <th className="p-3 border">Na.</th>
                        <th className="p-3 border">Jina la Mwanafunzi</th>
                        <th className="p-3 border">Exam Number</th>
                        <th className="p-3 border">Kundi Alilopo</th>
                        <th className="p-3 border">Chagua Kundi</th>
                        <th className="p-3 border">Kitendo</th>
                      </tr>
                    </thead>

                    <tbody>
                      {currentClassStudents.map((student, index) => {
                        const currentGroup = groups.find(
                          (group) => group.id === student.group_id
                        );

                        const selectedGroup =
                          selectedStudentGroups[student.id] || "";

                        return (
                          <tr
                            key={student.id}
                            className="hover:bg-gray-50 text-sm"
                          >
                            <td className="p-3 border text-gray-600">
                              {index + 1}
                            </td>

                            <td className="p-3 border font-medium text-gray-800">
                              {student.full_name}
                            </td>

                            <td className="p-3 border text-gray-700">
                              {student.exam_number}
                            </td>

                            <td className="p-3 border">
                              {currentGroup ? (
                                <span className="bg-green-100 text-green-800 px-2 py-1 rounded text-xs font-semibold">
                                  {currentGroup.group_name}
                                </span>
                              ) : (
                                <span className="text-orange-700 text-xs font-semibold">
                                  Hajapangiwa
                                </span>
                              )}
                            </td>

                            <td className="p-3 border">
                              <select
                                value={selectedGroup}
                                onChange={(e) =>
                                  setSelectedStudentGroups((previous) => ({
                                    ...previous,
                                    [student.id]: e.target.value,
                                  }))
                                }
                                className="w-full min-w-[140px] border rounded-lg p-2 text-gray-800"
                              >
                                <option value="">
                                  Chagua kundi
                                </option>

                                {currentClassGroups.map((group) => (
                                  <option
                                    key={group.id}
                                    value={group.id}
                                    disabled={group.id === student.group_id}
                                  >
                                    {group.group_name} ({group.group_type})
                                  </option>
                                ))}
                              </select>
                            </td>

                            <td className="p-3 border">
                              <button
                                onClick={() => allocateStudent(student)}
                                disabled={
                                  !selectedGroup ||
                                  selectedGroup === student.group_id ||
                                  allocatingStudent === student.id
                                }
                                className="bg-blue-900 hover:bg-blue-800 disabled:bg-gray-300 disabled:text-gray-500 text-white px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap"
                              >
                                {allocatingStudent === student.id
                                  ? "Inahifadhi..."
                                  : student.group_id
                                    ? "Hamisha"
                                    : "Mpangia"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="text-xs text-gray-500 mt-4">
                Kumbuka: Kuhamisha mwanafunzi hakufuti taarifa zake
                wala historia yake ya usajili. Mfumo unabadilisha
                kundi lake na kurekodi kitendo hicho.
              </p>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
