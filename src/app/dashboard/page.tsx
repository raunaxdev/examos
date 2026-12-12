"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LoaderCircle, Plus, RefreshCw, Settings, Sparkles } from "lucide-react";
import FocusTimerBanner from "@/components/FocusTimerBanner";
import RoutineSettingsModal, { RoutinePreferences } from "@/components/RoutineSettingsModal";
import ScheduleCalendar from "@/components/ScheduleCalendar";
import SubjectSyllabusDrawer from "@/components/SubjectSyllabusDrawer";
import { addDocument, getCollection, setDocument, updateDocument } from "@/lib/firebase";
import type { DailySchedule, Subject, SyllabusTopic } from "@/types/exam";

const presetSubjects = [
  ["Web Designing", "BCA301", 4],
  ["Linux Shell Programming", "BCA302", 4],
  ["Linux Administration", "BCA303", 4],
  ["Operating Systems", "BCA304", 5],
  ["RDBMS", "BCA305", 5],
] as const;

const presetTopics: Record<string, string[]> = {
  "Web Designing": ["HTML and Semantic Elements", "CSS Layouts and Flexbox", "JavaScript DOM", "Responsive Design", "Web Accessibility"],
  "Linux Shell Programming": ["Shell Basics", "Variables and Environment", "Control Statements", "Functions and Scripts", "Text Processing"],
  "Linux Administration": ["Linux Filesystem", "User and Group Management", "Process Management", "Package Administration", "Networking and Services"],
  "Operating Systems": ["Process Scheduling", "Deadlocks", "Memory Management", "Virtual Memory", "File Systems"],
  "RDBMS": ["ER Modeling", "Relational Algebra", "Normalization", "SQL Queries", "Transactions and Indexing"],
};

