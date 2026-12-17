// src/app/api/auth/register/route.ts
// Backend API endpoint: POST /api/auth/register
// Registers a new Student account, hashes the password, and sets the login cookie.

import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, createToken, setAuthCookie } from "@/lib/auth";

// Validate incoming signup form fields
const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export async function POST(request: Request) {
  try {
    // 1. Read JSON data sent from the register form
    const body = await request.json();

    // 2. Check that name, email, and password meet our rules
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const name = parsed.data.name;
    const email = parsed.data.email.trim().toLowerCase();
    const { password } = parsed.data;

    // 3. Make sure no account already uses this email
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    // 4. Hash the password before saving (never save plain-text passwords)
    const hashedPassword = await hashPassword(password);

    // 5. Save the new user in PostgreSQL as a STUDENT
    // (Admins and Faculty are created/managed inside the Admin Dashboard for security)
    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: "STUDENT",
      },
    });

    // 6. Log them in right away by creating a JWT cookie
    const token = await createToken({
      userId: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
    });
    await setAuthCookie(token);

    // 7. Return the created user (without the password)
    return NextResponse.json(
      {
        message: "Account created successfully",
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register API error:", error);
    return NextResponse.json(
      { error: "Something went wrong while creating your account" },
      { status: 500 }
    );
  }
}