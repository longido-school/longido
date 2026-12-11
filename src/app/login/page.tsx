
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const { data, error: loginError } =
      await supabase.auth.signInWithPassword({
        email,
        password,
      });

    if (loginError) {
      setError("Email au password si sahihi. Tafadhali jaribu tena.");
      setLoading(false);
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .single();

    if (profileError || !profile) {
  console.error("PROFILE ERROR:", profileError);

  await supabase.auth.signOut();

  setError(
    profileError
      ? `Profile Error: ${profileError.message}`
      : "Profile haijapatikana."
  );

  setLoading(false);
  return;
}

    if (profile.role === "admin") {
      router.push("/admin");
    } else {
      router.push("/teacher");
    }

    router.refresh();
  }

  async function handleForgotPassword() {
  setResetMessage("");

  if (!email) {
    setResetMessage("Tafadhali weka email yako kwanza.");
    return;
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/update-password`,
  });

  if (error) {
    setResetMessage(error.message);
    return;
  }

  setResetMessage("Password reset link imetumwa kwenye email yako. Angalia Inbox au Spam.");
}
  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center p-5">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-blue-900">
            LONGIDO
          </h1>
          <p className="text-slate-500 mt-2">
            SCHOOL MANAGEMENT & RESULTS PORTAL
          </p>
          <h2 className="text-xl font-semibold mt-7 text-slate-800">
            Admin / Teacher Login
          </h2>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-sm font-medium mb-2">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full border rounded-lg p-3 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full border rounded-lg p-3 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {error && (
            <p className="text-red-600 text-sm">{error}</p>
          )}

{resetMessage && (
  <p className="text-sm text-blue-700">{resetMessage}</p>
)}

<button
  type="button"
  onClick={handleForgotPassword}
  className="text-sm text-blue-700 hover:underline"
>
  Forgot Password?
</button>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-900 hover:bg-blue-800 text-white font-semibold p-3 rounded-lg disabled:opacity-60"
          >
            {loading ? "Signing in..." : "LOGIN"}
          </button>
        </form>

        <p className="text-center text-xs text-slate-400 mt-8">
          © 2026 Longido School Management System
        </p>
      </div>
    </main>
  );
}
