"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, LoaderCircle, Upload } from "lucide-react";
import { addDocument, getCollection, updateDocument } from "@/lib/firebase";
import type { PyqAnalysis, Subject, SyllabusTopic } from "@/types/exam";

export default function PyqVaultPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [analyses, setAnalyses] = useState<PyqAnalysis[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [examYear, setExamYear] = useState(String(new Date().getFullYear()));
  const [fileName, setFileName] = useState("");
  const [base64, setBase64] = useState("");
  const [mimeType, setMimeType] = useState("");
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void Promise.all([
      getCollection<Subject>("subjects"),
      getCollection<SyllabusTopic>("syllabus_topics"),
      getCollection<PyqAnalysis>("pyq_analysis"),
    ]).then(([rows, topicRows, analysisRows]) => {
      setSubjects(rows);
      setTopics(topicRows);
      setAnalyses(analysisRows);
      setSubjectId(rows[0]?.id ?? "");
    }).catch(() => setMessage("Configure Firebase to load PYQ records."));
  }, []);

  function chooseFile(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    setMimeType(file.type || "application/pdf");
    const reader = new FileReader();
    reader.onload = () => setBase64(String(reader.result).split(",")[1] ?? "");
    reader.readAsDataURL(file);
  }

  async function analyze() {
    if (!subjectId || !base64) {
      setMessage("Select a subject and upload a PDF or image.");
      return;
    }
    setWorking(true);
    setMessage("");
    try {
      const response = await fetch("/api/analyze-pyq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId, examYear, base64, mimeType,
          syllabusTopics: topics.filter((topic) => topic.subjectId === subjectId),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      await addDocument("pyq_analysis", data);
      const yieldedTopics = new Set(
        (data.importantTopics as Array<{ topic: string }>).map((topic) => topic.topic.toLowerCase()),
      );
      await Promise.all(
        topics
          .filter((topic) => topic.subjectId === subjectId)
          .map((topic) =>
            yieldedTopics.has(topic.topicName.toLowerCase())
              ? updateDocument("syllabus_topics", topic.id, { isImportant: true, pyqFrequency: Math.max(topic.pyqFrequency, 1) })
              : Promise.resolve(),
          ),
      );
      setAnalyses(await getCollection<PyqAnalysis>("pyq_analysis"));
      setMessage("PYQ analysis saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Analysis failed.");
    } finally { setWorking(false); }
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-5 py-6 md:px-8">
      <Link href="/dashboard" className="mb-5 inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-violet-400">PYQ Intelligence</p>
        <h1 className="mt-1 text-2xl font-semibold">PYQ Vault & Exam Crack Guide</h1>
      </div>
      {message && <div className="mb-4 rounded-xl border border-violet-500/20 bg-violet-500/10 px-4 py-3 text-sm text-violet-200">{message}</div>}
      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <section className="glass h-fit rounded-3xl p-5">
          <label className="mb-2 block text-xs uppercase tracking-widest text-zinc-500">Subject</label>
          <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)} className="mb-4 w-full rounded-xl border border-white/10 bg-zinc-900 px-3 py-2.5 text-sm">
            {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
          </select>
          <label className="mb-2 block text-xs uppercase tracking-widest text-zinc-500">Exam Year</label>
          <input value={examYear} onChange={(event) => setExamYear(event.target.value)} className="mb-4 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-sm" />
          <label className="flex cursor-pointer flex-col items-center rounded-2xl border border-dashed border-violet-500/30 bg-violet-500/[.05] px-4 py-8 text-center">
            {fileName ? <FileText className="mb-3 h-8 w-8 text-violet-400" /> : <Upload className="mb-3 h-8 w-8 text-violet-400" />}
            <span className="text-sm">{fileName || "Upload PYQ PDF or image"}</span>
            <input type="file" accept="application/pdf,image/*" className="hidden" onChange={(event) => chooseFile(event.target.files?.[0])} />
          </label>
          <button onClick={() => void analyze()} disabled={working} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold disabled:opacity-50">
            {working ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} Analyze PYQ
          </button>
        </section>
        <section className="space-y-4">
          {analyses.map((analysis) => (
            <article key={analysis.id} className="glass rounded-3xl p-5">
              <div className="mb-4 flex justify-between">
                <h2 className="font-semibold">{subjects.find((subject) => subject.id === analysis.subjectId)?.name ?? "Subject"} · {analysis.examYear}</h2>
                <span className="text-xs text-zinc-500">Exam Guide</span>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-white/[.06] p-4">
                  <h3 className="mb-3 text-sm text-violet-300">High-Yield Topics</h3>
                  {analysis.importantTopics.map((topic, index) => (
                    <div key={index} className="mb-2 flex justify-between gap-3 text-sm"><span>{topic.topic}</span><strong>{topic.marksWeightage}m</strong></div>
                  ))}
                </div>
                <div className="rounded-2xl border border-white/[.06] p-4">
                  <h3 className="mb-3 text-sm text-cyan-300">Repeated Questions</h3>
                  {analysis.repeatedQuestions.map((question, index) => (
                    <p key={index} className="mb-2 text-sm text-zinc-300"><b>{question.type} · {question.unit}:</b> {question.question}</p>
                  ))}
                </div>
                <p className="rounded-2xl border border-white/[.06] p-4 text-sm text-zinc-300"><b className="block mb-2 text-zinc-100">Time Allocation</b>{analysis.timeAllocationAdvice}</p>
                <p className="rounded-2xl border border-white/[.06] p-4 text-sm text-zinc-300"><b className="block mb-2 text-zinc-100">Strategy Guide</b>{analysis.strategyGuide}</p>
              </div>
            </article>
          ))}
          {!analyses.length && <div className="glass rounded-3xl py-24 text-center text-zinc-500">No PYQ analyses yet</div>}
        </section>
      </div>
    </main>
  );
}
