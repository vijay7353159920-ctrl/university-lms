// prisma/seed.ts
// Populates PostgreSQL with starter test accounts and one sample course
// so you can test Admin, Faculty, and Student dashboards immediately.

import { PrismaClient, Role, MaterialType, AttendanceStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding University LMS database...");

  // 1. Hash one default password ("password123") for all demo accounts
  const hashedPassword = await bcrypt.hash("password123", 10);

  // 2. Create Department (upsert = update if exists, create if not)
  const department = await prisma.department.upsert({
    where: { code: "MCA" },
    update: {},
    create: {
      name: "Computer Applications",
      code: "MCA",
    },
  });

  // 3. Create Semester 3 under MCA
  const semester = await prisma.semester.upsert({
    where: {
      departmentId_number: {
        departmentId: department.id,
        number: 3,
      },
    },
    update: {},
    create: {
      name: "Semester 3",
      number: 3,
      departmentId: department.id,
    },
  });

  // 4. Create Demo Users (Admin, Faculty, Student)
  await prisma.user.upsert({
    where: { email: "admin@university.edu" },
    update: {},
    create: {
      name: "System Admin",
      email: "admin@university.edu",
      password: hashedPassword,
      role: Role.ADMIN,
    },
  });

  const faculty = await prisma.user.upsert({
    where: { email: "faculty@university.edu" },
    update: {},
    create: {
      name: "Prof. Ananya Rao",
      email: "faculty@university.edu",
      password: hashedPassword,
      role: Role.FACULTY,
      departmentId: department.id,
    },
  });

  const student = await prisma.user.upsert({
    where: { email: "student@university.edu" },
    update: {},
    create: {
      name: "Rahul Sharma",
      email: "student@university.edu",
      password: hashedPassword,
      role: Role.STUDENT,
      departmentId: department.id,
      semesterId: semester.id,
    },
  });

  // 5. Create Sample Course assigned to Prof. Ananya Rao
  const course = await prisma.course.upsert({
    where: { code: "MCA301" },
    update: {},
    create: {
      code: "MCA301",
      title: "Full-Stack Web Development",
      description: "Build modern full-stack web apps with Next.js, Tailwind CSS, and PostgreSQL.",
      departmentId: department.id,
      semesterId: semester.id,
      facultyId: faculty.id,
    },
  });

  // 6. Enroll the Demo Student in MCA301
  await prisma.enrollment.upsert({
    where: {
      studentId_courseId: {
        studentId: student.id,
        courseId: course.id,
      },
    },
    update: {},
    create: {
      studentId: student.id,
      courseId: course.id,
    },
  });

  // 7. Add Sample Study Materials (only if course has none yet)
  const existingMaterials = await prisma.learningMaterial.count({
    where: { courseId: course.id },
  });

  if (existingMaterials === 0) {
    await prisma.learningMaterial.createMany({
      data: [
        {
          title: "Unit 1: Next.js App Router & Server Components",
          description: "Core routing, layouts, and API routes overview.",
          type: MaterialType.PDF,
          fileUrl: "https://nextjs.org/docs/app",
          order: 1,
          courseId: course.id,
        },
        {
          title: "Unit 2: PostgreSQL & Prisma ORM Basics",
          description: "Relational schemas, migrations, and Prisma Client queries.",
          type: MaterialType.VIDEO,
          fileUrl: "https://www.prisma.io/docs",
          order: 2,
          courseId: course.id,
        },
      ],
    });
  }

  // 8. Add One Sample Assignment (due 7 days from today)
  const existingAssignments = await prisma.assignment.count({
    where: { courseId: course.id },
  });

  if (existingAssignments === 0) {
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 7);

    await prisma.assignment.create({
      data: {
        title: "Lab 1: Build a REST API with Next.js",
        description: "Create GET and POST API routes connected to PostgreSQL using Prisma.",
        dueDate,
        maxMarks: 50,
        courseId: course.id,
      },
    });
  }

  // 9. Add 4 Attendance Records (2 Present, 2 Absent = 50% so you can see the shortage alert)
  const sampleDates = [
    { date: "2026-11-10", status: AttendanceStatus.PRESENT },
    { date: "2026-11-12", status: AttendanceStatus.PRESENT },
    { date: "2026-11-14", status: AttendanceStatus.ABSENT },
    { date: "2026-11-16", status: AttendanceStatus.ABSENT },
  ];

  for (const record of sampleDates) {
    await prisma.attendance.upsert({
      where: {
        courseId_studentId_date: {
          courseId: course.id,
          studentId: student.id,
          date: record.date,
        },
      },
      update: {},
      create: {
        courseId: course.id,
        studentId: student.id,
        date: record.date,
        status: record.status,
      },
    });
  }

  // 10. Add One Sample Timed Quiz with 3 MCQs
  const existingQuizzes = await prisma.quiz.count({
    where: { courseId: course.id },
  });

  if (existingQuizzes === 0) {
    await prisma.quiz.create({
      data: {
        title: "Quiz 1: Next.js & Prisma Fundamentals",
        description: "Quick 5-minute check on backend routing and databases.",
        durationMinutes: 5,
        courseId: course.id,
        questions: {
          create: [
            {
              text: "Which file defines database tables in a Prisma project?",
              optionA: "package.json",
              optionB: "prisma/schema.prisma",
              optionC: "next.config.ts",
              optionD: "src/app/layout.tsx",
              correctOption: "B",
              marks: 1,
            },
            {
              text: "Which HTTP method is normally used to create a new database record?",
              optionA: "GET",
              optionB: "DELETE",
              optionC: "POST",
              optionD: "HEAD",
              correctOption: "C",
              marks: 1,
            },
            {
              text: "Why do we hash passwords with bcrypt before saving them?",
              optionA: "To make passwords shorter",
              optionB: "To protect user passwords if the database is exposed",
              optionC: "To speed up SQL queries",
              optionD: "Because PostgreSQL cannot store text",
              correctOption: "B",
              marks: 1,
            },
          ],
        },
      },
    });
  }

  console.log("Seed complete!");
  console.log("Demo Accounts (Password for all: password123):");
  console.log("  Admin   -> admin@university.edu");
  console.log("  Faculty -> faculty@university.edu");
  console.log("  Student -> student@university.edu");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });