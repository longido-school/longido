
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function UpdatePasswordPage() {
  const router = useRouter();
const [authReady, setAuthReady] = useState(false);
const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);


useEffect(() => {
  let mounted = true;

  async function initializeAuth() {
    try {
      const url = new URL(window.location.href);

      const queryParams = url.searchParams;
      const hashParams = new URLSearchParams(
        url.hash.substring(1)
      );

      const authError =
        queryParams.get("error_description") ||
        hashParams.get("error_description");

      if (authError) {
        if (mounted) {
          setMessage(authError);
          setAuthReady(true);
        }
        return;
      }

      const code = queryParams.get("code");

      if (code) {
        const { data, error } =
          await supabase.auth.exchangeCodeForSession(code);

        if (error) {
          if (mounted) setMessage(error.message);
        } else if (mounted) {
          setHasSession(!!data.session);
        }

        window.history.replaceState(
          {},
          document.title,
          window.location.pathname
        );

        if (mounted) setAuthReady(true);
        return;
      }

      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");

      if (accessToken && refreshToken) {
        const { data, error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

        if (error) {
          if (mounted) setMessage(error.message);
        } else if (mounted) {
          setHasSession(!!data.session);
        }

        window.history.replaceState(
          {},
          document.title,
          window.location.pathname
        );

        if (mounted) setAuthReady(true);
        return;
      }

      const { data, error } = await supabase.auth.getSession();

      if (mounted) {
        setHasSession(!!data.session);

        if (error) {
          setMessage(error.message);
        } else if (!data.session) {
          setMessage(
            "Session haipo au link si sahihi. Tafadhali omba link mpya."
          );
        }

        setAuthReady(true);
      }
    } catch {
      if (mounted) {
        setMessage("Hitilafu imetokea wakati wa kuthibitisha link.");
        setAuthReady(true);
      }
    }
  }

  initializeAuth();

  return () => {
    mounted = false;
  };
}, []);


  async function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setSuccess(false);

      if (!authReady || !hasSession) {
    setMessage("Authentication session haipo. Tafadhali fungua invitation link mpya.");
    return;
  }
    if (password.length < 8) {
      setMessage("Password lazima iwe na angalau herufi 8.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Password hazifanani.");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({
      password,
    });

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    setSuccess(true);
    setMessage("Password imebadilishwa kikamilifu. Unaelekezwa Login...");

    await supabase.auth.signOut();

    setTimeout(() => {
      router.push("/login");
    }, 2000);
  }

  const eyeIcon = (visible: boolean) => (
    visible ? (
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
    )
  );

  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center p-5">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8">
        <h1 className="text-2xl font-bold text-blue-900 text-center">
          LONGIDO
        </h1>

        <p className="text-center text-slate-500 mt-2">
          Create a New Password
        </p>

        <form onSubmit={handleUpdate} className="space-y-5 mt-8">
          <div>
            <label className="block text-sm font-medium mb-2">
              New Password
            </label>

            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border rounded-lg p-3 pr-12 outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter new password"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                title={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-blue-900"
              >
                {eyeIcon(showPassword)}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Confirm New Password
            </label>

            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full border rounded-lg p-3 pr-12 outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Confirm new password"
              />

              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                title={showConfirmPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-blue-900"
              >
                {eyeIcon(showConfirmPassword)}
              </button>
            </div>
          </div>

          {message && (
            <p className={`text-sm ${success ? "text-green-600" : "text-red-600"}`}>
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !authReady || !hasSession}
            className="w-full bg-blue-900 hover:bg-blue-800 text-white font-semibold p-3 rounded-lg disabled:opacity-60"
          >
            {loading ? "Updating..." : "UPDATE PASSWORD"}
          </button>
        </form>
      </div>
    </main>
  );
}
