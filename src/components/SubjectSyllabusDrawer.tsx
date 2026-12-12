"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Plus, Star, Trash2, X } from "lucide-react";
import { addDocument, deleteDocument, getCollection, updateDocument } from "@/lib/firebase";
import type { Subject, SyllabusTopic } from "@/types/exam";

export default function SubjectSyllabusDrawer({
  subject,
  onClose,
  onTopicsChange,
}: {
  subject: Subject | null;
  onClose: () => void;
  onTopicsChange: (topics: SyllabusTopic[]) => void;
}) {
  const router = useRouter();
  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [topicName, setTopicName] = useState("");
  const [unitNumber, setUnitNumber] = useState(1);
  const [todayMs, setTodayMs] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setTodayMs(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!subject) return;
    void getCollection<SyllabusTopic>("syllabus_topics").then((rows) => {
      const filtered = rows.filter((topic) => topic.subjectId === subject.id).sort((a, b) => a.unitNumber - b.unitNumber);
      setTopics(filtered);
    });
  }, [subject]);

  if (!subject) return null;
  const completedHours = topics.filter((topic) => topic.status === "completed" || topic.status === "revised").reduce((sum, topic) => sum + topic.estimatedHours, 0);
  const daysLeft = todayMs
    ? Math.max(0, Math.ceil((new Date(`${subject.examDate}T23:59:59`).getTime() - todayMs) / 86400000))
    : 0;

  async function refresh() {
    if (!subject) return;
    const rows = await getCollection<SyllabusTopic>("syllabus_topics");
    const filtered = rows.filter((topic) => topic.subjectId === subject?.id).sort((a, b) => a.unitNumber - b.unitNumber);
    setTopics(filtered);
    onTopicsChange(rows);
    const completed = filtered.filter((topic) => topic.status === "completed" || topic.status === "revised").length;
    const revised = filtered.filter((topic) => topic.status === "revised").length;
    const pyqCoverage = filtered.reduce((sum, topic) => sum + topic.pyqFrequency, 0);
    const score = filtered.length
      ? Math.round((completed / filtered.length) * 65 + (revised / filtered.length) * 20 + Math.min(15, pyqCoverage))
      : 0;
    await updateDocument("subjects", subject.id, { readinessScore: score });
  }

  async function cycleStatus(topic: SyllabusTopic) {
    const statuses: SyllabusTopic["status"][] = ["pending", "in_progress", "completed", "revised"];
    const next = statuses[(statuses.indexOf(topic.status) + 1) % statuses.length];
    await updateDocument("syllabus_topics", topic.id, { status: next, lastStudiedAt: next === "completed" || next === "revised" || next === "in_progress" ? new Date().toISOString() : topic.lastStudiedAt ?? "" });
    await refresh();
  }

  async function toggleImportant(topic: SyllabusTopic) {
    await updateDocument("syllabus_topics", topic.id, { isImportant: !topic.isImportant });
    await refresh();
  }

  async function removeTopic(topic: SyllabusTopic) {
    await deleteDocument("syllabus_topics", topic.id);
    await refresh();
  }

  async function addTopic() {
    if (!subject || !topicName.trim()) return;
    await addDocument("syllabus_topics", {
      subjectId: subject.id,
      unitNumber,
      topicName: topicName.trim(),
      estimatedHours: 3,
      isImportant: false,
      pyqFrequency: 0,
      status: "pending",
    });
    setTopicName("");
    await refresh();
  }

  return (
    <div className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="glass absolute right-0 top-0 h-full w-full max-w-md overflow-y-auto p-5 shadow-2xl">
        <div className="mb-5 flex items-start justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-violet-400">{subject.code}</p>
            <h2 className="mt-1 text-xl font-semibold">{subject.name}</h2>
            <p className="mt-2 text-sm text-zinc-400">Exam {subject.examDate} · <span className="text-amber-300">{daysLeft} days left</span></p>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-zinc-400 hover:bg-white/5"><X className="h-5 w-5" /></button>
        </div>
        <div className="mb-5 grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-white/[.06] p-3 text-center"><p className="text-xs text-zinc-500">Difficulty</p><p className="mt-1 font-semibold">{subject.difficultyWeight}/5</p></div>
          <div className="rounded-2xl border border-white/[.06] p-3 text-center"><p className="text-xs text-zinc-500">Allocated</p><p className="mt-1 font-semibold">{subject.allocatedHoursTotal}h</p></div>
          <div className="rounded-2xl border border-white/[.06] p-3 text-center"><p className="text-xs text-zinc-500">Completed</p><p className="mt-1 font-semibold text-emerald-400">{completedHours}h</p></div>
        </div>

        <div className="mb-4 flex gap-2">
          <input type="number" min="1" value={unitNumber} onChange={(event) => setUnitNumber(Number(event.target.value))} className="w-20 rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-sm" />
          <input value={topicName} onChange={(event) => setTopicName(event.target.value)} placeholder="New unit topic" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-sm" />
          <button onClick={() => void addTopic()} className="grid h-10 w-10 place-items-center rounded-xl bg-violet-600"><Plus className="h-4 w-4" /></button>
        </div>

        <div className="space-y-2">
          {topics.map((topic) => (
            <div key={topic.id} className="rounded-2xl border border-white/[.06] p-3">
              <div className="flex items-center gap-2">
                <button onClick={() => void toggleImportant(topic)} aria-label="Toggle important" className={topic.isImportant ? "text-amber-400" : "text-zinc-600"}><Star className="h-4 w-4 fill-current" /></button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{topic.topicName}</p>
                  <p className="mt-1 text-[11px] text-zinc-500">Unit {topic.unitNumber} · {topic.estimatedHours}h</p>
                </div>
                <button onClick={() => void removeTopic(topic)} className="text-zinc-600 hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
              </div>
              <div className="mt-3 flex gap-2">
                <button onClick={() => void cycleStatus(topic)} className="rounded-lg border border-white/[.07] px-2 py-1.5 text-xs capitalize text-zinc-300">{topic.status.replace("_", " ")}</button>
                <button onClick={() => router.push(`/notes/${topic.id}`)} className="ml-auto flex items-center gap-1 rounded-lg bg-violet-500/10 px-2 py-1.5 text-xs text-violet-300">Open Notes <ChevronRight className="h-3 w-3" /></button>
              </div>
            </div>
          ))}
          {!topics.length && <p className="py-10 text-center text-sm text-zinc-500">No syllabus topics yet</p>}
        </div>
      </aside>
    </div>
  );
}
