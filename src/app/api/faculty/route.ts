// src/app/api/faculty/route.ts
// Backend API for Faculty: Materials, Assignments, Grading, Attendance, and Timed Quizzes.

import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

async function requireFaculty() {
  const user = await getCurrentUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (user.role !== "FACULTY") {
    return { error: NextResponse.json({ error: "Faculty access required" }, { status: 403 }) };
  }
  return { user };
}

// GET /api/faculty -> Fetch all courses assigned to this faculty member
export async function GET() {
  const auth = await requireFaculty();
  if (auth.error) return auth.error;

  try {
    const courses = await prisma.course.findMany({
      where: { facultyId: auth.user.userId },
      orderBy: { code: "asc" },
      include: {
        department: { select: { code: true, name: true } },
        semester: { select: { name: true } },
        enrollments: {
          include: { student: { select: { id: true, name: true, email: true } } },
        },
        materials: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] },
        assignments: {
          orderBy: { createdAt: "desc" },
          include: {
            submissions: {
              include: { student: { select: { id: true, name: true, email: true } } },
            },
          },
        },
        attendanceRecords: {
          orderBy: { date: "desc" },
          include: { student: { select: { id: true, name: true } } },
        },
        quizzes: {
          orderBy: { createdAt: "desc" },
          include: {
            questions: true,
            attempts: {
              orderBy: { submittedAt: "desc" },
              include: { student: { select: { id: true, name: true } } },
            },
          },
        },
      },
    });

    return NextResponse.json({ courses });
  } catch (error) {
    console.error("Faculty GET error:", error);
    return NextResponse.json({ error: "Failed to load faculty courses" }, { status: 500 });
  }
}

// POST /api/faculty -> Handle all Faculty creation & grading actions
export async function POST(request: Request) {
  const auth = await requireFaculty();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const { action } = body;

    // Helper to ensure faculty owns the course they are editing
    async function verifyCourseOwner(courseId: string) {
      const course = await prisma.course.findFirst({
        where: { id: courseId, facultyId: auth.user!.userId },
      });
      return Boolean(course);
    }

    // 1. ADD STUDY MATERIAL
    if (action === "ADD_MATERIAL") {
      const schema = z.object({
        courseId: z.string().min(1),
        title: z.string().trim().min(2),
        description: z.string().trim().optional(),
        type: z.enum(["PDF", "PPT", "VIDEO", "NOTES"]),
        fileUrl: z.string().trim().min(3),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      }
      if (!(await verifyCourseOwner(parsed.data.courseId))) {
        return NextResponse.json({ error: "Not assigned to this course" }, { status: 403 });
      }

      const count = await prisma.learningMaterial.count({
        where: { courseId: parsed.data.courseId },
      });

      const material = await prisma.learningMaterial.create({
        data: {
          courseId: parsed.data.courseId,
          title: parsed.data.title,
          description: parsed.data.description || null,
          type: parsed.data.type,
          fileUrl: parsed.data.fileUrl,
          order: count + 1,
        },
      });
      return NextResponse.json({ message: "Material added", material }, { status: 201 });
    }

    // 2. CREATE ASSIGNMENT
    if (action === "CREATE_ASSIGNMENT") {
      const schema = z.object({
        courseId: z.string().min(1),
        title: z.string().trim().min(2),
        description: z.string().trim().min(2),
        dueDate: z.string().min(1),
        maxMarks: z.coerce.number().int().min(1).max(500),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      }
      if (!(await verifyCourseOwner(parsed.data.courseId))) {
        return NextResponse.json({ error: "Not assigned to this course" }, { status: 403 });
      }

      const assignment = await prisma.assignment.create({
        data: {
          courseId: parsed.data.courseId,
          title: parsed.data.title,
          description: parsed.data.description,
          dueDate: new Date(parsed.data.dueDate),
          maxMarks: parsed.data.maxMarks,
        },
      });
      return NextResponse.json({ message: "Assignment created", assignment }, { status: 201 });
    }

    // 3. GRADE STUDENT SUBMISSION
    if (action === "GRADE_SUBMISSION") {
      const schema = z.object({
        submissionId: z.string().min(1),
        marks: z.coerce.number().int().min(0),
        feedback: z.string().trim().optional(),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      }

      const existing = await prisma.submission.findUnique({
        where: { id: parsed.data.submissionId },
        include: { assignment: { include: { course: true } } },
      });
      if (!existing || existing.assignment.course.facultyId !== auth.user.userId) {
        return NextResponse.json({ error: "Submission not found" }, { status: 404 });
      }

      const graded = await prisma.submission.update({
        where: { id: parsed.data.submissionId },
        data: {
          marks: parsed.data.marks,
          feedback: parsed.data.feedback || null,
        },
      });
      return NextResponse.json({ message: "Grade saved", submission: graded });
    }

    // 4. MARK ATTENDANCE (for all students on a chosen date)
    if (action === "MARK_ATTENDANCE") {
      const schema = z.object({
        courseId: z.string().min(1),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
        records: z.array(
          z.object({
            studentId: z.string().min(1),
            status: z.enum(["PRESENT", "ABSENT"]),
          })
        ),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      }
      if (!(await verifyCourseOwner(parsed.data.courseId))) {
        return NextResponse.json({ error: "Not assigned to this course" }, { status: 403 });
      }

      // Upsert each student's attendance for that date
      await Promise.all(
        parsed.data.records.map((rec) =>
          prisma.attendance.upsert({
            where: {
              courseId_studentId_date: {
                courseId: parsed.data.courseId,
                studentId: rec.studentId,
                date: parsed.data.date,
              },
            },
            update: { status: rec.status },
            create: {
              courseId: parsed.data.courseId,
              studentId: rec.studentId,
              date: parsed.data.date,
              status: rec.status,
            },
          })
        )
      );
      return NextResponse.json({ message: `Attendance saved for ${parsed.data.date}` });
    }

    // 5. CREATE TIMED QUIZ WITH MCQs
    if (action === "CREATE_QUIZ") {
      const schema = z.object({
        courseId: z.string().min(1),
        title: z.string().trim().min(2),
        description: z.string().trim().optional(),
        durationMinutes: z.coerce.number().int().min(1).max(180),
        questions: z
          .array(
            z.object({
              text: z.string().trim().min(2),
              optionA: z.string().trim().min(1),
              optionB: z.string().trim().min(1),
              optionC: z.string().trim().min(1),
              optionD: z.string().trim().min(1),
              correctOption: z.enum(["A", "B", "C", "D"]),
              marks: z.coerce.number().int().min(1).default(1),
            })
          )
          .min(1, "Add at least one question"),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      }
      if (!(await verifyCourseOwner(parsed.data.courseId))) {
        return NextResponse.json({ error: "Not assigned to this course" }, { status: 403 });
      }

      const quiz = await prisma.quiz.create({
        data: {
          courseId: parsed.data.courseId,
          title: parsed.data.title,
          description: parsed.data.description || null,
          durationMinutes: parsed.data.durationMinutes,
          questions: { create: parsed.data.questions },
        },
      });
      return NextResponse.json({ message: "Quiz created", quiz }, { status: 201 });
    }

    return NextResponse.json({ error: "Unknown faculty action" }, { status: 400 });
  } catch (error) {
    console.error("Faculty POST error:", error);
    return NextResponse.json({ error: "Failed to process faculty request" }, { status: 500 });
  }
}