// src/lib/auth.ts
// Helper functions for password hashing, JWT tokens, and login cookies.

import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

// Name of the browser cookie that stores the logged-in user's token
export const AUTH_COOKIE_NAME = "lms_token";

// Convert the JWT_SECRET from .env into bytes (required by the 'jose' library)
function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is missing in your .env file");
  }
  return new TextEncoder().encode(secret);
}

// Shape of the user data we store inside the JWT token
export interface SessionUser {
  userId: string;
  name: string;
  email: string;
  role: "ADMIN" | "FACULTY" | "STUDENT";
}

// 1. Scramble a plain password before saving it to PostgreSQL
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

// 2. Compare a typed password against the hashed password in PostgreSQL
export async function verifyPassword(
  plainPassword: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, hashedPassword);
}

// 3. Create a signed JWT token that lasts for 7 days
export async function createToken(user: SessionUser): Promise<string> {
  return new SignJWT({ ...user })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

// 4. Verify a JWT token and return the user info inside it (or null if invalid/expired)
export async function verifyToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return {
      userId: payload.userId as string,
      name: payload.name as string,
      email: payload.email as string,
      role: payload.role as "ADMIN" | "FACULTY" | "STUDENT",
    };
  } catch {
    return null;
  }
}

// 5. Save the JWT token into a secure HTTP-only cookie (JavaScript in browser cannot steal it)
export async function setAuthCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days in seconds
  });
}

// 6. Delete the cookie when the user logs out
export async function clearAuthCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE_NAME);
}

// 7. Read the cookie on any page or API route to see who is currently logged in
export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

  if (!token) return null;
  return verifyToken(token);
}