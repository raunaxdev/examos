"use client";

import { useMemo, useState } from "react";
import { BookOpen, BrainCircuit, CalendarDays, Coffee, Plus, Trash2, Video } from "lucide-react";
import { deleteDocument, setDocument, updateDocument } from "@/lib/firebase";
import type { DailySchedule, Subject } from "@/types/exam";
import type { SyllabusTopic } from "@/types/exam";
import CreatorStudyLinker from "@/components/CreatorStudyLinker";

interface Props {
  schedule: DailySchedule[];
  subjects: Subject[];
  topics: SyllabusTopic[];
  onScheduleChange: (schedule: DailySchedule[]) => void;
  onReadinessChange: (subjectId: string) => void;
}

function localDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function ScheduleCalendar({ schedule, subjects, topics, onScheduleChange, onReadinessChange }: Props) {
  const [selectedDate, setSelectedDate] = useState(localDate(new Date()));
  const [adding, setAdding] = useState(false);
  const [startTime, setStartTime] = useState("19:00");
  const [endTime, setEndTime] = useState("21:00");
  const [blockType, setBlockType] = useState<DailySchedule["blockType"]>("study");
  const [taskTitle, setTaskTitle] = useState("Deep study");
  const [editingId, setEditingId] = useState("");
  const [editBlock, setEditBlock] = useState<DailySchedule | null>(null);
  const [planMode, setPlanMode] = useState<"automatic" | "customize">("automatic");
  const [subjectId, setSubjectId] = useState("");

  const dates = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const latest = subjects.reduce((value, subject) => subject.examDate > value ? subject.examDate : value, localDate(today));
    const end = latest > localDate(today) ? new Date(`${latest}T12:00:00`) : new Date(today);
    end.setDate(end.getDate() + 7);
    const result: string[] = [];
    const cursor = new Date(today);
    while (cursor <= end) {
      result.push(localDate(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    return result;
  }, [subjects]);

  const internalExamDates = new Set(["2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"]);
  const externalExamDates = new Set(["2026-12-26", "2026-12-29", "2026-12-31", "2027-01-02", "2027-01-05"]);
  const examHallTitles: Record<string, { startTime: string; endTime: string; title: string }> = {
    "2026-12-15": { startTime: "11:00", endTime: "14:00", title: "Web Designing Internal Exam" },
    "2026-12-16": { startTime: "11:00", endTime: "16:30", title: "Operating Systems Internal + Viva" },
    "2026-12-17": { startTime: "11:00", endTime: "14:00", title: "Linux Server Administration Internal Exam" },
    "2026-12-18": { startTime: "10:00", endTime: "16:30", title: "RDBMS Internal & Linux Shell Internal Exams" },
    "2026-12-26": { startTime: "14:00", endTime: "17:00", title: "Web Designing External Exam" },
    "2026-12-29": { startTime: "14:00", endTime: "17:00", title: "Operating Systems External Exam" },
    "2026-12-31": { startTime: "14:00", endTime: "17:00", title: "Linux Server Administration External Exam" },
    "2027-01-02": { startTime: "14:00", endTime: "17:00", title: "RDBMS Using MySQL External Exam" },
    "2027-01-05": { startTime: "14:00", endTime: "17:00", title: "Linux & Shell Programming External Exam" },
  };
  const scheduledBlocks = schedule.filter((block) => block.date === selectedDate);
  const examHall = examHallTitles[selectedDate];
  const blocks = examHall && !scheduledBlocks.some((block) => block.taskTitle === examHall.title)
    ? [...scheduledBlocks, {
        id: `exam-hall-${selectedDate}`,
        date: selectedDate,
        startTime: examHall.startTime,
        endTime: examHall.endTime,
        blockType: "study" as const,
        subjectId: "",
        topicId: "",
        taskTitle: examHall.title,
        isCompleted: false,
        rescheduledCount: 0,
      }].sort((a, b) => a.startTime.localeCompare(b.startTime))
    : scheduledBlocks.sort((a, b) => a.startTime.localeCompare(b.startTime));
  const examDates = new Set(subjects.flatMap((subject) => [subject.examDate, subject.internalExamDate].filter((date): date is string => Boolean(date))));

  async function toggleComplete(block: DailySchedule) {
    const updated = { ...block, isCompleted: !block.isCompleted };
    await updateDocument("daily_schedule", block.id, { isCompleted: updated.isCompleted });
    onScheduleChange(schedule.map((item) => item.id === block.id ? updated : item));
    if (block.subjectId) onReadinessChange(block.subjectId);
  }

  async function addBlock() {
    if (!taskTitle.trim()) return;
    const block: DailySchedule = {
      id: crypto.randomUUID(),
      date: selectedDate,
      startTime,
      endTime,
      blockType,
      subjectId,
      topicId: "",
      taskTitle: taskTitle.trim(),
      isCompleted: false,
      rescheduledCount: 0,
    };
    await setDocument("daily_schedule", block.id, block);
    onScheduleChange([...schedule, block]);
    setAdding(false);
  }

  async function deleteBlock(block: DailySchedule) {
    await deleteDocument("daily_schedule", block.id);
    onScheduleChange(schedule.filter((item) => item.id !== block.id));
  }

  async function saveEdit() {
    if (!editBlock) return;
    await setDocument("daily_schedule", editBlock.id, editBlock);
    onScheduleChange(schedule.map((item) => item.id === editBlock.id ? editBlock : item));
    setEditingId("");
  }

  function icon(blockType: DailySchedule["blockType"]) {
    const base = "h-5 w-5";
    if (blockType === "youtube") return <span className="grid h-9 w-9 place-items-center rounded-xl bg-red-500/10 text-red-400"><Video className={base} /></span>;
    if (blockType === "revision") return <span className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-500/10 text-cyan-400"><BrainCircuit className={base} /></span>;
    if (blockType === "buffer") return <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-500/10 text-amber-400"><Coffee className={base} /></span>;
    return <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-500/10 text-violet-400"><BookOpen className={base} /></span>;
  }

  return (
    <section className="glass rounded-3xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-zinc-500">Study Calendar</p>
          <h2 className="mt-1 text-lg font-semibold">{new Date(`${selectedDate}T12:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" })}</h2>
        </div>

        <div className="mb-4 flex max-w-full flex-wrap items-center gap-2">
          <button onClick={() => setPlanMode("automatic")} className={`rounded-xl px-3 py-2 text-xs ${planMode === "automatic" ? "bg-violet-600 text-white" : "border border-white/10 text-zinc-400"}`}>Automatic AI Plan</button>
          <button onClick={() => setPlanMode("customize")} className={`rounded-xl px-3 py-2 text-xs ${planMode === "customize" ? "bg-violet-600 text-white" : "border border-white/10 text-zinc-400"}`}>Customize Manual Plan</button>
        </div>
        <button onClick={() => setAdding(true)} className="flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-sm text-violet-200">
          <Plus className="h-4 w-4" /> Add block
        </button>
      </div>

      <div className="mb-5 flex gap-2 overflow-x-auto pb-2">
        {dates.slice(0, 28).map((date) => {
          const value = new Date(`${date}T12:00:00`);
          const isExam = examDates.has(date);
          const isInternal = internalExamDates.has(date);
          const isExternal = externalExamDates.has(date);
          return (
            <button key={date} onClick={() => setSelectedDate(date)} className={`min-w-[68px] rounded-2xl border px-2 py-2 text-center ${selectedDate === date ? "border-violet-400/60 bg-violet-500/15" : isExam ? "border-amber-500/30 bg-amber-500/[.06]" : "border-white/[.06] bg-white/[.02]"}`}>
              <span className="block text-[10px] uppercase text-zinc-500">{value.toLocaleDateString("en-IN", { weekday: "short" })}</span>
              <span className="mt-1 block text-sm font-semibold">{value.getDate()}</span>
              {isInternal && <span className="mt-1 block text-[9px] font-bold text-amber-400">INT</span>}
              {isExternal && <span className="mt-1 block text-[9px] font-bold text-violet-300">EXT</span>}
            </button>
          );
        })}
      </div>

      {adding && (
        <div className="mb-4 grid max-w-full gap-2 rounded-2xl border border-violet-500/20 bg-violet-500/[.05] p-3 md:grid-cols-[100px_100px_130px_150px_1fr_auto]">
          <input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} className="rounded-xl border border-white/10 bg-zinc-950 px-2 py-2 text-sm" />
          <input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} className="rounded-xl border border-white/10 bg-zinc-950 px-2 py-2 text-sm" />
          <select value={blockType} onChange={(event) => setBlockType(event.target.value as DailySchedule["blockType"])} className="rounded-xl border border-white/10 bg-zinc-950 px-2 py-2 text-sm">
            <option value="study">Study</option><option value="youtube">YouTube</option><option value="revision">Revision</option><option value="buffer">Buffer</option>
          </select>
          <select value={subjectId} onChange={(event) => { setSubjectId(event.target.value); const subject = subjects.find((item) => item.id === event.target.value); setTaskTitle(subject?.name ? `${subject.name} study` : "Deep study"); }} className="rounded-xl border border-white/10 bg-zinc-950 px-2 py-2 text-sm"><option value="">Subject</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select>
          <input value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} className="rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-sm" />
          <button onClick={() => void addBlock()} className="rounded-xl bg-violet-600 px-3 py-2 text-sm font-semibold">Save</button>
        </div>
      )}

      {blocks.length ? (
        <div className="space-y-3">
          {blocks.map((block) => (
            <div key={block.id} className="flex items-center gap-3 rounded-2xl border border-white/[.06] bg-white/[.025] p-3">
              {editingId === block.id && editBlock ? (
                <>
                  <input type="time" value={editBlock.startTime} onChange={(event) => setEditBlock({ ...editBlock, startTime: event.target.value })} className="w-24 rounded-lg border border-white/10 bg-zinc-950 px-2 py-2 text-xs" />
                  <input type="time" value={editBlock.endTime} onChange={(event) => setEditBlock({ ...editBlock, endTime: event.target.value })} className="w-24 rounded-lg border border-white/10 bg-zinc-950 px-2 py-2 text-xs" />
                  <select value={editBlock.blockType} onChange={(event) => setEditBlock({ ...editBlock, blockType: event.target.value as DailySchedule["blockType"] })} className="rounded-lg border border-white/10 bg-zinc-950 px-2 py-2 text-xs"><option value="study">Study</option><option value="youtube">YouTube</option><option value="revision">Revision</option><option value="buffer">Buffer</option></select>
                  <input value={editBlock.taskTitle} onChange={(event) => setEditBlock({ ...editBlock, taskTitle: event.target.value })} className="min-w-0 flex-1 rounded-lg border border-white/10 bg-zinc-950 px-2 py-2 text-xs" />
                  <button onClick={() => void saveEdit()} className="rounded-lg bg-violet-600 px-3 py-2 text-xs">Save</button>
                  <button onClick={() => setEditingId("")} className="text-xs text-zinc-400">Cancel</button>
                </>
              ) : (
              <>
              {icon(block.blockType)}
              <div className="w-[94px] shrink-0 text-xs text-zinc-400">{block.startTime}<br />{block.endTime}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{block.taskTitle}</p>
                <p className="mt-1 text-[11px] capitalize text-zinc-500">{block.blockType}</p>
                {block.blockType === "youtube" && <CreatorStudyLinker topics={topics} />}
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-400">
                <input type="checkbox" checked={block.isCompleted} onChange={() => void toggleComplete(block)} className="h-4 w-4 accent-violet-500" />
                Done
              </label>
              <button aria-label="Delete block" onClick={() => void deleteBlock(block)} className="grid h-9 w-9 place-items-center rounded-xl text-zinc-500 hover:bg-red-500/10 hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
              <button onClick={() => { setEditingId(block.id); setEditBlock(block); }} className="text-xs text-zinc-400 hover:text-white">Edit</button>
              </>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-white/10 py-14 text-center text-zinc-500">
          <CalendarDays className="mx-auto mb-3 h-7 w-7" />
          No blocks scheduled
        </div>
      )}
    </section>
  );
}
