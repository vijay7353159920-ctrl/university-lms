// src/app/dashboard/admin/page.tsx
// Admin Dashboard: Manage Departments, Semesters, Faculty, Courses, and Enrollments.

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, BookOpen, Users, GraduationCap, Plus } from "lucide-react";

interface Department {
  id: string;
  name: string;
  code: string;
  _count: { semesters: number; courses: number; users: number };
}
interface Semester {
  id: string;
  name: string;
  number: number;
  departmentId: string;
  department: { id: string; name: string; code: string };
}
interface Faculty {
  id: string;
  name: string;
  email: string;
  department: { id: string; name: string; code: string } | null;
}
interface Student {
  id: string;
  name: string;
  email: string;
  enrollments: { courseId: string }[];
}
interface Course {
  id: string;
  code: string;
  title: string;
  department: { id: string; name: string; code: string };
  semester: { id: string; name: string; number: number };
  faculty: { id: string; name: string; email: string } | null;
  _count: { enrollments: number };
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [departments, setDepartments] = useState<Department[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [facultyList, setFacultyList] = useState<Faculty[]>([]);
  const [studentList, setStudentList] = useState<Student[]>([]);

  // Form states
  const [deptName, setDeptName] = useState("");
  const [deptCode, setDeptCode] = useState("");

  const [semDeptId, setSemDeptId] = useState("");
  const [semNumber, setSemNumber] = useState("1");

  const [facName, setFacName] = useState("");
  const [facEmail, setFacEmail] = useState("");
  const [facPassword, setFacPassword] = useState("password123");
  const [facDeptId, setFacDeptId] = useState("");

  const [courseCode, setCourseCode] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [courseDeptId, setCourseDeptId] = useState("");
  const [courseSemId, setCourseSemId] = useState("");
  const [courseFacId, setCourseFacId] = useState("");

  const [enrollStudentId, setEnrollStudentId] = useState("");
  const [enrollCourseId, setEnrollCourseId] = useState("");

  async function loadData() {
    try {
      const res = await fetch("/api/admin");
      if (res.status === 401 || res.status === 403) {
        router.push("/");
        return;
      }
      const data = await res.json();
      setDepartments(data.departments || []);
      setSemesters(data.semesters || []);
      setCourses(data.courses || []);
      setFacultyList(data.facultyList || []);
      setStudentList(data.studentList || []);
    } catch {
      setError("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Generic helper to send any Admin POST action
  async function postAdmin(payload: Record<string, unknown>, onSuccess?: () => void) {
    setError("");
    setMessage("");
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Action failed");
      return;
    }
    setMessage(data.message || "Saved successfully");
    onSuccess?.();
    await loadData();
  }

  // Filter semesters dropdown to match selected department in Course form
  const filteredSemesters = semesters.filter((s) => s.departmentId === courseDeptId);

  if (loading) {
    return <p className="text-slate-600">Loading Admin Dashboard...</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="text-sm text-slate-500">
          Manage departments, semesters, courses, faculty assignments, and student enrollments.
        </p>
      </div>

      {/* Feedback Banners */}
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-3">
          <Building2 className="w-8 h-8 text-purple-600" />
          <div>
            <p className="text-2xl font-bold text-slate-900">{departments.length}</p>
            <p className="text-xs text-slate-500">Departments</p>
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-3">
          <BookOpen className="w-8 h-8 text-indigo-600" />
          <div>
            <p className="text-2xl font-bold text-slate-900">{courses.length}</p>
            <p className="text-xs text-slate-500">Courses</p>
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-3">
          <GraduationCap className="w-8 h-8 text-blue-600" />
          <div>
            <p className="text-2xl font-bold text-slate-900">{facultyList.length}</p>
            <p className="text-xs text-slate-500">Faculty</p>
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-3">
          <Users className="w-8 h-8 text-emerald-600" />
          <div>
            <p className="text-2xl font-bold text-slate-900">{studentList.length}</p>
            <p className="text-xs text-slate-500">Students</p>
          </div>
        </div>
      </div>

      {/* Creation Forms Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 1. Create Department */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            postAdmin({ action: "CREATE_DEPARTMENT", name: deptName, code: deptCode }, () => {
              setDeptName("");
              setDeptCode("");
            });
          }}
          className="bg-white p-5 rounded-xl border border-slate-200 space-y-3"
        >
          <h2 className="font-bold text-slate-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-indigo-600" /> Add Department
          </h2>
          <input
            required
            placeholder="Department Name (e.g. Computer Science)"
            value={deptName}
            onChange={(e) => setDeptName(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
          />
          <input
            required
            placeholder="Short Code (e.g. CSE)"
            value={deptCode}
            onChange={(e) => setDeptCode(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
          />
          <button className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold cursor-pointer">
            Create Department
          </button>
        </form>

        {/* 2. Create Semester */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            postAdmin(
              { action: "CREATE_SEMESTER", departmentId: semDeptId, number: Number(semNumber) },
              () => setSemNumber("1")
            );
          }}
          className="bg-white p-5 rounded-xl border border-slate-200 space-y-3"
        >
          <h2 className="font-bold text-slate-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-indigo-600" /> Add Semester
          </h2>
          <select
            required
            value={semDeptId}
            onChange={(e) => setSemDeptId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
          >
            <option value="">Select Department</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} - {d.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={10}
            required
            placeholder="Semester Number (1-10)"
            value={semNumber}
            onChange={(e) => setSemNumber(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
          />
          <button className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold cursor-pointer">
            Create Semester
          </button>
        </form>

        {/* 3. Create Course */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            postAdmin(
              {
                action: "CREATE_COURSE",
                code: courseCode,
                title: courseTitle,
                departmentId: courseDeptId,
                semesterId: courseSemId,
                facultyId: courseFacId || undefined,
              },
              () => {
                setCourseCode("");
                setCourseTitle("");
              }
            );
          }}
          className="bg-white p-5 rounded-xl border border-slate-200 space-y-3"
        >
          <h2 className="font-bold text-slate-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-indigo-600" /> Create Course
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              placeholder="Code (e.g. MCA302)"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
            />
            <input
              required
              placeholder="Course Title"
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              required
              value={courseDeptId}
              onChange={(e) => {
                setCourseDeptId(e.target.value);
                setCourseSemId("");
              }}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
            >
              <option value="">Select Department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code}
                </option>
              ))}
            </select>
            <select
              required
              value={courseSemId}
              onChange={(e) => setCourseSemId(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
            >
              <option value="">Select Semester</option>
              {filteredSemesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <select
            value={courseFacId}
            onChange={(e) => setCourseFacId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
          >
            <option value="">Assign Faculty (Optional)</option>
            {facultyList.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.email})
              </option>
            ))}
          </select>
          <button className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold cursor-pointer">
            Create Course
          </button>
        </form>

        {/* 4. Add Faculty + Enroll Student */}
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postAdmin(
                {
                  action: "CREATE_FACULTY",
                  name: facName,
                  email: facEmail,
                  password: facPassword,
                  departmentId: facDeptId || undefined,
                },
                () => {
                  setFacName("");
                  setFacEmail("");
                }
              );
            }}
            className="bg-white p-5 rounded-xl border border-slate-200 space-y-3"
          >
            <h2 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-indigo-600" /> Add Faculty Member
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="Faculty Name"
                value={facName}
                onChange={(e) => setFacName(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={facEmail}
                onChange={(e) => setFacEmail(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="password"
                required
                minLength={6}
                placeholder="Temp Password"
                value={facPassword}
                onChange={(e) => setFacPassword(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              />
              <select
                value={facDeptId}
                onChange={(e) => setFacDeptId(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              >
                <option value="">Department (Optional)</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code}
                  </option>
                ))}
              </select>
            </div>
            <button className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold cursor-pointer">
              Add Faculty
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              postAdmin({
                action: "ENROLL_STUDENT",
                studentId: enrollStudentId,
                courseId: enrollCourseId,
              });
            }}
            className="bg-white p-5 rounded-xl border border-slate-200 space-y-3"
          >
            <h2 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-emerald-600" /> Enroll Student in Course
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <select
                required
                value={enrollStudentId}
                onChange={(e) => setEnrollStudentId(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              >
                <option value="">Select Student</option>
                {studentList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                required
                value={enrollCourseId}
                onChange={(e) => setEnrollCourseId(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              >
                <option value="">Select Course</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} - {c.title}
                  </option>
                ))}
              </select>
            </div>
            <button className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold cursor-pointer">
              Enroll Student
            </button>
          </form>
        </div>
      </div>

      {/* Courses Table with Live Faculty Assignment */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h2 className="font-bold text-slate-900">All Courses & Faculty Assignment</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Dept / Sem</th>
                <th className="px-4 py-3">Students</th>
                <th className="px-4 py-3">Assigned Faculty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {courses.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {c.code} — {c.title}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {c.department.code} / {c.semester.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c._count.enrollments}</td>
                  <td className="px-4 py-3">
                    <select
                      value={c.faculty?.id || ""}
                      onChange={(e) =>
                        postAdmin({
                          action: "ASSIGN_FACULTY",
                          courseId: c.id,
                          facultyId: e.target.value || null,
                        })
                      }
                      className="px-2 py-1 border border-slate-300 rounded-md text-xs text-slate-900"
                    >
                      <option value="">-- Unassigned --</option>
                      {facultyList.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}