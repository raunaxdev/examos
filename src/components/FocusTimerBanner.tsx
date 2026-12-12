"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BellRing, ChevronDown, Plus, ShieldCheck, X } from "lucide-react";
import type { DailySchedule } from "@/types/exam";
import { getDocument, setDocument } from "@/lib/firebase";

const defaultDomains = ["youtube.com", "instagram.com", "facebook.com", "x.com", "twitter.com", "reddit.com"];

function minutes(time: string) {
  const [hours, minutesPart] = time.split(":").map(Number);
  return hours * 60 + minutesPart;
}

function formatCountdown(totalSeconds: number) {
  const safe = Math.max(0, totalSeconds);
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

export default function FocusTimerBanner({ schedule }: { schedule: DailySchedule[] }) {
  const [now, setNow] = useState(new Date());
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const [manualTopic, setManualTopic] = useState("Pomodoro focus session");
  const [duration, setDuration] = useState(25);
  const [domains, setDomains] = useState(defaultDomains);
  const [popover, setPopover] = useState(false);
  const [domainInput, setDomainInput] = useState("");
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!("Notification" in window)) return;
    if (Notification.permission === "default") void Notification.requestPermission();
  }, []);

  useEffect(() => {
    if (!popover) return;
    const close = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) setPopover(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [popover]);

  useEffect(() => {
    void getDocument<{ blockedDomains?: string[] }>("focus_state", "current").then((state) => {
      if (state?.blockedDomains?.length) setDomains(state.blockedDomains);
    }).catch(() => undefined);
  }, []);

  const scheduledBlock = useMemo(() => {
    const date = now.toISOString().slice(0, 10);
    const time = now.getHours() * 60 + now.getMinutes();
    return schedule.find((block) =>
      block.date === date && block.blockType === "study" && minutes(block.startTime) <= time && time < minutes(block.endTime),
    );
  }, [now, schedule]);

  async function syncState(active: boolean, topic: string, end: Date | null) {
    await setDocument("focus_state", "current", {
      isActiveStudyNow: active,
      currentTopic: topic,
      blockStart: now.toTimeString().slice(0, 5),
      blockEnd: end ? end.toTimeString().slice(0, 5) : "",
      blockedDomains: domains,
      strictMode: true,
    });
  }

  async function startLock() {
    const end = new Date(Date.now() + duration * 60 * 1000);
    setEndsAt(end);
    setManualTopic(scheduledBlock?.taskTitle ?? manualTopic);
    await syncState(true, scheduledBlock?.taskTitle ?? manualTopic, end);
  }

  async function stopLock() {
    const elapsed = endsAt ? Math.max(1, Math.min(duration, Math.ceil((Date.now() - (endsAt.getTime() - duration * 60000)) / 60000))) : duration;
    await logStudyMinutes(elapsed);
    setEndsAt(null);
    await syncState(false, "", null);
  }

  async function logStudyMinutes(minutesSpent: number) {
    if (!minutesSpent) return;
    const date = new Date().toISOString().slice(0, 10);
    const existing = await getDocument<{ studyMinutes?: number }>("daily_stats", date).catch(() => null);
    await setDocument("daily_stats", date, {
      date,
      studyMinutes: (existing?.studyMinutes ?? 0) + minutesSpent,
      pomodoroCount: 1,
      updatedAt: new Date().toISOString(),
    });
  }

  useEffect(() => {
    if (!endsAt) return;
    const delay = Math.max(0, endsAt.getTime() - Date.now());
    const timer = window.setTimeout(() => {
      void logStudyMinutes(duration);
      setEndsAt(null);
      void setDocument("focus_state", "current", { isActiveStudyNow: false, currentTopic: "", blockStart: "", blockEnd: "", blockedDomains: domains, strictMode: true });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [endsAt, duration, domains]);

  useEffect(() => {
    const handler = () => {
      if (document.hidden && (scheduledBlock || endsAt) && "Notification" in window && Notification.permission === "granted") {
        new Notification("ExamOS Strict Focus", {
          body: `Stay on your study tab: ${scheduledBlock?.taskTitle ?? manualTopic}`,
        });
      }
    };
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, [scheduledBlock, endsAt, manualTopic]);

  async function saveDomains(next: string[]) {
    setDomains(next);
    await setDocument("focus_state", "current", {
      isActiveStudyNow: Boolean(scheduledBlock || endsAt),
      currentTopic: scheduledBlock?.taskTitle ?? manualTopic,
      blockStart: now.toTimeString().slice(0, 5),
      blockEnd: endsAt ? endsAt.toTimeString().slice(0, 5) : scheduledBlock?.endTime ?? "",
      blockedDomains: next,
      strictMode: true,
    });
  }

  const countdown = endsAt
    ? Math.floor((endsAt.getTime() - now.getTime()) / 1000)
    : scheduledBlock
      ? Math.floor((Math.max(0, (minutes(scheduledBlock.endTime) - (now.getHours() * 60 + now.getMinutes())) * 60 - now.getSeconds())))
      : 0;
  const active = Boolean(scheduledBlock || (endsAt && endsAt.getTime() > now.getTime()));
  const topic = scheduledBlock?.taskTitle ?? manualTopic;

  return (
    <div className="glass relative mb-5 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3">
      <div className={`grid h-10 w-10 place-items-center rounded-xl ${active ? "bg-emerald-500/15 text-emerald-400" : "bg-zinc-800 text-zinc-500"}`}>
        {active ? <ShieldCheck className="h-5 w-5" /> : <BellRing className="h-5 w-5" />}
      </div>
      <div className="min-w-[180px] flex-1">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500">Live Focus Command</p>
        <p className="truncate text-sm font-medium">{topic}</p>
      </div>
      {active && <div className="rounded-xl border border-white/[.07] bg-black/20 px-3 py-2 font-mono text-lg font-bold text-violet-300">{formatCountdown(countdown)}</div>}
      <span className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${active ? "bg-emerald-500/15 text-emerald-300" : "bg-zinc-800 text-zinc-500"}`}>
        Social Blocker: {active ? "ACTIVE" : "STANDBY"}
      </span>
      <div className="flex items-center gap-2">
        <select value={duration} onChange={(event) => setDuration(Number(event.target.value))} className="rounded-xl border border-white/10 bg-zinc-950 px-2 py-2 text-xs">
          <option value={25}>25m Pomodoro</option>
          <option value={50}>50m Deep Work</option>
          <option value={120}>2h Exam Sprint</option>
        </select>
        {active ? (
          <button onClick={() => void stopLock()} className="rounded-xl border border-red-500/30 px-3 py-2 text-xs text-red-300">Stop Lock</button>
        ) : (
          <button onClick={() => void startLock()} className="rounded-xl bg-violet-600 px-3 py-2 text-xs font-semibold">Start Focus Lock Now</button>
        )}
      </div>
      <div ref={popoverRef} className="relative">
        <button onClick={() => setPopover((value) => !value)} className="flex items-center gap-1 rounded-xl border border-white/10 px-3 py-2 text-xs text-zinc-400">Sites <ChevronDown className="h-3 w-3" /></button>
        {popover && (
          <div className="glass absolute right-0 top-12 z-[70] w-72 rounded-2xl p-3">
            <div className="mb-2 flex gap-2">
              <input value={domainInput} onChange={(event) => setDomainInput(event.target.value)} placeholder="example.com" className="min-w-0 flex-1 rounded-lg border border-white/10 bg-zinc-950 px-2 py-2 text-xs" />
              <button onClick={() => { const value = domainInput.trim().toLowerCase(); if (value && !domains.includes(value)) void saveDomains([...domains, value]); setDomainInput(""); }} className="grid h-8 w-8 place-items-center rounded-lg bg-violet-600"><Plus className="h-4 w-4" /></button>
            </div>
            {domains.map((domain) => (
              <div key={domain} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs text-zinc-300">
                <div className="flex items-center gap-2"><button onClick={() => void saveDomains(domains.filter((item) => item !== domain))} className="relative h-5 w-9 rounded-full bg-violet-600"><span className="absolute right-0.5 top-0.5 h-4 w-4 rounded-full bg-white" /></button>{domain}</div>
                <button onClick={() => void saveDomains(domains.filter((item) => item !== domain))} className="text-zinc-600 hover:text-red-400"><X className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
