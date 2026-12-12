"use client";

import { useState } from "react";
import { Clock3, X } from "lucide-react";

export interface RoutinePreferences {
  youtubeStart: string;
  youtubeEnd: string;
  dailyStudyHours: number;
  studyWindows: Array<"Morning" | "Afternoon" | "Night">;
  revisionMinutes: number;
  bufferMinutes: number;
}

const defaults: RoutinePreferences = {
  youtubeStart: "18:00",
  youtubeEnd: "20:00",
  dailyStudyHours: 6,
  studyWindows: ["Morning", "Afternoon", "Night"],
  revisionMinutes: 45,
  bufferMinutes: 30,
};

export default function RoutineSettingsModal({
  open,
  onClose,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (preferences: RoutinePreferences) => void;
}) {
  const [preferences, setPreferences] = useState<RoutinePreferences>(() => {
    if (typeof window === "undefined") return defaults;
    try { return JSON.parse(localStorage.getItem("examos-routine-v4") ?? "null") as RoutinePreferences ?? defaults; } catch { return defaults; }
  });

  if (!open) return null;

  function save() {
    localStorage.setItem("examos-routine-v4", JSON.stringify(preferences));
    onSave(preferences);
  }

  function toggleWindow(windowName: "Morning" | "Afternoon" | "Night") {
    setPreferences((current) => ({
      ...current,
      studyWindows: current.studyWindows.includes(windowName)
        ? current.studyWindows.filter((item) => item !== windowName)
        : [...current.studyWindows, windowName],
    }));
  }

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/75 p-4 backdrop-blur-md">
      <section className="glass w-full max-w-lg rounded-3xl p-5">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-violet-400">Daily Routine</p>
            <h2 className="mt-1 text-xl font-semibold">Routine Settings</h2>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-zinc-400 hover:bg-white/5"><X className="h-5 w-5" /></button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-zinc-400">YouTube start
            <input type="time" value={preferences.youtubeStart} onChange={(event) => setPreferences({ ...preferences, youtubeStart: event.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-white" />
          </label>
          <label className="text-sm text-zinc-400">YouTube end
            <input type="time" value={preferences.youtubeEnd} onChange={(event) => setPreferences({ ...preferences, youtubeEnd: event.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-white" />
          </label>
          <label className="text-sm text-zinc-400">Deep study target (hours)
            <input type="number" min="1" max="12" value={preferences.dailyStudyHours} onChange={(event) => setPreferences({ ...preferences, dailyStudyHours: Number(event.target.value) })} className="mt-2 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-white" />
          </label>
          <label className="text-sm text-zinc-400">Night revision (minutes)
            <input type="number" min="15" max="180" value={preferences.revisionMinutes} onChange={(event) => setPreferences({ ...preferences, revisionMinutes: Number(event.target.value) })} className="mt-2 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-white" />
          </label>
          <label className="text-sm text-zinc-400">Buffer duration (minutes)
            <input type="number" min="10" max="120" value={preferences.bufferMinutes} onChange={(event) => setPreferences({ ...preferences, bufferMinutes: Number(event.target.value) })} className="mt-2 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-white" />
          </label>
        </div>

        <div className="mt-4">
          <p className="mb-2 text-sm text-zinc-400">Preferred study windows</p>
          <div className="grid grid-cols-3 gap-2">
            {(["Morning", "Afternoon", "Night"] as const).map((windowName) => (
              <button key={windowName} onClick={() => toggleWindow(windowName)} className={`rounded-xl border px-3 py-2.5 text-sm ${preferences.studyWindows.includes(windowName) ? "border-violet-500/50 bg-violet-500/15 text-violet-200" : "border-white/10 text-zinc-500"}`}>
                {windowName}
              </button>
            ))}
          </div>
        </div>

        <button onClick={save} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold">
          <Clock3 className="h-4 w-4" /> Save Routine
        </button>
      </section>
    </div>
  );
}
