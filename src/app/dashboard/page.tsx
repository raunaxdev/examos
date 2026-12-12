"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LoaderCircle, Plus, RefreshCw, Settings, Sparkles } from "lucide-react";
import FocusTimerBanner from "@/components/FocusTimerBanner";
import RoutineSettingsModal, { RoutinePreferences } from "@/components/RoutineSettingsModal";
import ScheduleCalendar from "@/components/ScheduleCalendar";
import SubjectSyllabusDrawer from "@/components/SubjectSyllabusDrawer";
import DailySummaryCard from "@/components/DailySummaryCard";
import ScheduleNotepad from "@/components/ScheduleNotepad";
import QuickSetupWizard from "@/components/QuickSetupWizard";
import { getRevisionDueLevel } from "@/lib/spacedRepetition";
import { addDocument, clearCollection, deleteDocument, getCollection, setDocument, updateDocument } from "@/lib/firebase";
import type { DailySchedule, Subject, SyllabusTopic } from "@/types/exam";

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
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingSubjectId, setEditingSubjectId] = useState("");
  const [editSubject, setEditSubject] = useState({ name: "", code: "", examDate: "", internalExamDate: "", internalExamTime: "", examShift: "", difficultyWeight: 3 });
  const [routineOpen, setRoutineOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");
  const [examDate, setExamDate] = useState(dateOffset(30));
  const [internalExamDate, setInternalExamDate] = useState("");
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

  async function addSubject() {
    if (!subjectName.trim()) return;
    setWorking(true);
    try {
      await addDocument("subjects", { name: subjectName.trim(), code: subjectCode.trim(), examDate, internalExamDate: internalExamDate || undefined, difficultyWeight: difficulty, allocatedHoursTotal: 0, readinessScore: 0 });
      setSubjects(await getCollection<Subject>("subjects"));
      setSubjectName("");
      setSubjectCode("");
      setInternalExamDate("");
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

  async function resetAllData() {
    if (!window.confirm("Reset all ExamOS data? This permanently removes subjects, topics, schedules, notes, PYQ data, scratchpad and stats.")) return;
    setWorking(true);
    try {
      for (const name of ["subjects", "syllabus_topics", "daily_schedule", "pyq_analysis", "topic_notes", "scratchpad_notes", "daily_stats", "answer_evaluations", "feynman_attempts"]) {
        await clearCollection(name);
      }
      setSubjects([]);
      setTopics([]);
      setSchedule([]);
      setMessage("All ExamOS data reset.");
    } finally {
      setWorking(false);
    }
  }

  async function load3BcaRoutine() {
    if (!window.confirm("Load the exact 3BCA Dec 2026 CIITM/MCU routine? This replaces current subjects and schedule.")) return;
    setWorking(true);
    try {
      for (const name of ["subjects", "syllabus_topics", "daily_schedule", "pyq_analysis", "topic_notes", "scratchpad_notes", "daily_stats"]) {
        await clearCollection(name);
      }
      const records: Array<Omit<Subject, "id"> & { topics: string[] }> = [
        { name: "Web Designing (HTML, CSS, JavaScript)", code: "7225-3BCA1", examDate: "2026-12-26", internalExamDate: "2026-12-15", internalExamTime: "11:00 AM - 02:00 PM", examShift: "02:00 PM - 05:00 PM", difficultyWeight: 3, allocatedHoursTotal: 0, readinessScore: 0, topics: ["HTML Basics and Semantic Elements", "CSS Styling and Box Model", "Responsive Design", "JavaScript Fundamentals", "DOM and Events", "Forms and Validation"] },
        { name: "Operating Systems", code: "7226-3BCA2", examDate: "2026-12-29", internalExamDate: "2026-12-16", internalExamTime: "11:00 AM - 02:00 PM + Viva 02:30-04:30 PM", examShift: "02:00 PM - 05:00 PM", difficultyWeight: 5, allocatedHoursTotal: 0, readinessScore: 0, topics: ["Process Concepts and States", "CPU Scheduling", "Deadlocks", "Memory Management", "Virtual Memory", "File Systems"] },
        { name: "Linux Server Administration", code: "7227-3BCA3", examDate: "2026-12-31", internalExamDate: "2026-12-17", internalExamTime: "11:00 AM - 02:00 PM", examShift: "02:00 PM - 05:00 PM", difficultyWeight: 4, allocatedHoursTotal: 0, readinessScore: 0, topics: ["Linux Installation and Booting", "User and Group Administration", "File Systems and Storage", "Network Configuration", "Server Services", "Backup and Security"] },
        { name: "RDBMS Using MySQL", code: "7229-3BCA4", examDate: "2027-01-02", internalExamDate: "2026-12-18", internalExamTime: "10:00 AM - 01:00 PM", examShift: "02:00 PM - 05:00 PM", difficultyWeight: 4, allocatedHoursTotal: 0, readinessScore: 0, topics: ["ER Modeling", "Relational Model", "SQL Data Types", "Joins and Subqueries", "Normalization", "Transactions and Indexing"] },
        { name: "Linux & Shell Programming", code: "7050-OE1", examDate: "2027-01-05", internalExamDate: "2026-12-18", internalExamTime: "01:30 PM - 04:30 PM", examShift: "02:00 PM - 05:00 PM", difficultyWeight: 5, allocatedHoursTotal: 0, readinessScore: 0, topics: ["Shell Basics", "Variables and Environment", "Control Statements", "Functions and Scripts", "Text Processing", "Process and Permissions"] },
      ];
      const loadedSubjects: Subject[] = [];
      const loadedTopics: SyllabusTopic[] = [];
      for (const record of records) {
        const { topics: topicNames, ...subjectData } = record;
        const reference = await addDocument("subjects", subjectData);
        loadedSubjects.push({ id: reference.id, ...subjectData });
        for (const [index, topicName] of topicNames.entries()) {
          const topicReference = await addDocument("syllabus_topics", { subjectId: reference.id, unitNumber: Math.floor(index / 2) + 1, topicName, estimatedHours: 3, isImportant: index < 3, pyqFrequency: 0, status: "pending", lastStudiedAt: "" });
          loadedTopics.push({ id: topicReference.id, subjectId: reference.id, unitNumber: Math.floor(index / 2) + 1, topicName, estimatedHours: 3, isImportant: index < 3, pyqFrequency: 0, status: "pending", lastStudiedAt: "" });
        }
      }
      const examHallBlocks: DailySchedule[] = [
        ["2026-12-15", "11:00", "14:00", "Web Designing Internal Exam"],
        ["2026-12-16", "11:00", "16:30", "Operating Systems Internal + Viva"],
        ["2026-12-17", "11:00", "14:00", "Linux Server Administration Internal Exam"],
        ["2026-12-18", "10:00", "16:30", "RDBMS Internal & Linux Shell Internal Exams"],
        ["2026-12-26", "14:00", "17:00", "Web Designing External Exam"],
        ["2026-12-29", "14:00", "17:00", "Operating Systems External Exam"],
        ["2026-12-31", "14:00", "17:00", "Linux Server Administration External Exam"],
        ["2027-01-02", "14:00", "17:00", "RDBMS Using MySQL External Exam"],
        ["2027-01-05", "14:00", "17:00", "Linux & Shell Programming External Exam"],
      ].map(([date, startTime, endTime, title]) => ({ id: crypto.randomUUID(), date, startTime, endTime, blockType: "study", subjectId: "", topicId: "", taskTitle: title, isCompleted: false, rescheduledCount: 0 }));
      for (const block of examHallBlocks) await setDocument("daily_schedule", block.id, block);
      setSubjects(loadedSubjects);
      setTopics(loadedTopics);
      setSchedule(examHallBlocks);
      await fetch("/api/generate-schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subjects: loadedSubjects, syllabusTopics: loadedTopics, preferredDailyStudyHours: routine.dailyStudyHours, youtubeWindow: { startTime: routine.youtubeStart, endTime: routine.youtubeEnd }, routine, scheduleStart: "2026-12-12", scheduleEnd: "2027-01-05", dualPhase: true }),
      });
      setSchedule(await getCollection<DailySchedule>("daily_schedule"));
      setMessage("3BCA Dec 2026 routine and 12 Dec–05 Jan schedule loaded.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Routine loading failed.");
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
    <main className="mx-auto min-h-screen w-full max-w-[1440px] min-w-0 px-4 py-5">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-violet-400">ExamOS v5.0</p>
          <h1 className="mt-1 text-2xl font-semibold">Command Center</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => void load3BcaRoutine()} disabled={working} className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-200">Load 3BCA Dec 2026 Routine</button>
          <button onClick={() => setWizardOpen(true)} className="rounded-xl bg-violet-600 px-3 py-2 text-sm font-semibold">+ Quick Setup Wizard</button>
          <button onClick={() => void resetAllData()} disabled={working} className="rounded-xl border border-red-500/30 px-3 py-2 text-sm text-red-300">Reset All Data</button>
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
      <DailySummaryCard schedule={schedule} topics={topics} targetHours={routine.dailyStudyHours} pomodoroMinutes={0} />
      {message && <div className="mb-4 rounded-xl border border-violet-500/20 bg-violet-500/10 px-4 py-3 text-sm text-violet-200">{message}</div>}

      <div className="grid gap-5 lg:grid-cols-[1.35fr_.65fr]">
        <div className="min-w-0 space-y-5">
          {loading ? <section className="glass rounded-3xl py-24 text-center text-zinc-500">Loading ExamOS…</section> : (
            <ScheduleCalendar schedule={schedule} subjects={subjects} topics={topics} onScheduleChange={setSchedule} onReadinessChange={(subjectId) => void recalculateReadiness(subjectId)} />
          )}
          <ScheduleNotepad date={new Date().toISOString().slice(0, 10)} onConvert={(lines) => {
            const blocks: DailySchedule[] = lines.map((line) => ({ id: crypto.randomUUID(), date: new Date().toISOString().slice(0, 10), startTime: line.startTime, endTime: line.endTime, blockType: "study", subjectId: "", topicId: "", taskTitle: line.taskTitle, isCompleted: false, rescheduledCount: 0 }));
            void Promise.all(blocks.map((block) => setDocument("daily_schedule", block.id, block))).then(() => setSchedule((rows) => [...rows, ...blocks]));
          }} />
        </div>

        <aside className="space-y-5">
          <section className="glass rounded-3xl p-5">
            <h2 className="mb-4 font-semibold">Subjects & Readiness</h2>
            <div className="space-y-3">
              {readiness.map((subject) => {
                const completedHours = topics.filter((topic) => topic.subjectId === subject.id && (topic.status === "completed" || topic.status === "revised")).reduce((sum, topic) => sum + topic.estimatedHours, 0);
                const dueTopics = topics.filter((topic) => topic.subjectId === subject.id).filter((topic) => getRevisionDueLevel(topic) !== "none");
                const todayString = new Date().toISOString().slice(0, 10);
                const todayMs = new Date(`${todayString}T00:00:00`).getTime();
                const internalDays = subject.internalExamDate && subject.internalExamDate >= todayString ? Math.max(0, Math.ceil((new Date(`${subject.internalExamDate}T00:00:00`).getTime() - todayMs) / 86400000)) : null;
                const externalDays = subject.examDate >= todayString ? Math.max(0, Math.ceil((new Date(`${subject.examDate}T00:00:00`).getTime() - todayMs) / 86400000)) : null;
                const shortDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
                return (
                  <div key={subject.id} className="rounded-2xl border border-white/[.06] p-3 hover:border-violet-500/30">
                    {editingSubjectId === subject.id ? (
                      <div className="grid gap-2">
                        <input value={editSubject.name} onChange={(event) => setEditSubject((row) => ({ ...row, name: event.target.value }))} className="rounded-lg border border-white/10 bg-zinc-950 px-2 py-2 text-sm" />
                        <div className="grid grid-cols-2 gap-2"><input value={editSubject.code} onChange={(event) => setEditSubject((row) => ({ ...row, code: event.target.value }))} className="rounded-lg border border-white/10 bg-zinc-950 px-2 py-2 text-sm" /><input type="date" value={editSubject.examDate} onChange={(event) => setEditSubject((row) => ({ ...row, examDate: event.target.value }))} aria-label="External exam date" className="rounded-lg border border-white/10 bg-zinc-950 px-2 py-2 text-sm" /></div>
                        <div className="grid grid-cols-2 gap-2"><input type="date" value={editSubject.internalExamDate} onChange={(event) => setEditSubject((row) => ({ ...row, internalExamDate: event.target.value }))} aria-label="Internal exam date" className="rounded-lg border border-white/10 bg-zinc-950 px-2 py-2 text-sm" /><input value={editSubject.internalExamTime} onChange={(event) => setEditSubject((row) => ({ ...row, internalExamTime: event.target.value }))} placeholder="Internal time" className="rounded-lg border border-white/10 bg-zinc-950 px-2 py-2 text-sm" /></div>
                        <select value={editSubject.difficultyWeight} onChange={(event) => setEditSubject((row) => ({ ...row, difficultyWeight: Number(event.target.value) }))} className="rounded-lg border border-white/10 bg-zinc-950 px-2 py-2 text-sm">{[1,2,3,4,5].map((value) => <option key={value} value={value}>{value}/5</option>)}</select>
                        <div className="flex gap-2"><button onClick={async () => { await updateDocument("subjects", subject.id, editSubject); setSubjects((rows) => rows.map((row) => row.id === subject.id ? { ...row, ...editSubject } : row)); setEditingSubjectId(""); }} className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold">Save</button><button onClick={() => setEditingSubjectId("")} className="rounded-lg border border-white/10 px-3 py-2 text-xs">Cancel</button></div>
                      </div>
                    ) : (
                      <button onClick={() => setSelectedSubject(subject)} className="w-full text-left">
                        <div className="flex items-start justify-between gap-3"><span className="min-w-0 flex-1 text-sm font-medium">{subject.name}</span><div className="flex shrink-0 flex-col items-end gap-1">{subject.internalExamDate && internalDays !== null && <span className="rounded-full bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-300">Internal: {shortDate(subject.internalExamDate)} ({internalDays}d left)</span>}<span className="rounded-full bg-violet-500/10 px-2 py-1 text-[10px] font-bold text-violet-300">External: {shortDate(subject.examDate)} ({externalDays ?? 0}d left)</span></div></div>
                        <div className="mt-2 flex items-center justify-between text-xs text-zinc-500"><span>{subject.examDate} · Difficulty {subject.difficultyWeight}/5</span><strong className="text-violet-300">{subject.score}%</strong></div>
                        {dueTopics.length > 0 && <p className="mt-2 rounded-lg bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-300">Revision Due · {dueTopics[0].topicName}</p>}
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-800"><div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-400" style={{ width: `${subject.score}%` }} /></div>
                        <p className="mt-2 text-[11px] text-zinc-500">{completedHours}h completed / {subject.allocatedHoursTotal}h allocated</p>
                      </button>
                    )}
                    {editingSubjectId !== subject.id && <div className="mt-2 flex gap-2"><button onClick={() => { setEditingSubjectId(subject.id); setEditSubject({ name: subject.name, code: subject.code, examDate: subject.examDate, internalExamDate: subject.internalExamDate ?? "", internalExamTime: subject.internalExamTime ?? "", examShift: subject.examShift ?? "", difficultyWeight: subject.difficultyWeight }); }} className="text-xs text-zinc-400 hover:text-white">Edit</button><button onClick={async () => { if (!window.confirm(`Delete ${subject.name}?`)) return; await deleteDocument("subjects", subject.id); setSubjects((rows) => rows.filter((row) => row.id !== subject.id)); }} className="text-xs text-red-400">Delete</button><a href={`/cheat-sheet/${subject.id}`} className="ml-auto text-xs text-violet-300">Master Cheat-Sheet</a></div>}
                  </div>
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
              <input type="date" value={internalExamDate} onChange={(event) => setInternalExamDate(event.target.value)} aria-label="Internal exam date" className="rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-sm" />
              <select value={difficulty} onChange={(event) => setDifficulty(Number(event.target.value))} className="rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm">
                {[1,2,3,4,5].map((value) => <option key={value} value={value}>Difficulty {value}</option>)}
              </select>
              <button onClick={() => void addSubject()} disabled={working} className="flex items-center justify-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-black"><Plus className="h-4 w-4" /> Add Subject</button>
            </div>
          </section>
        </aside>
      </div>

      <RoutineSettingsModal open={routineOpen} onClose={() => setRoutineOpen(false)} onSave={(preferences) => { setRoutine(preferences); setRoutineOpen(false); setMessage("Daily routine saved."); }} />
      <QuickSetupWizard open={wizardOpen} onClose={() => setWizardOpen(false)} onComplete={() => { setWizardOpen(false); setMessage("Quick setup complete. Add or generate your first schedule."); void Promise.all([getCollection<Subject>("subjects"), getCollection<SyllabusTopic>("syllabus_topics")]).then(([subjectRows, topicRows]) => { setSubjects(subjectRows); setTopics(topicRows); }); }} />
      <SubjectSyllabusDrawer subject={selectedSubject} onClose={() => setSelectedSubject(null)} onTopicsChange={setTopics} />
    </main>
  );
}
