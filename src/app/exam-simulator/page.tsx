"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, Upload } from "lucide-react";
import { addDocument, getCollection } from "@/lib/firebase";
import type { Subject } from "@/types/exam";

export default function ExamSimulatorPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [imageName, setImageName] = useState("");
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState<{ score: number; strengths: string[]; missingKeywords: string[]; modelAnswer: string } | null>(null);

  useEffect(() => {
    void getCollection<Subject>("subjects").then((rows) => { setSubjects(rows); setSubjectId(rows[0]?.id ?? ""); }).catch(() => undefined);
  }, []);

  function chooseImage(file?: File) {
    if (!file) return;
    setImageName(file.name);
  }

  async function grade() {
    if (!question.trim() || (!answer.trim() && !imageName)) return;
    setWorking(true);
    try {
      const response = await fetch("/api/grade-answer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, answer: answer || "Handwritten answer photo uploaded: " + imageName, maxMarks: 15, subjectId }) });
      const data = await response.json();
      setResult(data);
      await addDocument("answer_evaluations", { subjectId, question, answer, imageName, ...data, createdAt: new Date().toISOString() });
    } finally { setWorking(false); }
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] min-w-0 px-4 py-6">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-violet-400">15-Mark University Grader</p>
      <h1 className="mt-1 text-2xl font-semibold">Exam-Hall Answer Simulator</h1>
      <div className="mt-5 grid min-w-0 gap-5 lg:grid-cols-2">
        <section className="glass min-w-0 rounded-3xl p-5">
          <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)} className="mb-3 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm"><option value="">Select subject</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select>
          <textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Paste or enter the 15-mark PYQ question" className="mb-3 min-h-24 w-full rounded-2xl border border-white/10 bg-zinc-950 p-3 text-sm" />
          <textarea value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Type your answer as it would appear in the exam" className="min-h-64 w-full rounded-2xl border border-white/10 bg-zinc-950 p-3 text-sm" />
          <label className="mt-3 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-violet-500/30 px-3 py-3 text-sm text-zinc-400"><Upload className="h-4 w-4" />{imageName || "Upload handwritten answer photo"}<input type="file" accept="image/*" className="hidden" onChange={(event) => chooseImage(event.target.files?.[0])} /></label>
          <button onClick={() => void grade()} disabled={working} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold">{working ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}Grade Answer</button>
        </section>
        <section className="glass min-w-0 rounded-3xl p-5">
          {result ? <div><p className="text-xs uppercase tracking-widest text-zinc-500">Examiner Score</p><p className="mt-2 text-5xl font-bold text-violet-300">{result.score}<span className="text-xl text-zinc-500"> / 15</span></p><div className="mt-5 grid gap-3 md:grid-cols-2"><div className="rounded-2xl border border-white/[.06] p-4"><p className="mb-2 text-sm text-emerald-300">Strengths</p>{result.strengths.map((item, index) => <p key={index} className="mb-1 text-sm text-zinc-300">• {item}</p>)}</div><div className="rounded-2xl border border-white/[.06] p-4"><p className="mb-2 text-sm text-amber-300">Missing Keywords / Diagrams</p>{result.missingKeywords.map((item, index) => <p key={index} className="mb-1 text-sm text-zinc-300">• {item}</p>)}</div></div><div className="mt-3 rounded-2xl border border-violet-500/20 bg-violet-500/[.05] p-4"><p className="mb-2 text-sm text-violet-300">High-Scoring Model Answer</p><p className="whitespace-pre-wrap text-sm leading-6 text-zinc-300">{result.modelAnswer}</p></div></div> : <div className="grid min-h-96 place-items-center text-zinc-500">Submit an answer to receive examiner feedback</div>}
        </section>
      </div>
    </main>
  );
}
