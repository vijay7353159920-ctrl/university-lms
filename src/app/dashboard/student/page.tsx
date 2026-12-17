// src/app/dashboard/student/page.tsx
// Student Dashboard: Course Progress Bar, Study Materials, Assignments, Attendance (<75% alert), and Timed Quizzes.

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  FileText,
  Calendar,
  ClipboardCheck,
  CheckCircle2,
  Circle,
  AlertTriangle,
  Clock,
  ExternalLink,
  Send,
} from "lucide-react";

interface QuizQuestion {
  id: string;
  text: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  marks: number;
}

interface EnrolledCourse {
  id: string;
  code: string;
  title: string;
  department: { code: string; name: string };
  semester: { name: string };
  faculty: { name: string; email: string } | null;
  materials: {
    id: string;
    title: string;
    description: string | null;
    type: string;
    fileUrl: string;
    progress: { completed: boolean }[];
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
    }[];
  }[];
  attendanceRecords: {
    id: string;
    date: string;
    status: "PRESENT" | "ABSENT";
  }[];
  quizzes: {
    id: string;
    title: string;
    description: string | null;
    durationMinutes: number;
    questions: QuizQuestion[];
    attempts: { id: string; score: number; totalMarks: number; submittedAt: string }[];
  }[];
}

interface AvailableCourse {
  id: string;
  code: string;
  title: string;
  department: { code: string };
  semester: { name: string };
  faculty: { name: string } | null;
}

