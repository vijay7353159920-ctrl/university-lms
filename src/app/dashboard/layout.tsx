// src/app/dashboard/layout.tsx
// Server Component wrapper for ALL pages inside /dashboard/*
// Protects routes by verifying the JWT cookie before rendering any page.

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import Navbar from "@/components/Navbar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // 1. Check who is currently logged in from the HTTP-only cookie
  const user = await getCurrentUser();

  // 2. Block unauthenticated visitors by sending them back to /login
  if (!user) {
    redirect("/login");
  }

  // 3. Render the shared top Navbar + whichever dashboard page they opened
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar user={user} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}