function dateOffset(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function DashboardPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [schedule, setSchedule] = useState<DailySchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [routineOpen, setRoutineOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");
  const [examDate, setExamDate] = useState(dateOffset(30));
  const [difficulty, setDifficulty] = useState(3);
  const [routine, setRoutine] = useState<RoutinePreferences>(() => {
    if (typeof window === "undefined") return { youtubeStart: "18:00", youtubeEnd: "20:00", dailyStudyHours: 6, studyWindows: ["Morning", "Afternoon", "Night"], revisionMinutes: 45, bufferMinutes: 30 };
    try { return JSON.parse(localStorage.getItem("examos-routine-v4") ?? "null") as RoutinePreferences ?? { youtubeStart: "18:00", youtubeEnd: "20:00", dailyStudyHours: 6, studyWindows: ["Morning", "Afternoon", "Night"], revisionMinutes: 45, bufferMinutes: 30 }; } catch { return { youtubeStart: "18:00", youtubeEnd: "20:00", dailyStudyHours: 6, studyWindows: ["Morning", "Afternoon", "Night"], revisionMinutes: 45, bufferMinutes: 30 }; }
  });

  useEffect(() => {
    void Promise.all([
      getCollection<Subject>("subjects"),
      getCollection<SyllabusTopic>("syllabus_topics"),
      getCollection<DailySchedule>("daily_schedule"),
    ]).then(([subjectRows, topicRows, scheduleRows]) => {
      setSubjects(subjectRows);
      setTopics(topicRows);
      setSchedule(scheduleRows);
      setLoading(false);
    }).catch(() => {
      setLoading(false);
      setMessage("Configure Firebase environment variables to enable live sync.");
    });
  }, []);

  useEffect(() => {
    if (!schedule.length) return;
    const today = new Date().toISOString().slice(0, 10);
    const missed = schedule.some((block) => block.blockType === "study" && block.date <= today && !block.isCompleted);
    if (missed) void rebalance();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function recalculateReadiness(subjectId: string) {
    const subjectTopics = topics.filter((topic) => topic.subjectId === subjectId);
    const completed = subjectTopics.filter((topic) => topic.status === "completed" || topic.status === "revised").length;
    const revised = subjectTopics.filter((topic) => topic.status === "revised").length;
    const pyqCoverage = subjectTopics.reduce((sum, topic) => sum + topic.pyqFrequency, 0);
    const score = subjectTopics.length
      ? Math.round((completed / subjectTopics.length) * 65 + (revised / subjectTopics.length) * 20 + Math.min(15, pyqCoverage))
      : 0;
    await updateDocument("subjects", subjectId, { readinessScore: score });
    setSubjects((rows) => rows.map((subject) => subject.id === subjectId ? { ...subject, readinessScore: score } : subject));
  }

  async function seedPresets() {
    setWorking(true);
    try {
      const existingSubjects = await getCollection<Subject>("subjects");
      const existingTopics = await getCollection<SyllabusTopic>("syllabus_topics");
      for (const [name, code, weight] of presetSubjects) {
        const examDateValue = dateOffset(presetSubjects.findIndex((item) => item[0] === name) * 5 + 20);
        let subject = existingSubjects.find((row) => row.code === code);
        if (!subject) {
          const reference = await addDocument("subjects", { name, code, examDate: examDateValue, difficultyWeight: weight, allocatedHoursTotal: 0, readinessScore: 0 });
          subject = { id: reference.id, name, code, examDate: examDateValue, difficultyWeight: weight, allocatedHoursTotal: 0, readinessScore: 0 };
        }
        for (const [index, topicName] of (presetTopics[name] ?? []).entries()) {
          if (!existingTopics.some((topic) => topic.subjectId === subject?.id && topic.topicName === topicName)) {
            await addDocument("syllabus_topics", { subjectId: subject.id, unitNumber: index + 1, topicName, estimatedHours: 3 + (index % 3), isImportant: index < 3, pyqFrequency: 1 + (index % 4), status: "pending" });
          }
        }
      }
      setSubjects(await getCollection<Subject>("subjects"));
      setTopics(await getCollection<SyllabusTopic>("syllabus_topics"));
      setMessage("BCA 3rd Sem subjects and syllabus topics seeded.");
    } finally {
      setWorking(false);
    }
  }

  async function addSubject() {
    if (!subjectName.trim()) return;
    setWorking(true);
    try {
      await addDocument("subjects", { name: subjectName.trim(), code: subjectCode.trim(), examDate, difficultyWeight: difficulty, allocatedHoursTotal: 0, readinessScore: 0 });
      setSubjects(await getCollection<Subject>("subjects"));
      setSubjectName("");
      setSubjectCode("");
      setMessage("Subject added.");
    } finally {
      setWorking(false);
    }
  }

  async function generateSchedule() {
    setWorking(true);
    setMessage("");
    try {
      const response = await fetch("/api/generate-schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjects, syllabusTopics: topics, preferredDailyStudyHours: routine.dailyStudyHours,
          youtubeWindow: { startTime: routine.youtubeStart, endTime: routine.youtubeEnd },
          routine,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      for (const block of data.schedule as DailySchedule[]) await setDocument("daily_schedule", block.id || crypto.randomUUID(), block);
      setSchedule(await getCollection<DailySchedule>("daily_schedule"));
      setMessage("Schedule generated for the configured routine.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Schedule failed.");
    } finally {
      setWorking(false);
    }
  }

  async function rebalance() {
    setWorking(true);
    try {
      const response = await fetch("/api/rebalance-schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schedule, subjects, syllabusTopics: topics, routine }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      for (const block of data.schedule as DailySchedule[]) await setDocument("daily_schedule", block.id, block);
      setSchedule(await getCollection<DailySchedule>("daily_schedule"));
      setMessage(`${data.missedCount} missed blocks rebalanced.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Rebalance failed.");
    } finally {
      setWorking(false);
    }
  }

  const readiness = useMemo(() => subjects.map((subject) => {
    const subjectTopics = topics.filter((topic) => topic.subjectId === subject.id);
    const completed = subjectTopics.filter((topic) => topic.status === "completed" || topic.status === "revised").length;
    const revised = subjectTopics.filter((topic) => topic.status === "revised").length;
    const pyqCoverage = subjectTopics.reduce((sum, topic) => sum + topic.pyqFrequency, 0);
    return { ...subject, score: subjectTopics.length ? Math.round((completed / subjectTopics.length) * 65 + (revised / subjectTopics.length) * 20 + Math.min(15, pyqCoverage)) : subject.readinessScore };
  }), [subjects, topics]);

  return (
    <main className="mx-auto min-h-screen max-w-[1500px] px-5 py-6 md:px-8">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-violet-400">ExamOS v4.0</p>
          <h1 className="mt-1 text-2xl font-semibold">Command Center</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => void seedPresets()} disabled={working} className="rounded-xl border border-white/10 bg-white/[.03] px-3 py-2 text-sm">Seed BCA Presets</button>
          <button onClick={() => void rebalance()} disabled={working} className="flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-sm text-violet-200">
            {working ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Auto-Fix Missed
          </button>
          <button onClick={() => void generateSchedule()} disabled={working || !subjects.length} className="flex items-center gap-2 rounded-xl bg-violet-600 px-3 py-2 text-sm font-semibold disabled:opacity-50">
            {working ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Generate Schedule
          </button>
          <button onClick={() => setRoutineOpen(true)} className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-sm text-zinc-300"><Settings className="h-4 w-4" /> Routine Settings</button>
          <Link className="glass rounded-xl px-3 py-2 text-sm" href="/pyq-vault">PYQ Vault</Link>
          <Link className="glass rounded-xl px-3 py-2 text-sm" href="/notes/overview">Notes</Link>
        </div>
      </header>

      <FocusTimerBanner schedule={schedule} />
      {message && <div className="mb-4 rounded-xl border border-violet-500/20 bg-violet-500/10 px-4 py-3 text-sm text-violet-200">{message}</div>}

      <div className="grid gap-5 lg:grid-cols-[1.35fr_.65fr]">
        {loading ? <section className="glass rounded-3xl py-24 text-center text-zinc-500">Loading ExamOS…</section> : (
          <ScheduleCalendar schedule={schedule} subjects={subjects} onScheduleChange={setSchedule} onReadinessChange={(subjectId) => void recalculateReadiness(subjectId)} />
        )}

        <aside className="space-y-5">
          <section className="glass rounded-3xl p-5">
            <h2 className="mb-4 font-semibold">Subjects & Readiness</h2>
            <div className="space-y-3">
              {readiness.map((subject) => {
                const completedHours = topics.filter((topic) => topic.subjectId === subject.id && (topic.status === "completed" || topic.status === "revised")).reduce((sum, topic) => sum + topic.estimatedHours, 0);
                const daysLeft = Math.max(0, Math.ceil((new Date(`${subject.examDate}T23:59:59`).getTime() - Date.now()) / 86400000));
                return (
                  <button key={subject.id} onClick={() => setSelectedSubject(subject)} className="w-full rounded-2xl border border-white/[.06] p-3 text-left hover:border-violet-500/30">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium">{subject.name}</span>
                      <span className="rounded-full bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-300">{daysLeft}d left</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-zinc-500">
                      <span>{subject.examDate} · Difficulty {subject.difficultyWeight}/5</span>
                      <strong className="text-violet-300">{subject.score}%</strong>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-800"><div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-400" style={{ width: `${subject.score}%` }} /></div>
                    <p className="mt-2 text-[11px] text-zinc-500">{completedHours}h completed / {subject.allocatedHoursTotal}h allocated</p>
                  </button>
                );
              })}
              {!readiness.length && <p className="text-sm text-zinc-500">No subjects yet.</p>}
            </div>
          </section>

          <section className="glass rounded-3xl p-5">
            <h2 className="mb-4 font-semibold">Add Subject</h2>
            <div className="grid gap-2">
              <input value={subjectName} onChange={(event) => setSubjectName(event.target.value)} placeholder="Subject name" className="rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-sm outline-none" />
              <div className="grid grid-cols-2 gap-2">
                <input value={subjectCode} onChange={(event) => setSubjectCode(event.target.value)} placeholder="Code" className="rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-sm" />
                <input type="date" value={examDate} onChange={(event) => setExamDate(event.target.value)} className="rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-sm" />
              </div>
              <select value={difficulty} onChange={(event) => setDifficulty(Number(event.target.value))} className="rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm">
                {[1,2,3,4,5].map((value) => <option key={value} value={value}>Difficulty {value}</option>)}
              </select>
              <button onClick={() => void addSubject()} disabled={working} className="flex items-center justify-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-black"><Plus className="h-4 w-4" /> Add Subject</button>
            </div>
          </section>
        </aside>
      </div>

      <RoutineSettingsModal open={routineOpen} onClose={() => setRoutineOpen(false)} onSave={(preferences) => { setRoutine(preferences); setRoutineOpen(false); setMessage("Daily routine saved."); }} />
      <SubjectSyllabusDrawer subject={selectedSubject} onClose={() => setSelectedSubject(null)} onTopicsChange={setTopics} />
    </main>
  );
}
