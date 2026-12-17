// src/app/dashboard/faculty/page.tsx
// Faculty Dashboard: Manage Materials, Assignments & Grading, Attendance, and Quizzes.

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, FileText, Calendar, ClipboardCheck, ExternalLink, Plus } from "lucide-react";

interface CourseData {
  id: string;
  code: string;
  title: string;
  department: { code: string; name: string };
  semester: { name: string };
  enrollments: { student: { id: string; name: string; email: string } }[];
  materials: {
    id: string;
    title: string;
    description: string | null;
    type: string;
    fileUrl: string;
  }[];
  assignments: {
    id: string;
    title: string;
    description: string;
    dueDate: string;
    maxMarks: number;
    submissions: {
      id: string;
      fileUrl: string;
      notes: string | null;
      marks: number | null;
      feedback: string | null;
      student: { id: string; name: string; email: string };
    }[];
  }[];
  attendanceRecords: {
    id: string;
    date: string;
    status: "PRESENT" | "ABSENT";
    student: { id: string; name: string };
  }[];
  quizzes: {
    id: string;
    title: string;
    durationMinutes: number;
    questions: { id: string }[];
    attempts: {
      id: string;
      score: number;
      totalMarks: number;
      student: { id: string; name: string };
    }[];
  }[];
}

export default function FacultyDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<CourseData[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [tab, setTab] = useState<"materials" | "assignments" | "attendance" | "quizzes">("materials");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Material form
  const [matTitle, setMatTitle] = useState("");
  const [matType, setMatType] = useState<"PDF" | "PPT" | "VIDEO" | "NOTES">("PDF");
  const [matUrl, setMatUrl] = useState("");
  const [matDesc, setMatDesc] = useState("");

  // Assignment form & grading map
  const [asgTitle, setAsgTitle] = useState("");
  const [asgDesc, setAsgDesc] = useState("");
  const [asgDue, setAsgDue] = useState("");
  const [asgMarks, setAsgMarks] = useState("50");
  const [gradeInputs, setGradeInputs] = useState<Record<string, { marks: string; feedback: string }>>({});

  // Attendance form
  const [attDate, setAttDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [attMap, setAttMap] = useState<Record<string, "PRESENT" | "ABSENT">>({});

  // Quiz form
  const [quizTitle, setQuizTitle] = useState("");
  const [quizDuration, setQuizDuration] = useState("10");
  const [questions, setQuestions] = useState([
    { text: "", optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "A" as "A" | "B" | "C" | "D", marks: 1 },
  ]);

  async function loadCourses() {
    try {
      const res = await fetch("/api/faculty");
      if (res.status === 401 || res.status === 403) {
        router.push("/");
        return;
      }
      const data = await res.json();
      const list: CourseData[] = data.courses || [];
      setCourses(list);
      if (list.length > 0 && !selectedCourseId) {
        setSelectedCourseId(list[0].id);
      }
    } catch {
      setError("Failed to load courses");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCourses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const course = courses.find((c) => c.id === selectedCourseId);

  // Initialize default PRESENT status for enrolled students when course changes
  useEffect(() => {
    if (!course) return;
    const defaults: Record<string, "PRESENT" | "ABSENT"> = {};
    course.enrollments.forEach((e) => {
      defaults[e.student.id] = "PRESENT";
    });
    setAttMap(defaults);
  }, [course?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function postFaculty(payload: Record<string, unknown>, onSuccess?: () => void) {
    setError("");
    setMessage("");
    const res = await fetch("/api/faculty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Action failed");
      return;
    }
    setMessage(data.message || "Saved!");
    onSuccess?.();
    await loadCourses();
  }

  if (loading) return <p className="text-slate-600">Loading Faculty Dashboard...</p>;

  if (courses.length === 0) {
    return (
      <div className="bg-white p-8 rounded-xl border border-slate-200 text-center">
        <h1 className="text-xl font-bold text-slate-900">No Courses Assigned Yet</h1>
        <p className="text-sm text-slate-500 mt-1">
          Ask an Admin to assign you to a course in the Admin Dashboard.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Course Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Faculty Dashboard</h1>
          <p className="text-sm text-slate-500">
            Manage content, grade submissions, mark attendance, and run quizzes.
          </p>
        </div>

        <select
          value={selectedCourseId}
          onChange={(e) => setSelectedCourseId(e.target.value)}
          className="px-4 py-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-900 text-sm"
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.title} ({c.enrollments.length} students)
            </option>
          ))}
        </select>
      </div>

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

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: "materials", label: "Study Materials", icon: BookOpen },
          { id: "assignments", label: "Assignments & Grading", icon: FileText },
          { id: "attendance", label: "Attendance", icon: Calendar },
          { id: "quizzes", label: "Timed Quizzes", icon: ClipboardCheck },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer transition ${
                active
                  ? "bg-indigo-600 text-white"
                  : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {course && tab === "materials" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postFaculty(
                {
                  action: "ADD_MATERIAL",
                  courseId: course.id,
                  title: matTitle,
                  type: matType,
                  fileUrl: matUrl,
                  description: matDesc,
                },
                () => {
                  setMatTitle("");
                  setMatUrl("");
                  setMatDesc("");
                }
              );
            }}
            className="bg-white p-5 rounded-xl border border-slate-200 space-y-3 h-fit"
          >
            <h2 className="font-bold text-slate-900">Upload Study Material</h2>
            <input
              required
              placeholder="Title (e.g. Unit 3 Slides)"
              value={matTitle}
              onChange={(e) => setMatTitle(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
            />
            <select
              value={matType}
              onChange={(e) => setMatType(e.target.value as typeof matType)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
            >
              <option value="PDF">PDF Document</option>
              <option value="PPT">PPT Slides</option>
              <option value="VIDEO">Video Link</option>
              <option value="NOTES">Text Notes</option>
            </select>
            <input
              required
              placeholder="File or Video URL (https://...)"
              value={matUrl}
              onChange={(e) => setMatUrl(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
            />
            <textarea
              placeholder="Short description (optional)"
              value={matDesc}
              onChange={(e) => setMatDesc(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              rows={2}
            />
            <button className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold cursor-pointer">
              Add Material
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {course.materials.map((m) => (
              <div
                key={m.id}
                className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4"
              >
                <div>
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                    {m.type}
                  </span>
                  <h3 className="font-semibold text-slate-900 mt-1">{m.title}</h3>
                  {m.description && <p className="text-xs text-slate-500">{m.description}</p>}
                </div>
                <a
                  href={m.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline shrink-0"
                >
                  Open <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {course && tab === "assignments" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postFaculty(
                {
                  action: "CREATE_ASSIGNMENT",
                  courseId: course.id,
                  title: asgTitle,
                  description: asgDesc,
                  dueDate: asgDue,
                  maxMarks: Number(asgMarks),
                },
                () => {
                  setAsgTitle("");
                  setAsgDesc("");
                  setAsgDue("");
                }
              );
            }}
            className="bg-white p-5 rounded-xl border border-slate-200 space-y-3 h-fit"
          >
            <h2 className="font-bold text-slate-900">Post New Assignment</h2>
            <input
              required
              placeholder="Assignment Title"
              value={asgTitle}
              onChange={(e) => setAsgTitle(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
            />
            <textarea
              required
              placeholder="Instructions..."
              value={asgDesc}
              onChange={(e) => setAsgDesc(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              rows={3}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                required
                value={asgDue}
                onChange={(e) => setAsgDue(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              />
              <input
                type="number"
                min={1}
                required
                placeholder="Max Marks"
                value={asgMarks}
                onChange={(e) => setAsgMarks(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              />
            </div>
            <button className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold cursor-pointer">
              Create Assignment
            </button>
          </form>

          <div className="lg:col-span-2 space-y-4">
            {course.assignments.map((a) => (
              <div key={a.id} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-slate-900">{a.title}</h3>
                    <p className="text-sm text-slate-600">{a.description}</p>
                  </div>
                  <span className="text-xs font-semibold text-slate-500">
                    Due: {new Date(a.dueDate).toLocaleDateString()} | Max: {a.maxMarks}
                  </span>
                </div>

                <div className="border-t border-slate-100 pt-3 space-y-2">
                  <p className="text-xs font-bold uppercase text-slate-500">
                    Student Submissions ({a.submissions.length})
                  </p>
                  {a.submissions.length === 0 ? (
                    <p className="text-xs text-slate-400">No submissions yet.</p>
                  ) : (
                    a.submissions.map((sub) => {
                      const draft = gradeInputs[sub.id] ?? {
                        marks: sub.marks !== null ? String(sub.marks) : "",
                        feedback: sub.feedback || "",
                      };
                      return (
                        <div
                          key={sub.id}
                          className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2"
                        >
                          <div className="flex justify-between text-sm">
                            <span className="font-semibold text-slate-900">{sub.student.name}</span>
                            <a
                              href={sub.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-indigo-600 hover:underline text-xs font-medium"
                            >
                              View Submission
                            </a>
                          </div>
                          {sub.notes && <p className="text-xs text-slate-600">Note: {sub.notes}</p>}
                          <div className="flex flex-wrap gap-2">
                            <input
                              type="number"
                              min={0}
                              max={a.maxMarks}
                              placeholder={`Marks / ${a.maxMarks}`}
                              value={draft.marks}
                              onChange={(e) =>
                                setGradeInputs({
                                  ...gradeInputs,
                                  [sub.id]: { ...draft, marks: e.target.value },
                                })
                              }
                              className="w-28 px-2 py-1 border border-slate-300 rounded text-xs text-slate-900 bg-white"
                            />
                            <input
                              placeholder="Written feedback"
                              value={draft.feedback}
                              onChange={(e) =>
                                setGradeInputs({
                                  ...gradeInputs,
                                  [sub.id]: { ...draft, feedback: e.target.value },
                                })
                              }
                              className="flex-1 px-2 py-1 border border-slate-300 rounded text-xs text-slate-900 bg-white"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                postFaculty({
                                  action: "GRADE_SUBMISSION",
                                  submissionId: sub.id,
                                  marks: Number(draft.marks),
                                  feedback: draft.feedback,
                                })
                              }
                              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold cursor-pointer"
                            >
                              Save Grade
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {course && tab === "attendance" && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-slate-900">Mark Daily Attendance</h2>
            <input
              type="date"
              value={attDate}
              onChange={(e) => setAttDate(e.target.value)}
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm text-slate-900"
            />
          </div>

          {course.enrollments.length === 0 ? (
            <p className="text-sm text-slate-500">No students enrolled in this course yet.</p>
          ) : (
            <>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {course.enrollments.map(({ student }) => {
                  const status = attMap[student.id] || "PRESENT";
                  return (
                    <div
                      key={student.id}
                      className="p-3 flex items-center justify-between text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-900">{student.name}</p>
                        <p className="text-xs text-slate-500">{student.email}</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setAttMap({ ...attMap, [student.id]: "PRESENT" })}
                          className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                            status === "PRESENT"
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          Present
                        </button>
                        <button
                          type="button"
                          onClick={() => setAttMap({ ...attMap, [student.id]: "ABSENT" })}
                          className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                            status === "ABSENT"
                              ? "bg-red-600 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          Absent
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                onClick={() =>
                  postFaculty({
                    action: "MARK_ATTENDANCE",
                    courseId: course.id,
                    date: attDate,
                    records: course.enrollments.map(({ student }) => ({
                      studentId: student.id,
                      status: attMap[student.id] || "PRESENT",
                    })),
                  })
                }
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold cursor-pointer"
              >
                Save Attendance for {attDate}
              </button>
            </>
          )}
        </div>
      )}

      {course && tab === "quizzes" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postFaculty(
                {
                  action: "CREATE_QUIZ",
                  courseId: course.id,
                  title: quizTitle,
                  durationMinutes: Number(quizDuration),
                  questions,
                },
                () => {
                  setQuizTitle("");
                  setQuestions([
                    { text: "", optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "A", marks: 1 },
                  ]);
                }
              );
            }}
            className="bg-white p-5 rounded-xl border border-slate-200 space-y-4"
          >
            <h2 className="font-bold text-slate-900">Create Timed MCQ Quiz</h2>
            <div className="grid grid-cols-3 gap-2">
              <input
                required
                placeholder="Quiz Title"
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              />
              <input
                type="number"
                min={1}
                required
                placeholder="Mins"
                value={quizDuration}
                onChange={(e) => setQuizDuration(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              />
            </div>

            {questions.map((q, idx) => (
              <div key={idx} className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                <p className="text-xs font-bold text-slate-600">Question {idx + 1}</p>
                <input
                  required
                  placeholder="Question text"
                  value={q.text}
                  onChange={(e) => {
                    const copy = [...questions];
                    copy[idx].text = e.target.value;
                    setQuestions(copy);
                  }}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm bg-white text-slate-900"
                />
                <div className="grid grid-cols-2 gap-2">
                  {(["optionA", "optionB", "optionC", "optionD"] as const).map((field, i) => (
                    <input
                      key={field}
                      required
                      placeholder={`Option ${["A", "B", "C", "D"][i]}`}
                      value={q[field]}
                      onChange={(e) => {
                        const copy = [...questions];
                        copy[idx][field] = e.target.value;
                        setQuestions(copy);
                      }}
                      className="px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white text-slate-900"
                    />
                  ))}
                </div>
                <select
                  value={q.correctOption}
                  onChange={(e) => {
                    const copy = [...questions];
                    copy[idx].correctOption = e.target.value as "A" | "B" | "C" | "D";
                    setQuestions(copy);
                  }}
                  className="px-2.5 py-1 border border-slate-300 rounded text-xs bg-white text-slate-900"
                >
                  <option value="A">Correct Answer: A</option>
                  <option value="B">Correct Answer: B</option>
                  <option value="C">Correct Answer: C</option>
                  <option value="D">Correct Answer: D</option>
                </select>
              </div>
            ))}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setQuestions([
                    ...questions,
                    { text: "", optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "A", marks: 1 },
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Question
              </button>
              <button className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold cursor-pointer">
                Publish Quiz
              </button>
            </div>
          </form>

          <div className="space-y-4">
            {course.quizzes.map((qz) => (
              <div key={qz.id} className="bg-white p-5 rounded-xl border border-slate-200 space-y-2">
                <div className="flex justify-between">
                  <h3 className="font-bold text-slate-900">{qz.title}</h3>
                  <span className="text-xs text-slate-500">
                    {qz.durationMinutes} min • {qz.questions.length} Qs
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-500">
                  Student Attempts ({qz.attempts.length}):
                </p>
                {qz.attempts.map((at) => (
                  <div key={at.id} className="flex justify-between text-xs bg-slate-50 p-2 rounded">
                    <span className="text-slate-800">{at.student.name}</span>
                    <span className="font-bold text-indigo-700">
                      {at.score} / {at.totalMarks}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}