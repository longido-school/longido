
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  const [userId, setUserId] = useState("");
  const [currentEmail, setCurrentEmail] = useState("");
  const [fullName, setFullName] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    loadAccount();
  }, []);

  async function loadAccount() {
    setLoading(true);
    setError("");

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error("Tafadhali ingia tena kwenye akaunti yako.");
      }

      const user = authData.user;
      setUserId(user.id);
      setCurrentEmail(user.email || "");
      setNewEmail(user.email || "");

      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("role, is_active")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .eq("is_active", true);

      if (rolesError) throw rolesError;

      if (!roles || roles.length === 0) {
        throw new Error("Ukurasa huu unapatikana kwa Admin pekee.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .single();

      if (profileError) throw profileError;

      setFullName(profile.full_name || "");
      setAuthorized(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Imeshindikana kupakia akaunti."
      );
    } finally {
      setLoading(false);
    }
  }

  async function verifyCurrentPassword() {
    if (!currentPassword) {
      throw new Error("Weka password yako ya sasa kuthibitisha mabadiliko.");
    }

    const { error: signInError } =
      await supabase.auth.signInWithPassword({
        email: currentEmail,
        password: currentPassword,
      });

    if (signInError) {
      throw new Error("Password ya sasa si sahihi.");
    }
  }

  async function updateName() {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      if (!fullName.trim()) {
        throw new Error("Jina haliwezi kuwa tupu.");
      }

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ full_name: fullName.trim() })
        .eq("id", userId);

      if (updateError) throw updateError;

      setMessage("Jina lako limebadilishwa kikamilifu.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Imeshindikana kubadilisha jina."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateEmail() {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      if (!newEmail.trim()) {
        throw new Error("Weka email mpya.");
      }

      if (newEmail.trim().toLowerCase() === currentEmail.toLowerCase()) {
        throw new Error("Email mpya inafanana na email ya sasa.");
      }

      await verifyCurrentPassword();

      const { error: updateError } = await supabase.auth.updateUser({
        email: newEmail.trim(),
      });

      if (updateError) throw updateError;

      setMessage(
        "Ombi limetumwa. Fungua email mpya na ubonyeze link ya uthibitisho. Email itabadilika baada ya kuthibitishwa."
      );

      setCurrentPassword("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Imeshindikana kubadilisha email."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updatePassword() {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      if (newPassword.length < 8) {
        throw new Error("Password mpya iwe na angalau herufi 8.");
      }

      if (newPassword !== confirmPassword) {
        throw new Error("Password mpya hazifanani.");
      }

      await verifyCurrentPassword();

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) throw updateError;

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setMessage("Password imebadilishwa kikamilifu.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Imeshindikana kubadilisha password."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 p-8">
        <p className="text-slate-600">Inapakia Account Settings...</p>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="min-h-screen bg-slate-100 p-8">
        <div className="max-w-xl mx-auto bg-white p-6 rounded-xl shadow">
          <h1 className="text-xl font-bold text-red-700">
            Access Denied
          </h1>
          <p className="mt-3 text-slate-600">{error}</p>
          <a href="/admin" className="inline-block mt-5 text-blue-700">
            Rudi Dashboard
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-extrabold text-blue-950">
              Account Settings
            </h1>
            <p className="text-slate-500 mt-2">
              Simamia taarifa na usalama wa akaunti yako ya Admin.
            </p>
          </div>

          <a
            href="/admin"
            className="bg-blue-950 text-white px-5 py-3 rounded-lg"
          >
            ← Dashboard
          </a>
        </div>

        {message && (
          <div className="mb-6 bg-green-50 border border-green-200 text-green-800 p-4 rounded-xl">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-800 p-4 rounded-xl">
            {error}
          </div>
        )}

        <div className="space-y-6">
          <section className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-bold text-blue-950 mb-5">
              1. Taarifa binafsi
            </h2>

            <label className="block text-sm font-semibold mb-2">
              Jina kamili
            </label>

            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full border rounded-lg p-3 mb-4"
              placeholder="Jina la Admin"
            />

            <button
              onClick={updateName}
              disabled={saving}
              className="bg-blue-950 text-white px-6 py-3 rounded-lg disabled:opacity-50"
            >
              {saving ? "Inahifadhi..." : "Hifadhi jina"}
            </button>
          </section>

          <section className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-bold text-blue-950 mb-2">
              2. Badilisha Email
            </h2>

            <p className="text-sm text-slate-500 mb-5">
              Email ya sasa: {currentEmail}
            </p>

            <label className="block text-sm font-semibold mb-2">
              Email mpya
            </label>

            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full border rounded-lg p-3 mb-4"
              placeholder="admin@longidosec.sc.tz"
            />

            <label className="block text-sm font-semibold mb-2">
              Password ya sasa
            </label>

            <div className="flex gap-2 mb-5">
              <input
                type={showCurrent ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="flex-1 min-w-0 border rounded-lg p-3"
                placeholder="Password ya sasa"
              />
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                className="border px-3 rounded-lg text-sm"
              >
                {showCurrent ? "Ficha" : "Onyesha"}
              </button>
            </div>

            <button
              onClick={updateEmail}
              disabled={saving}
              className="bg-blue-950 text-white px-6 py-3 rounded-lg disabled:opacity-50"
            >
              {saving ? "Inatuma..." : "Badilisha email"}
            </button>
          </section>

          <section className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="text-xl font-bold text-blue-950 mb-5">
              3. Badilisha Password
            </h2>

            <label className="block text-sm font-semibold mb-2">
              Password ya sasa
            </label>

            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full border rounded-lg p-3 mb-4"
              placeholder="Password ya sasa"
            />

            <label className="block text-sm font-semibold mb-2">
              Password mpya
            </label>

            <div className="flex gap-2 mb-4">
              <input
                type={showNew ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="flex-1 min-w-0 border rounded-lg p-3"
                placeholder="Angalau herufi 8"
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                className="border px-3 rounded-lg text-sm"
              >
                {showNew ? "Ficha" : "Onyesha"}
              </button>
            </div>

            <label className="block text-sm font-semibold mb-2">
              Rudia password mpya
            </label>

            <input
              type={showNew ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full border rounded-lg p-3 mb-5"
              placeholder="Rudia password mpya"
            />

            <button
              onClick={updatePassword}
              disabled={saving}
              className="bg-blue-950 text-white px-6 py-3 rounded-lg disabled:opacity-50"
            >
              {saving ? "Inabadilisha..." : "Badilisha password"}
            </button>
          </section>
        </div>

        <p className="text-center text-xs text-slate-400 mt-8">
          LONGIDO SCHOOL MANAGEMENT SYSTEM · ACCOUNT SECURITY
        </p>
      </div>
    </main>
  );
}
