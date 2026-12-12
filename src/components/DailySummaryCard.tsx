"use client";

import type { DailySchedule, SyllabusTopic } from "@/types/exam";

export default function DailySummaryCard({
  schedule,
  topics,
  targetHours,
  pomodoroMinutes,
}: {
  schedule: DailySchedule[];
  topics: SyllabusTopic[];
  targetHours: number;
  pomodoroMinutes: number;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const todayBlocks = schedule.filter((block) => block.date === today);
  const completedBlocks = todayBlocks.filter((block) => block.isCompleted);
  const completedSubjects = todayBlocks.filter((block) => block.isCompleted && block.taskTitle).map((block) => block.taskTitle);
  const revisedTopics = topics.filter((topic) => topic.status === "completed" || topic.status === "revised").map((topic) => topic.topicName);
  const studiedMinutes = completedBlocks.filter((block) => block.blockType === "study").reduce((sum, block) => {
    const [sh, sm] = block.startTime.split(":").map(Number);
    const [eh, em] = block.endTime.split(":").map(Number);
    return sum + Math.max(0, eh * 60 + em - (sh * 60 + sm));
  }, 0) + pomodoroMinutes;
  const remaining = Math.max(0, targetHours * 60 - studiedMinutes);
  const progress = Math.min(100, Math.round((studiedMinutes / Math.max(1, targetHours * 60)) * 100));

  return (
    <section className="glass mb-5 rounded-3xl p-5">
      <div className="grid gap-5 md:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <p className="text-xs uppercase tracking-widest text-violet-400">Today&apos;s Study Summary</p>
          <p className="mt-2 text-2xl font-bold">{Math.floor(studiedMinutes / 60)}h {studiedMinutes % 60}m <span className="text-sm font-normal text-zinc-500">/ {targetHours}h target</span></p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-800"><div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-400" style={{ width: `${progress}%` }} /></div>
        </div>
        <div>
          <p className="text-xs uppercase tracking-widest text-zinc-500">Today&apos;s Learning</p>
          <div className="mt-2 flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">
            {[...new Set([...completedSubjects, ...revisedTopics])].slice(0, 10).map((item) => (
              <span key={item} className="rounded-lg border border-violet-500/20 bg-violet-500/10 px-2 py-1 text-xs text-violet-200">{item}</span>
            ))}
            {!completedSubjects.length && !revisedTopics.length && <span className="text-sm text-zinc-600">Nothing completed yet</span>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-white/[.06] p-3"><p className="text-xs text-zinc-500">Blocks Completed</p><p className="mt-1 text-lg font-bold">{completedBlocks.length} / {todayBlocks.length}</p></div>
          <div className="rounded-2xl border border-white/[.06] p-3"><p className="text-xs text-zinc-500">Remaining</p><p className="mt-1 text-lg font-bold">{Math.floor(remaining / 60)}h {remaining % 60}m</p></div>
        </div>
      </div>
    </section>
  );
}
