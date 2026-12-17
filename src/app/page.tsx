// src/app/page.tsx
// Home page URL: /
// Redirects logged-in users directly to their role dashboard,
// or shows a clean welcome screen for visitors.

import Link from "next/link";
import { redirect } from "next/navigation";
import { GraduationCap, ShieldCheck, BookOpen, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

export default async function HomePage() {
  // 1. If the user already has a valid login cookie, send them straight to their dashboard
  const user = await getCurrentUser();
  if (user) {
    if (user.role === "ADMIN") redirect("/dashboard/admin");
    if (user.role === "FACULTY") redirect("/dashboard/faculty");
    redirect("/dashboard/student");
  }

  // 2. Otherwise, show the public landing page
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-12">
      <div className="max-w-3xl w-full text-center">
        {/* Logo Badge */}
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-600 text-white shadow-md mb-6">
          <GraduationCap className="w-9 h-9" />
        </div>

        <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight">
          University Learning Management System
        </h1>
        <p className="mt-4 text-lg text-slate-600 max-w-2xl mx-auto">
          One unified academic portal for departments, courses, study materials,
          assignments, attendance tracking, and timed online quizzes.
        </p>

        {/* Action Buttons */}
        <div className="mt-8 flex flex-wrap justify-center gap-4">
          <Link
            href="/login"
            className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-sm transition"
          >
            Sign In to Portal
          </Link>
          <Link
            href="/register"
            className="px-6 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-800 font-semibold border border-slate-300 transition"
          >
            Student Registration
          </Link>
        </div>

        {/* 3 Role Overview Cards */}
        <div className="mt-14 grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <ShieldCheck className="w-6 h-6 text-purple-600 mb-2" />
            <h2 className="font-bold text-slate-900">Admin Portal</h2>
            <p className="text-sm text-slate-600 mt-1">
              Manage departments, semesters, courses, faculty assignments, and enrollments.
            </p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <BookOpen className="w-6 h-6 text-blue-600 mb-2" />
            <h2 className="font-bold text-slate-900">Faculty Portal</h2>
            <p className="text-sm text-slate-600 mt-1">
              Post study materials, grade assignments, mark attendance, and create timed quizzes.
            </p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <Users className="w-6 h-6 text-emerald-600 mb-2" />
            <h2 className="font-bold text-slate-900">Student Portal</h2>
            <p className="text-sm text-slate-600 mt-1">
              Track course progress, submit work, monitor attendance alerts, and take quizzes.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}