export default function StudentDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourse[]>([]);
  const [availableCourses, setAvailableCourses] = useState<AvailableCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [tab, setTab] = useState<"materials" | "assignments" | "attendance" | "quizzes">("materials");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Assignment submission drafts
  const [subInputs, setSubInputs] = useState<Record<string, { fileUrl: string; notes: string }>>({});

  // Active timed quiz state
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [shuffledQuestions, setShuffledQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);

  async function loadData() {
    try {
      const res = await fetch("/api/student");
      if (res.status === 401 || res.status === 403) {
        router.push("/");
        return;
      }
      const data = await res.json();
      const enrolled: EnrolledCourse[] = data.enrolledCourses || [];
      setEnrolledCourses(enrolled);
      setAvailableCourses(data.availableCourses || []);
      if (enrolled.length > 0 && !selectedCourseId) {
        setSelectedCourseId(enrolled[0].id);
      }
    } catch {
      setError("Failed to load student dashboard");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function postStudent(payload: Record<string, unknown>, onSuccess?: () => void) {
    setError("");
    setMessage("");
    const res = await fetch("/api/student", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Action failed");
      return;
    }
    setMessage(data.message || "Done!");
    onSuccess?.();
    await loadData();
  }

  // Countdown timer for active quiz (auto-submits at 0 seconds)
  useEffect(() => {
    if (!activeQuizId) return;
    if (secondsLeft <= 0) {
      const qId = activeQuizId;
      setActiveQuizId(null);
      postStudent({ action: "SUBMIT_QUIZ", quizId: qId, answers });
      return;
    }
    const timer = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuizId, secondsLeft]);

  function startQuiz(quiz: EnrolledCourse["quizzes"][number]) {
    // Randomize question order for each attempt
    const randomized = [...quiz.questions].sort(() => Math.random() - 0.5);
    setShuffledQuestions(randomized);
    setAnswers({});
    setSecondsLeft(quiz.durationMinutes * 60);
    setActiveQuizId(quiz.id);
  }

  const course = enrolledCourses.find((c) => c.id === selectedCourseId);

  // Calculate live Course Progress %
  const totalMaterials = course?.materials.length || 0;
  const completedMaterials =
    course?.materials.filter((m) => m.progress[0]?.completed).length || 0;
  const progressPct =
    totalMaterials > 0 ? Math.round((completedMaterials / totalMaterials) * 100) : 0;

  // Calculate live Attendance % and Shortage Flag (< 75%)
  const totalClasses = course?.attendanceRecords.length || 0;
  const presentCount =
    course?.attendanceRecords.filter((a) => a.status === "PRESENT").length || 0;
  const attendancePct =
    totalClasses > 0 ? Math.round((presentCount / totalClasses) * 100) : 100;
  const isAttendanceShortage = totalClasses > 0 && attendancePct < 75;

  if (loading) return <p className="text-slate-600">Loading Student Dashboard...</p>;

  return (
    <div className="space-y-6">
      {/* Header + Course Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Student Dashboard</h1>
          <p className="text-sm text-slate-500">
            Track your progress, submit assignments, monitor attendance, and take quizzes.
          </p>
        </div>

        {enrolledCourses.length > 0 && (
          <select
            value={selectedCourseId}
            onChange={(e) => {
              setSelectedCourseId(e.target.value);
              setActiveQuizId(null);
            }}
            className="px-4 py-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-900 text-sm"
          >
            {enrolledCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
        )}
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

      {/* Selected Course Overview Cards */}
      {course && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Progress Bar Card */}
            <div className="bg-white p-5 rounded-xl border border-slate-200">
              <div className="flex justify-between text-sm font-semibold text-slate-800 mb-2">
                <span>Course Progress ({course.code})</span>
                <span className="text-indigo-600">{progressPct}%</span>
              </div>
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="text-xs text-slate-500 mt-2">
                {completedMaterials} of {totalMaterials} lessons completed • Faculty:{" "}
                {course.faculty?.name || "TBA"}
              </p>
            </div>

            {/* Attendance Card with <75% Shortage Alert */}
            <div
              className={`p-5 rounded-xl border ${
                isAttendanceShortage
                  ? "bg-red-50 border-red-200"
                  : "bg-white border-slate-200"
              }`}
            >
              <div className="flex justify-between items-center">
                <span className="text-sm font-semibold text-slate-800">Attendance Status</span>
                <span
                  className={`text-xl font-bold ${
                    isAttendanceShortage ? "text-red-700" : "text-emerald-600"
                  }`}
                >
                  {totalClasses > 0 ? `${attendancePct}%` : "No classes yet"}
                </span>
              </div>
              {isAttendanceShortage ? (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-red-700">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Attendance Shortage Warning: Below 75% required minimum ({presentCount}/{totalClasses} present)
                </p>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  Attended {presentCount} of {totalClasses} classes (75% minimum required)
                </p>
              )}
            </div>
          </div>

          {/* Course Workspace Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
            {[
              { id: "materials", label: "Study Materials", icon: BookOpen },
              { id: "assignments", label: "Assignments", icon: FileText },
              { id: "attendance", label: "Attendance Log", icon: Calendar },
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

          {/* TAB 1: STUDY MATERIALS */}
          {tab === "materials" && (
            <div className="space-y-3">
              {course.materials.length === 0 ? (
                <p className="text-sm text-slate-500">No study materials posted yet.</p>
              ) : (
                course.materials.map((m) => {
                  const isDone = Boolean(m.progress[0]?.completed);
                  return (
                    <div
                      key={m.id}
                      className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() =>
                            postStudent({
                              action: "TOGGLE_PROGRESS",
                              materialId: m.id,
                              completed: !isDone,
                            })
                          }
                          className="mt-0.5 cursor-pointer"
                          title="Toggle lesson completion"
                        >
                          {isDone ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                          ) : (
                            <Circle className="w-5 h-5 text-slate-300 hover:text-indigo-500" />
                          )}
                        </button>
                        <div>
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                            {m.type}
                          </span>
                          <h3
                            className={`font-semibold mt-1 ${
                              isDone ? "line-through text-slate-400" : "text-slate-900"
                            }`}
                          >
                            {m.title}
                          </h3>
                          {m.description && (
                            <p className="text-xs text-slate-500">{m.description}</p>
                          )}
                        </div>
                      </div>
                      <a
                        href={m.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:underline shrink-0"
                      >
                        Open <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: ASSIGNMENTS */}
          {tab === "assignments" && (
            <div className="space-y-4">
              {course.assignments.length === 0 ? (
                <p className="text-sm text-slate-500">No assignments posted yet.</p>
              ) : (
                course.assignments.map((a) => {
                  const sub = a.submissions[0];
                  const draft = subInputs[a.id] ?? {
                    fileUrl: sub?.fileUrl || "",
                    notes: sub?.notes || "",
                  };
                  return (
                    <div
                      key={a.id}
                      className="bg-white p-5 rounded-xl border border-slate-200 space-y-3"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="font-bold text-slate-900">{a.title}</h3>
                          <p className="text-sm text-slate-600">{a.description}</p>
                        </div>
                        <span className="text-xs font-semibold text-slate-500">
                          Due: {new Date(a.dueDate).toLocaleDateString()} | Max: {a.maxMarks}
                        </span>
                      </div>

                      {sub && sub.marks !== null && (
                        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
                          <strong>Graded:</strong> {sub.marks} / {a.maxMarks}
                          {sub.feedback && <p className="text-xs mt-1">Feedback: {sub.feedback}</p>}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2">
                        <input
                          placeholder="Paste submission link (Google Drive / GitHub / PDF URL)"
                          value={draft.fileUrl}
                          onChange={(e) =>
                            setSubInputs({
                              ...subInputs,
                              [a.id]: { ...draft, fileUrl: e.target.value },
                            })
                          }
                          className="flex-1 min-w-56 px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                        />
                        <input
                          placeholder="Notes (optional)"
                          value={draft.notes}
                          onChange={(e) =>
                            setSubInputs({
                              ...subInputs,
                              [a.id]: { ...draft, notes: e.target.value },
                            })
                          }
                          className="w-48 px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                        />
                        <button
                          onClick={() =>
                            postStudent({
                              action: "SUBMIT_ASSIGNMENT",
                              assignmentId: a.id,
                              fileUrl: draft.fileUrl,
                              notes: draft.notes,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold cursor-pointer"
                        >
                          <Send className="w-4 h-4" /> {sub ? "Update" : "Submit"}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 3: ATTENDANCE */}
          {tab === "attendance" && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              {course.attendanceRecords.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">No attendance recorded yet.</p>
              ) : (
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {course.attendanceRecords.map((rec) => (
                      <tr key={rec.id}>
                        <td className="px-4 py-3 font-medium text-slate-900">{rec.date}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              rec.status === "PRESENT"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {rec.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* TAB 4: TIMED QUIZZES */}
          {tab === "quizzes" && (
            <div className="space-y-4">
              {activeQuizId ? (
                <div className="bg-white p-6 rounded-xl border border-indigo-200 space-y-5">
                  <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                    <h2 className="font-bold text-slate-900">Quiz in Progress</h2>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 text-red-700 font-bold text-sm">
                      <Clock className="w-4 h-4" />
                      {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
                    </span>
                  </div>

                  {shuffledQuestions.map((q, idx) => (
                    <div key={q.id} className="space-y-2">
                      <p className="font-semibold text-slate-900 text-sm">
                        {idx + 1}. {q.text}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(["A", "B", "C", "D"] as const).map((letter) => {
                          const optionText = q[`option${letter}` as keyof QuizQuestion] as string;
                          const picked = answers[q.id] === letter;
                          return (
                            <button
                              key={letter}
                              type="button"
                              onClick={() => setAnswers({ ...answers, [q.id]: letter })}
                              className={`text-left p-3 rounded-lg border text-sm cursor-pointer transition ${
                                picked
                                  ? "border-indigo-600 bg-indigo-50 text-indigo-900 font-semibold"
                                  : "border-slate-200 hover:bg-slate-50 text-slate-700"
                              }`}
                            >
                              <span className="font-bold mr-2">{letter}.</span>
                              {optionText}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  <button
                    onClick={() => {
                      const qId = activeQuizId;
                      setActiveQuizId(null);
                      postStudent({ action: "SUBMIT_QUIZ", quizId: qId, answers });
                    }}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg cursor-pointer"
                  >
                    Submit Quiz & See Score
                  </button>
                </div>
              ) : (
                course.quizzes.map((qz) => (
                  <div
                    key={qz.id}
                    className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <h3 className="font-bold text-slate-900">{qz.title}</h3>
                      <p className="text-xs text-slate-500">
                        Duration: {qz.durationMinutes} mins • {qz.questions.length} Questions
                      </p>
                      {qz.attempts.length > 0 && (
                        <p className="text-xs font-semibold text-emerald-700 mt-1">
                          Latest Score: {qz.attempts[0].score} / {qz.attempts[0].totalMarks}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => startQuiz(qz)}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold cursor-pointer shrink-0"
                    >
                      {qz.attempts.length > 0 ? "Retake Quiz" : "Start Quiz"}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Available Courses for Self-Enrollment */}
      {availableCourses.length > 0 && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
          <h2 className="font-bold text-slate-900">Available Courses to Enroll</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {availableCourses.map((ac) => (
              <div
                key={ac.id}
                className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-sm text-slate-900">
                    {ac.code} — {ac.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {ac.department.code} • {ac.semester.name} • {ac.faculty?.name || "TBA"}
                  </p>
                </div>
                <button
                  onClick={() => postStudent({ action: "ENROLL_COURSE", courseId: ac.id })}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Enroll
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}