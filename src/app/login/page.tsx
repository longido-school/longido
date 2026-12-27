
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResetMessage("");

    const { data, error: loginError } =
      await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

    if (loginError || !data.user) {
      setError("Email au password si sahihi. Tafadhali jaribu tena.");
      setLoading(false);
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("is_active")
      .eq("id", data.user.id)
      .single();

    if (
      profileError ||
      !profile ||
      profile.is_active !== true
    ) {
      await supabase.auth.signOut();

      setError(
        profileError
          ? `Profile Error: ${profileError.message}`
          : "Akaunti hii haijawezeshwa. Wasiliana na Administrator."
      );

      setLoading(false);
      return;
    }

    const { data: roles, error: rolesError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .eq("is_active", true);

    if (rolesError || !roles || roles.length === 0) {
      console.error("USER ROLES ERROR:", rolesError);

      await supabase.auth.signOut();

      setError(
        rolesError
          ? "Imeshindikana kupata ruhusa za akaunti yako."
          : "Akaunti yako haina role iliyo active. Wasiliana na Administrator."
      );

      setLoading(false);
      return;
    }

    router.replace("/select-role");
    router.refresh();
  }

  async function handleForgotPassword() {
    setResetMessage("");

    if (!email.trim()) {
      setResetMessage("Tafadhali weka email yako kwanza.");
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/update-password`,
      }
    );

    if (error) {
      setResetMessage(error.message);
      return;
    }

    setResetMessage(
      "Password reset link imetumwa kwenye email yako. Angalia Inbox au Spam."
    );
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
            Staff Login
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
              autoComplete="username"
              className="w-full border rounded-lg p-3 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Password
            </label>

            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                className="w-full border rounded-lg p-3 pr-12 outline-none focus:ring-2 focus:ring-blue-500"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                title={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-blue-900"
              >
                {showPassword ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 3l18 18" />
                    <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                    <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 9 4 10 7-0.4 1.2-1.3 2.4-2.5 3.4" />
                    <path d="M6.6 6.6C4.3 7.8 2.7 9.8 2 12c1 3 5 7 10 7 1.2 0 2.3-.2 3.3-.6" />
                  </svg>
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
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
