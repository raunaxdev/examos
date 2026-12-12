"use client";

import { useEffect, useState } from "react";
import { Mic, LoaderCircle } from "lucide-react";
import { getCollection, addDocument } from "@/lib/firebase";
import type { SyllabusTopic } from "@/types/exam";

export default function FeynmanPage() {
  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [topicId, setTopicId] = useState("");
  const [explanation, setExplanation] = useState("");
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState<{ masteryScore: number; clarity: string; gaps: string[]; misconceptions: string[] } | null>(null);

  useEffect(() => { void getCollection<SyllabusTopic>("syllabus_topics").then((rows) => { setTopics(rows); setTopicId(rows[0]?.id ?? ""); }).catch(() => undefined); }, []);
  const topic = topics.find((item) => item.id === topicId);

  function startVoice() {
    const SpeechRecognition = (window as unknown as { SpeechRecognition?: new () => { start: () => void; onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void } }).SpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.onresult = (event) => setExplanation((value) => `${value} ${event.results[0][0].transcript}`.trim());
    recognition.start();
  }

  async function evaluate() {
    if (!explanation.trim()) return;
    setWorking(true);
    try {
      const response = await fetch("/api/evaluate-feynman", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topicName: topic?.topicName ?? "Selected topic", explanation }) });
      const data = await response.json();
      setResult(data);
      await addDocument("feynman_attempts", { topicId, topicName: topic?.topicName ?? "", explanation, ...data, createdAt: new Date().toISOString() });
    } finally { setWorking(false); }
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] min-w-0 px-4 py-6">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-violet-400">Teach-to-Learn</p><h1 className="mt-1 text-2xl font-semibold">Feynman Explain Mode</h1>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="glass rounded-3xl p-5"><select value={topicId} onChange={(event) => setTopicId(event.target.value)} className="mb-3 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm"><option value="">Select syllabus topic</option>{topics.map((item) => <option key={item.id} value={item.id}>{item.topicName}</option>)}</select><textarea value={explanation} onChange={(event) => setExplanation(event.target.value)} placeholder="Explain this concept in simple words, as if teaching a beginner..." className="min-h-72 w-full rounded-2xl border border-white/10 bg-zinc-950 p-4 text-sm" /><div className="mt-3 flex gap-2"><button onClick={startVoice} className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-sm"><Mic className="h-4 w-4" /> Voice</button><button onClick={() => void evaluate()} disabled={working} className="ml-auto flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold">{working ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}Evaluate Explanation</button></div></section>
        <section className="glass rounded-3xl p-5">{result ? <div><p className="text-xs uppercase tracking-widest text-zinc-500">Concept Mastery</p><p className="mt-2 text-5xl font-bold text-violet-300">{result.masteryScore}%</p><p className="mt-4 text-sm text-zinc-300">{result.clarity}</p><div className="mt-4 grid gap-3 md:grid-cols-2"><div className="rounded-2xl border border-white/[.06] p-4"><p className="mb-2 text-sm text-amber-300">Knowledge Gaps</p>{result.gaps.map((item, index) => <p key={index} className="text-sm">• {item}</p>)}</div><div className="rounded-2xl border border-white/[.06] p-4"><p className="mb-2 text-sm text-red-300">Misconceptions</p>{result.misconceptions.map((item, index) => <p key={index} className="text-sm">• {item}</p>)}</div></div></div> : <div className="grid min-h-72 place-items-center text-zinc-500">Explain a concept to begin AI evaluation</div>}</section>
      </div>
    </main>
  );
}
