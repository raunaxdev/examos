"use client";

import { useEffect, useState } from "react";
import { WandSparkles } from "lucide-react";
import { getDocument, setDocument } from "@/lib/firebase";

export default function ScheduleNotepad({ date, onConvert }: { date: string; onConvert: (lines: Array<{ startTime: string; endTime: string; taskTitle: string }>) => void }) {
  const [text, setText] = useState("");
  useEffect(() => {
    void getDocument<{ markdownContent?: string }>("scratchpad_notes", "default").then((note) => setText(note?.markdownContent ?? "")).catch(() => undefined);
  }, []);
  async function save(value: string) {
    setText(value);
    await setDocument("scratchpad_notes", "default", { markdownContent: value, updatedAt: new Date().toISOString() });
  }
  function convert() {
    const lines = text.split(/\r?\n/).map((line) => line.match(/^(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})\s+(.+)$/)).filter((match): match is RegExpMatchArray => Boolean(match)).map((match) => ({ startTime: match[1], endTime: match[2], taskTitle: match[3].trim() }));
    onConvert(lines);
  }
  return (
    <section className="glass rounded-3xl p-5">
      <div className="mb-3 flex items-center justify-between"><div><p className="text-xs uppercase tracking-widest text-zinc-500">Schedule Scratchpad</p><p className="mt-1 text-sm font-medium">{date}</p></div><button onClick={convert} className="flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs text-violet-200"><WandSparkles className="h-4 w-4" /> Convert Lines</button></div>
      <textarea value={text} onChange={(event) => void save(event.target.value)} placeholder={"19:00 - 21:00 Operating Systems Revision\n21:15 - 21:45 RDBMS Practice"} className="min-h-36 w-full resize-y rounded-2xl border border-white/[.07] bg-zinc-950/70 p-3 font-mono text-sm leading-6 outline-none" />
    </section>
  );
}
