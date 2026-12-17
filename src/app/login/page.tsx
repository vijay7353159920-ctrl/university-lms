// src/app/login/page.tsx
// Login page URL: /login
// Allows Admin, Faculty, and Student users to sign in and redirects them by role.

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GraduationCap, Mail, Lock, AlertCircle, LogIn } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();

  // Form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Send login credentials to our POST /api/auth/login endpoint
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Login failed");
        setLoading(false);
        return;
      }

      // Redirect user to the right dashboard based on their role
      const role = data.user.role;
      if (role === "ADMIN") {
        router.push("/dashboard/admin");
      } else if (role === "FACULTY") {
        router.push("/dashboard/faculty");
      } else {
        router.push("/dashboard/student");
      }

      // Refresh so Server Components read the new login cookie immediately
      router.refresh();
    } catch {
      setError("Network error. Please make sure the server is running.");
      setLoading(false);
    }
  }

  // Helper to quickly fill our seeded demo accounts during testing/demos
  function fillDemoAccount(demoEmail: string) {
    setEmail(demoEmail);
    setPassword("password123");
    setError("");
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 p-8">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-600 text-white mb-3">
            <GraduationCap className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">University LMS</h1>
          <p className="text-sm text-slate-500 mt-1">
            Sign in to access your academic portal
          </p>
        </div>

        {/* Error banner */}
        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              University Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
                className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold py-2.5 rounded-lg transition cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        {/* Quick Demo Login Buttons */}
        <div className="mt-6 pt-5 border-t border-slate-200">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide text-center mb-3">
            Quick Fill Demo Accounts
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => fillDemoAccount("admin@university.edu")}
              className="text-xs py-2 px-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => fillDemoAccount("faculty@university.edu")}
              className="text-xs py-2 px-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
            >
              Faculty
            </button>
            <button
              type="button"
              onClick={() => fillDemoAccount("student@university.edu")}
              className="text-xs py-2 px-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
            >
              Student
            </button>
          </div>
        </div>

        {/* Link to Register Page */}
        <p className="text-center text-sm text-slate-600 mt-6">
          New student?{" "}
          <Link
            href="/register"
            className="text-indigo-600 hover:underline font-medium"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}