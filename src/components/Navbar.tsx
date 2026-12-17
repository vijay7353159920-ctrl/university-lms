// src/components/Navbar.tsx
// Top navigation bar displayed on all dashboard pages.
// Shows the logged-in user's name, role badge, and handles logging out.

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, LogOut, User } from "lucide-react";
import type { SessionUser } from "@/lib/auth";

interface NavbarProps {
  user: SessionUser;
}

export default function Navbar({ user }: NavbarProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  // Pick a distinct badge color for each role
  const roleBadgeColor = {
    ADMIN: "bg-purple-100 text-purple-800 border-purple-200",
    FACULTY: "bg-blue-100 text-blue-800 border-blue-200",
    STUDENT: "bg-emerald-100 text-emerald-800 border-emerald-200",
  }[user.role];

  // Calls our POST /api/auth/logout endpoint and returns user to /login
  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Left: Brand logo and title */}
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-slate-900 text-lg leading-none block">
              University LMS
            </span>
            <span className="text-xs text-slate-500">Academic Portal</span>
          </div>
        </div>

        {/* Right: User info + Role badge + Logout button */}
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2 text-sm text-slate-700">
            <User className="w-4 h-4 text-slate-400" />
            <span className="font-medium">{user.name}</span>
            <span
              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${roleBadgeColor}`}
            >
              {user.role}
            </span>
          </div>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg border border-slate-200 transition cursor-pointer disabled:opacity-50"
          >
            <LogOut className="w-4 h-4" />
            {loggingOut ? "Signing out..." : "Logout"}
          </button>
        </div>
      </div>
    </header>
  );
}