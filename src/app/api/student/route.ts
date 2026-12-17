// src/app/api/student/route.ts
// Backend API for Student: Enrollments, Progress Tracking, Submissions, Attendance, and Auto-Graded Quizzes.

import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

async function requireStudent() {
  const user = await getCurrentUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (user.role !== "STUDENT") {
    return { error: NextResponse.json({ error: "Student access required" }, { status: 403 }) };
  }
  return { user };
}

// GET /api/student -> Fetch enrolled courses (with progress, submissions, attendance, quizzes) + available courses
export async function GET() {
  const auth = await requireStudent();
  if (auth.error) return auth.error;
  const studentId = auth.user.userId;

  try {
    const enrollments = await prisma.enrollment.findMany({
      where: { studentId },
      include: {
        course: {
          include: {
            department: { select: { code: true, name: true } },
            semester: { select: { name: true } },
            faculty: { select: { name: true, email: true } },
            materials: {
              orderBy: [{ order: "asc" }, { createdAt: "asc" }],
              include: { progress: { where: { studentId } } },
            },
            assignments: {
              orderBy: { dueDate: "asc" },
              include: { submissions: { where: { studentId } } },
            },
            attendanceRecords: {
              where: { studentId },
              orderBy: { date: "desc" },
            },
            quizzes: {
              orderBy: { createdAt: "desc" },
              include: {
                // Security: Never send correctOption to the student's browser!
                questions: {
                  select: {
                    id: true,
                    text: true,
                    optionA: true,
                    optionB: true,
                    optionC: true,
                    optionD: true,
                    marks: true,
                  },
                },
                attempts: {
                  where: { studentId },
                  orderBy: { submittedAt: "desc" },
                },
              },
            },
          },
        },
      },
    });

    const enrolledIds = enrollments.map((e) => e.courseId);

    // Also fetch courses not yet enrolled in so new students can enroll in 1 click
    const availableCourses = await prisma.course.findMany({
      where: { id: { notIn: enrolledIds } },
      include: {
        department: { select: { code: true } },
        semester: { select: { name: true } },
        faculty: { select: { name: true } },
      },
    });

    return NextResponse.json({
      enrolledCourses: enrollments.map((e) => e.course),
      availableCourses,
    });
  } catch (error) {
    console.error("Student GET error:", error);
    return NextResponse.json({ error: "Failed to load student data" }, { status: 500 });
  }
}

// POST /api/student -> Enroll, Toggle Lesson Progress, Submit Assignment, or Submit Timed Quiz
export async function POST(request: Request) {
  const auth = await requireStudent();
  if (auth.error) return auth.error;
  const studentId = auth.user.userId;

  try {
    const body = await request.json();
    const { action } = body;

    // 1. SELF-ENROLL IN COURSE
    if (action === "ENROLL_COURSE") {
      const schema = z.object({ courseId: z.string().min(1) });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid course" }, { status: 400 });
      }

      await prisma.enrollment.upsert({
        where: { studentId_courseId: { studentId, courseId: parsed.data.courseId } },
        update: {},
        create: { studentId, courseId: parsed.data.courseId },
      });
      return NextResponse.json({ message: "Enrolled successfully!" });
    }

    // 2. MARK LESSON COMPLETE / INCOMPLETE
    if (action === "TOGGLE_PROGRESS") {
      const schema = z.object({
        materialId: z.string().min(1),
        completed: z.boolean(),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid material" }, { status: 400 });
      }

      await prisma.lessonProgress.upsert({
        where: { studentId_materialId: { studentId, materialId: parsed.data.materialId } },
        update: { completed: parsed.data.completed },
        create: {
          studentId,
          materialId: parsed.data.materialId,
          completed: parsed.data.completed,
        },
      });
      return NextResponse.json({ message: "Progress updated" });
    }

    // 3. SUBMIT (OR RESUBMIT) ASSIGNMENT
    if (action === "SUBMIT_ASSIGNMENT") {
      const schema = z.object({
        assignmentId: z.string().min(1),
        fileUrl: z.string().trim().min(3, "Please provide a submission link or file URL"),
        notes: z.string().trim().optional(),
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      }

      await prisma.submission.upsert({
        where: {
          assignmentId_studentId: {
            assignmentId: parsed.data.assignmentId,
            studentId,
          },
        },
        update: {
          fileUrl: parsed.data.fileUrl,
          notes: parsed.data.notes || null,
          submittedAt: new Date(),
        },
        create: {
          assignmentId: parsed.data.assignmentId,
          studentId,
          fileUrl: parsed.data.fileUrl,
          notes: parsed.data.notes || null,
        },
      });
      return NextResponse.json({ message: "Assignment submitted!" });
    }

    // 4. AUTO-GRADE TIMED QUIZ ON SERVER
    if (action === "SUBMIT_QUIZ") {
      const schema = z.object({
        quizId: z.string().min(1),
        answers: z.record(z.string(), z.string()), // { questionId: "A" | "B" | "C" | "D" }
      });
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid quiz submission" }, { status: 400 });
      }

      const quiz = await prisma.quiz.findUnique({
        where: { id: parsed.data.quizId },
        include: { questions: true },
      });
      if (!quiz) {
        return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
      }

      // Calculate score securely on the server using correctOption from PostgreSQL
      let score = 0;
      let totalMarks = 0;
      for (const q of quiz.questions) {
        totalMarks += q.marks;
        if (parsed.data.answers[q.id] === q.correctOption) {
          score += q.marks;
        }
      }

      const attempt = await prisma.quizAttempt.create({
        data: {
          quizId: quiz.id,
          studentId,
          score,
          totalMarks,
        },
      });

      return NextResponse.json({
        message: `Quiz submitted! You scored ${score} / ${totalMarks}`,
        attempt,
      });
    }

    return NextResponse.json({ error: "Unknown student action" }, { status: 400 });
  } catch (error) {
    console.error("Student POST error:", error);
    return NextResponse.json({ error: "Failed to process student request" }, { status: 500 });
  }
}