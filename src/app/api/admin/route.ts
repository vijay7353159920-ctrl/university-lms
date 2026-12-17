// src/app/api/admin/route.ts
// Backend API for the Admin Dashboard: GET & POST /api/admin
// Protected: ONLY users with role === "ADMIN" can call this endpoint.

import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, hashPassword } from "@/lib/auth";

// Helper: Verify that the request comes from a logged-in ADMIN
async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (user.role !== "ADMIN") {
    return { error: NextResponse.json({ error: "Admin access required" }, { status: 403 }) };
  }
  return { user };
}

// =========================================================================
// GET /api/admin -> Fetch all data needed to render the Admin Dashboard
// =========================================================================
export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    // Run all database queries in parallel for fast loading
    const [departments, semesters, courses, facultyList, studentList] =
      await Promise.all([
        prisma.department.findMany({
          orderBy: { name: "asc" },
          include: {
            _count: { select: { semesters: true, courses: true, users: true } },
          },
        }),
        prisma.semester.findMany({
          orderBy: [{ department: { code: "asc" } }, { number: "asc" }],
          include: { department: { select: { id: true, name: true, code: true } } },
        }),
        prisma.course.findMany({
          orderBy: { createdAt: "desc" },
          include: {
            department: { select: { id: true, name: true, code: true } },
            semester: { select: { id: true, name: true, number: true } },
            faculty: { select: { id: true, name: true, email: true } },
            _count: { select: { enrollments: true } },
          },
        }),
        prisma.user.findMany({
          where: { role: "FACULTY" },
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            email: true,
            department: { select: { id: true, name: true, code: true } },
          },
        }),
        prisma.user.findMany({
          where: { role: "STUDENT" },
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            email: true,
            department: { select: { id: true, name: true, code: true } },
            semester: { select: { id: true, name: true } },
            enrollments: { select: { courseId: true } },
          },
        }),
      ]);

    return NextResponse.json({
      departments,
      semesters,
      courses,
      facultyList,
      studentList,
    });
  } catch (error) {
    console.error("Admin GET error:", error);
    return NextResponse.json(
      { error: "Failed to load admin data" },
      { status: 500 }
    );
  }
}

// =========================================================================
// POST /api/admin -> Perform an Admin creation or assignment action
// =========================================================================
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const { action } = body;

    // 1. CREATE DEPARTMENT
    if (action === "CREATE_DEPARTMENT") {
      const schema = z.object({
        name: z.string().trim().min(2, "Department name is required"),
        code: z.string().trim().min(2, "Department code is required (e.g. MCA, CSE)"),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      }

      const department = await prisma.department.create({
        data: {
          name: parsed.data.name,
          code: parsed.data.code.toUpperCase(),
        },
      });
      return NextResponse.json({ message: "Department created", department }, { status: 201 });
    }

    // 2. CREATE SEMESTER
    if (action === "CREATE_SEMESTER") {
      const schema = z.object({
        departmentId: z.string().min(1, "Select a department"),
        number: z.coerce.number().int().min(1).max(10),
        name: z.string().trim().optional(),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      }

      const semesterName = parsed.data.name || `Semester ${parsed.data.number}`;
      const semester = await prisma.semester.create({
        data: {
          departmentId: parsed.data.departmentId,
          number: parsed.data.number,
          name: semesterName,
        },
      });
      return NextResponse.json({ message: "Semester created", semester }, { status: 201 });
    }

    // 3. CREATE COURSE (with optional Faculty assignment)
    if (action === "CREATE_COURSE") {
      const schema = z.object({
        code: z.string().trim().min(2, "Course code is required (e.g. MCA302)"),
        title: z.string().trim().min(3, "Course title is required"),
        description: z.string().trim().optional(),
        departmentId: z.string().min(1, "Select a department"),
        semesterId: z.string().min(1, "Select a semester"),
        facultyId: z.string().optional(),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      }

      const course = await prisma.course.create({
        data: {
          code: parsed.data.code.toUpperCase(),
          title: parsed.data.title,
          description: parsed.data.description || null,
          departmentId: parsed.data.departmentId,
          semesterId: parsed.data.semesterId,
          facultyId: parsed.data.facultyId || null,
        },
      });
      return NextResponse.json({ message: "Course created", course }, { status: 201 });
    }

    // 4. CREATE FACULTY ACCOUNT
    if (action === "CREATE_FACULTY") {
      const schema = z.object({
        name: z.string().trim().min(2, "Faculty name is required"),
        email: z.string().email("Valid email is required"),
        password: z.string().min(6, "Password must be at least 6 characters"),
        departmentId: z.string().optional(),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      }

      const hashedPassword = await hashPassword(parsed.data.password);
      const faculty = await prisma.user.create({
        data: {
          name: parsed.data.name,
          email: parsed.data.email.trim().toLowerCase(),
          password: hashedPassword,
          role: "FACULTY",
          departmentId: parsed.data.departmentId || null,
        },
        select: { id: true, name: true, email: true, role: true },
      });
      return NextResponse.json({ message: "Faculty account created", faculty }, { status: 201 });
    }

    // 5. ASSIGN (OR REASSIGN) FACULTY TO AN EXISTING COURSE
    if (action === "ASSIGN_FACULTY") {
      const schema = z.object({
        courseId: z.string().min(1, "Select a course"),
        facultyId: z.string().nullable(),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      }

      const updated = await prisma.course.update({
        where: { id: parsed.data.courseId },
        data: { facultyId: parsed.data.facultyId || null },
      });
      return NextResponse.json({ message: "Faculty updated", course: updated });
    }

    // 6. ENROLL A STUDENT INTO A COURSE
    if (action === "ENROLL_STUDENT") {
      const schema = z.object({
        studentId: z.string().min(1, "Select a student"),
        courseId: z.string().min(1, "Select a course"),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      }

      const enrollment = await prisma.enrollment.create({
        data: {
          studentId: parsed.data.studentId,
          courseId: parsed.data.courseId,
        },
      });
      return NextResponse.json({ message: "Student enrolled", enrollment }, { status: 201 });
    }

    return NextResponse.json({ error: "Unknown admin action" }, { status: 400 });
  } catch (error) {
    // Handle duplicate records cleanly (e.g., duplicate course code or already enrolled)
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "This record already exists (duplicate code, email, or enrollment)." },
        { status: 409 }
      );
    }

    console.error("Admin POST error:", error);
    return NextResponse.json(
      { error: "Something went wrong processing the request" },
      { status: 500 }
    );
  }
}