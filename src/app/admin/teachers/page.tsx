
"use client";

import { useCallback, useEffect, useState } from "react";

type StaffRole =
  | "teacher"
  | "class_patron"
  | "stream_teacher"
  | "academic"
  | "headmaster";

type SchoolClass = {
  id: string;
  school_level: string;
  class_name: string;
};

type Teacher = {
  id: string;
  full_name: string;
  email: string;
  role: StaffRole;
  roles: StaffRole[];
  is_active: boolean;
  created_at: string | null;
};

type Assignment = {
  id: string;
  teacher_id: string;
  class_id: string;
};

const roleOptions: { value: StaffRole; label: string }[] = [
  { value: "teacher", label: "Teacher" },
  { value: "class_patron", label: "Class Patron" },
  { value: "stream_teacher", label: "Stream Teacher" },
  { value: "academic", label: "Academic Officer" },
  { value: "headmaster", label: "Headmaster" },
];

const roleLabels: Record<StaffRole, string> = {
  teacher: "Teacher",
  class_patron: "Class Patron",
  stream_teacher: "Stream Teacher",
  academic: "Academic Officer",
  headmaster: "Headmaster",
};

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<StaffRole[]>(["teacher"]);
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);

  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRoles, setEditRoles] = useState<StaffRole[]>([]);
  const [editClasses, setEditClasses] = useState<string[]>([]);

  const [resetStaff, setResetStaff] = useState<Teacher | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetSaving, setResetSaving] = useState(false);
  const [resetError, setResetError] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [statusLoadingId, setStatusLoadingId] = useState<string | null>(null);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editError, setEditError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/teachers", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Imeshindikana kupata taarifa.");
      }

      const normalizedTeachers: Teacher[] = (result.teachers || []).map(
        (item: Teacher) => ({
          ...item,
          roles:
            Array.isArray(item.roles) && item.roles.length > 0
              ? item.roles
              : [item.role],
        })
      );

      setTeachers(normalizedTeachers);
      setClasses(result.classes || []);
      setAssignments(result.assignments || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kuna tatizo la kupata taarifa."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function toggleRole(
    role: StaffRole,
    current: StaffRole[],
    setter: (roles: StaffRole[]) => void
  ) {
    setter(
      current.includes(role)
        ? current.filter((item) => item !== role)
        : [...current, role]
    );
  }

  function toggleClass(classId: string) {
    setSelectedClasses((current) =>
      current.includes(classId)
        ? current.filter((id) => id !== classId)
        : [...current, classId]
    );
  }

  function toggleEditClass(classId: string) {
    setEditClasses((current) =>
      current.includes(classId)
        ? current.filter((id) => id !== classId)
        : [...current, classId]
    );
  }

  function getTeacherClasses(teacherId: string) {
    const ids = assignments
      .filter((item) => item.teacher_id === teacherId)
      .map((item) => item.class_id);

    return classes
      .filter((item) => ids.includes(item.id))
      .map((item) => item.class_name);
  }

  function getRoles(teacher: Teacher) {
    return teacher.roles?.length ? teacher.roles : [teacher.role];
  }

  function displayRoles(roles: StaffRole[]) {
    return roles.map((role) => roleLabels[role] || role);
  }

  async function registerTeacher(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (selectedRoles.length === 0) {
      setError("Chagua angalau role moja.");
      return;
    }

    if (selectedRoles.includes("teacher") && selectedClasses.length === 0) {
      setError("Teacher lazima apangiwe angalau darasa moja.");
      return;
    }

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/teachers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          email,
          roles: selectedRoles,
          class_ids: selectedRoles.includes("teacher") ? selectedClasses : [],
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Usajili umeshindikana.");
      }

      setMessage(result.message || "Akaunti imesajiliwa kikamilifu.");
      setFullName("");
      setEmail("");
      setSelectedRoles(["teacher"]);
      setSelectedClasses([]);

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kuna tatizo wakati wa usajili."
      );
    } finally {
      setSaving(false);
    }
  }

  function openEdit(teacher: Teacher) {
    const assignedIds = assignments
      .filter((item) => item.teacher_id === teacher.id)
      .map((item) => item.class_id);

    setEditingTeacher(teacher);
    setEditName(teacher.full_name);
    setEditEmail(teacher.email || "");
    setEditRoles(getRoles(teacher));
    setEditClasses(assignedIds);
    setEditError("");
    setMessage("");
    setError("");
  }

  function closeEdit() {
    if (editSaving) return;

    setEditingTeacher(null);
    setEditName("");
    setEditEmail("");
    setEditRoles([]);
    setEditClasses([]);
    setEditError("");
  }

  async function updateTeacher(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingTeacher) return;

    if (editRoles.length === 0) {
      setEditError("Mtumishi lazima awe na angalau role moja.");
      return;
    }

    if (editRoles.includes("teacher") && editClasses.length === 0) {
      setEditError("Teacher lazima apangiwe angalau darasa moja.");
      return;
    }

    setEditSaving(true);
    setEditError("");
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/teachers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacher_id: editingTeacher.id,
          full_name: editName,
          email: editEmail,
          roles: editRoles,
          class_ids: editRoles.includes("teacher") ? editClasses : [],
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Imeshindikana kuhifadhi mabadiliko.");
      }

      setMessage(result.message || "Taarifa za mfanyakazi zimehifadhiwa.");
      setEditingTeacher(null);
      await loadData();
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Kuna tatizo la kuhifadhi."
      );
    } finally {
      setEditSaving(false);
    }
  }

  function openResetPassword(teacher: Teacher) {
    setResetStaff(teacher);
    setResetPassword("");
    setConfirmPassword("");
    setShowResetPassword(false);
    setResetError("");
    setMessage("");
    setError("");
  }

  function closeResetPassword() {
    if (resetSaving) return;

    setResetStaff(null);
    setResetPassword("");
    setConfirmPassword("");
    setShowResetPassword(false);
    setResetError("");
  }

  async function submitPasswordReset(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!resetStaff) return;

    setResetError("");
    setMessage("");

    if (resetPassword.length < 8 || resetPassword.length > 72) {
      setResetError("Password lazima iwe na herufi 8 hadi 72.");
      return;
    }

    if (resetPassword !== confirmPassword) {
      setResetError("Password mbili hazifanani.");
      return;
    }

    setResetSaving(true);

    try {
      const response = await fetch("/api/admin/teachers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacher_id: resetStaff.id,
          password: resetPassword,
          confirm_password: confirmPassword,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Imeshindikana kubadilisha password.");
      }

      setMessage(`Password ya ${resetStaff.full_name} imebadilishwa.`);
      setResetStaff(null);
      setResetPassword("");
      setConfirmPassword("");
      setShowResetPassword(false);
    } catch (err) {
      setResetError(
        err instanceof Error ? err.message : "Tatizo la kubadilisha password."
      );
    } finally {
      setResetSaving(false);
    }
  }

  async function toggleStaffStatus(teacher: Teacher) {
    const newStatus = !teacher.is_active;

    const confirmed = window.confirm(
      newStatus
        ? `Unataka kurejesha akaunti ya ${teacher.full_name}?`
        : `Unataka kusimamisha akaunti ya ${teacher.full_name}?`
    );

    if (!confirmed) return;

    setStatusLoadingId(teacher.id);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/teachers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacher_id: teacher.id,
          is_active: newStatus,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Imeshindikana kubadilisha hali.");
      }

      setMessage(
        result.message ||
          (newStatus ? "Akaunti imewezeshwa." : "Akaunti imesimamishwa.")
      );

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Tatizo la kubadilisha akaunti."
      );
    } finally {
      setStatusLoadingId(null);
    }
  }

  const activeCount = teachers.filter((item) => item.is_active).length;
  const inactiveCount = teachers.length - activeCount;

  return (
    <main className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 md:text-3xl">
              Staff Management
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              Simamia akaunti moja yenye majukumu (roles) mengi ya mtumishi.
            </p>
          </div>

          <a
            href="/admin"
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
          >
            ← Back to Dashboard
          </a>
        </div>

        {message && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            {message}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Staff</p>
            <p className="mt-2 text-3xl font-bold">{teachers.length}</p>
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Active Accounts</p>
            <p className="mt-2 text-3xl font-bold text-green-700">
              {activeCount}
            </p>
          </div>

          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Inactive Accounts</p>
            <p className="mt-2 text-3xl font-bold text-red-700">
              {inactiveCount}
            </p>
          </div>
        </div>

        <section className="rounded-xl border bg-white p-5 shadow-sm md:p-7">
          <h2 className="mb-2 text-xl font-bold">Register New Staff Account</h2>
          <p className="mb-6 text-sm text-gray-500">
            Akaunti moja inaweza kupewa majukumu zaidi ya moja.
          </p>

          <form onSubmit={registerTeacher} className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Full Name
                </label>
                <input
                  required
                  maxLength={150}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full rounded-lg border px-4 py-3 text-gray-900"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@example.com"
                  className="w-full rounded-lg border px-4 py-3 text-gray-900"
                />
              </div>
            </div>

            <div>
              <label className="mb-3 block text-sm font-semibold">
                Select Staff Roles
              </label>

              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                {roleOptions.map((option) => (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${
                      selectedRoles.includes(option.value)
                        ? "border-blue-500 bg-blue-50 text-blue-800"
                        : "border-gray-200 text-gray-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedRoles.includes(option.value)}
                      onChange={() =>
                        toggleRole(option.value, selectedRoles, setSelectedRoles)
                      }
                      className="h-4 w-4 accent-blue-600"
                    />
                    <span className="text-sm font-medium">{option.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {selectedRoles.includes("teacher") && (
              <div>
                <div className="mb-3 flex justify-between">
                  <label className="text-sm font-semibold">
                    Assign Secondary Classes
                  </label>
                  <span className="text-xs text-gray-500">
                    Selected: {selectedClasses.length}
                  </span>
                </div>

                {classes.length === 0 ? (
                  <p className="rounded-lg bg-yellow-50 p-4 text-sm text-yellow-800">
                    Hakuna madarasa ya Secondary yaliyopatikana.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
                    {classes.map((schoolClass) => (
                      <label
                        key={schoolClass.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm ${
                          selectedClasses.includes(schoolClass.id)
                            ? "border-blue-500 bg-blue-50 text-blue-800"
                            : "border-gray-200 text-gray-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedClasses.includes(schoolClass.id)}
                          onChange={() => toggleClass(schoolClass.id)}
                          className="h-4 w-4 accent-blue-600"
                        />
                        {schoolClass.class_name}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={saving || loading}
              className="rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {saving ? "Registering..." : "Register Staff"}
            </button>
          </form>
        </section>

        <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
            <div>
              <h2 className="text-xl font-bold">Registered Staff</h2>
              <p className="mt-1 text-sm text-gray-500">
                Akaunti na majukumu yote ya wafanyakazi.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-gray-50"
            >
              {loading ? "Loading..." : "Refresh"}
            </button>
          </div>

          {loading ? (
            <p className="p-8 text-center text-gray-500">Loading staff...</p>
          ) : teachers.length === 0 ? (
            <p className="p-8 text-center text-gray-500">
              No staff accounts found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1200px] text-left text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-5 py-4">#</th>
                    <th className="px-5 py-4">Staff Name</th>
                    <th className="px-5 py-4">Email Address</th>
                    <th className="px-5 py-4">Assigned Roles</th>
                    <th className="px-5 py-4">Assigned Classes</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Registered</th>
                    <th className="px-5 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {teachers.map((teacher, index) => {
                    const roles = getRoles(teacher);
                    const teacherClasses = roles.includes("teacher")
                      ? getTeacherClasses(teacher.id)
                      : [];

                    return (
                      <tr key={teacher.id} className="hover:bg-gray-50">
                        <td className="px-5 py-4">{index + 1}</td>

                        <td className="px-5 py-4 font-semibold text-gray-900">
                          {teacher.full_name}
                        </td>

                        <td className="px-5 py-4 text-gray-700">
                          {teacher.email || "Email unavailable"}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex max-w-xs flex-wrap gap-1">
                            {roles.map((role) => (
                              <span
                                key={role}
                                className="rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-800"
                              >
                                {roleLabels[role] || role}
                              </span>
                            ))}
                          </div>
                        </td>

                        <td className="px-5 py-4 text-gray-700">
                          {roles.includes("teacher")
                            ? teacherClasses.length
                              ? teacherClasses.join(", ")
                              : "Not assigned"
                            : "Managed separately"}
                        </td>

                        <td className="px-5 py-4">
                          {teacher.is_active ? (
                            <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                              Active
                            </span>
                          ) : (
                            <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                              Inactive
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4 text-gray-600">
                          {teacher.created_at
                            ? new Date(teacher.created_at).toLocaleDateString(
                                "en-GB"
                              )
                            : "—"}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => openEdit(teacher)}
                              disabled={statusLoadingId === teacher.id}
                              className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              Edit Roles
                            </button>

                            <button
                              type="button"
                              onClick={() => openResetPassword(teacher)}
                              disabled={statusLoadingId === teacher.id}
                              className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              Reset Password
                            </button>

                            <button
                              type="button"
                              onClick={() => void toggleStaffStatus(teacher)}
                              disabled={statusLoadingId === teacher.id}
                              className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                                teacher.is_active
                                  ? "bg-red-50 text-red-700"
                                  : "bg-green-50 text-green-700"
                              }`}
                            >
                              {statusLoadingId === teacher.id
                                ? "Processing..."
                                : teacher.is_active
                                  ? "Deactivate"
                                  : "Activate"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {editingTeacher && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
            <div className="my-8 w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b p-5">
                <div>
                  <h2 className="text-xl font-bold">Edit Staff Account</h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Badilisha taarifa na majukumu ya akaunti hii.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeEdit}
                  disabled={editSaving}
                  className="rounded-lg px-3 py-2 text-xl text-gray-500 hover:bg-gray-100"
                >
                  ×
                </button>
              </div>

              <form onSubmit={updateTeacher} className="space-y-5 p-5">
                {editError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {editError}
                  </div>
                )}

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Full Name
                  </label>
                  <input
                    required
                    maxLength={150}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-lg border px-4 py-3 text-gray-900"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={254}
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full rounded-lg border px-4 py-3 text-gray-900"
                  />
                  <p className="mt-2 text-xs text-amber-700">
                    Kubadilisha email kunaweza kuhitaji uthibitisho wa email
                    mpya kupitia Supabase.
                  </p>
                </div>

                <div>
                  <label className="mb-3 block text-sm font-semibold">
                    Account Roles
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {roleOptions.map((option) => (
                      <label
                        key={option.value}
                        className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${
                          editRoles.includes(option.value)
                            ? "border-blue-500 bg-blue-50 text-blue-800"
                            : "border-gray-200 text-gray-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={editRoles.includes(option.value)}
                          onChange={() =>
                            toggleRole(option.value, editRoles, setEditRoles)
                          }
                          className="h-4 w-4 accent-blue-600"
                        />
                        <span className="text-sm font-medium">
                          {option.label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {editRoles.includes("teacher") && (
                  <div>
                    <div className="mb-3 flex justify-between">
                      <label className="text-sm font-semibold">
                        Assigned Secondary Classes
                      </label>
                      <span className="text-xs text-gray-500">
                        Selected: {editClasses.length}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {classes.map((schoolClass) => (
                        <label
                          key={schoolClass.id}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm ${
                            editClasses.includes(schoolClass.id)
                              ? "border-blue-500 bg-blue-50 text-blue-800"
                              : "border-gray-200 text-gray-700"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={editClasses.includes(schoolClass.id)}
                            onChange={() => toggleEditClass(schoolClass.id)}
                            className="h-4 w-4 accent-blue-600"
                          />
                          {schoolClass.class_name}
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
                  Kutoa role hakufuti akaunti ya mtumishi. Role nyingine
                  alizonazo zitaendelea kuwepo.
                </div>

                <div className="flex flex-wrap justify-end gap-3 border-t pt-5">
                  <button
                    type="button"
                    onClick={closeEdit}
                    disabled={editSaving}
                    className="rounded-lg border px-5 py-3 text-sm font-semibold"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={editSaving}
                    className="rounded-lg bg-blue-700 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    {editSaving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {resetStaff && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/60 p-4">
            <div className="my-8 w-full max-w-lg rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b p-5">
                <div>
                  <h2 className="text-xl font-bold">Reset Staff Password</h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Weka password mpya ya mfanyakazi.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeResetPassword}
                  disabled={resetSaving}
                  className="rounded-lg px-3 py-2 text-xl text-gray-500 hover:bg-gray-100"
                >
                  ×
                </button>
              </div>

              <form onSubmit={submitPasswordReset} className="space-y-5 p-5">
                <div className="rounded-lg border border-blue-100 bg-blue-50 p-4">
                  <p className="font-bold text-gray-900">
                    {resetStaff.full_name}
                  </p>
                  <p className="text-sm text-gray-600">{resetStaff.email}</p>
                  <p className="mt-2 text-xs text-blue-800">
                    {displayRoles(getRoles(resetStaff)).join(" · ")}
                  </p>
                </div>

                {resetError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {resetError}
                  </div>
                )}

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    New Password
                  </label>
                  <input
                    type={showResetPassword ? "text" : "password"}
                    required
                    minLength={8}
                    maxLength={72}
                    autoComplete="new-password"
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    className="w-full rounded-lg border px-4 py-3 text-gray-900"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Confirm New Password
                  </label>
                  <input
                    type={showResetPassword ? "text" : "password"}
                    required
                    minLength={8}
                    maxLength={72}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-lg border px-4 py-3 text-gray-900"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={showResetPassword}
                    onChange={(e) => setShowResetPassword(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  Show password
                </label>

                <div className="flex justify-end gap-3 border-t pt-5">
                  <button
                    type="button"
                    onClick={closeResetPassword}
                    disabled={resetSaving}
                    className="rounded-lg border px-5 py-3 text-sm font-semibold"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={
                      resetSaving ||
                      resetPassword.length < 8 ||
                      confirmPassword.length < 8
                    }
                    className="rounded-lg bg-amber-600 px-6 py-3 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                  >
                    {resetSaving ? "Changing..." : "Change Password"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
