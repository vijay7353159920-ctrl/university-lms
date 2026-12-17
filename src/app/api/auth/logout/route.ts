// src/app/api/auth/logout/route.ts
// Backend API endpoint: POST /api/auth/logout
// Clears the JWT login cookie to log the user out.

import { NextResponse } from "next/server";
import { clearAuthCookie } from "@/lib/auth";

export async function POST() {
  try {
    // Remove the HTTP-only auth cookie from the browser
    await clearAuthCookie();

    return NextResponse.json({
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("Logout API error:", error);
    return NextResponse.json(
      { error: "Something went wrong while logging out" },
      { status: 500 }
    );
  }
}