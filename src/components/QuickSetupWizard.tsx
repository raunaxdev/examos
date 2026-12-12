"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, WandSparkles, X } from "lucide-react";
import { addDocument } from "@/lib/firebase";

export default function QuickSetupWizard({ open, onClose, onComplete }: { open: boolean; onClose: () => void; onComplete: () => void }) {
  const [step, setStep] = useState(1);
  const [subjects, setSubjects] = useState([{ name: "", code: "", examDate: "", internalExamDate: "", internalExamTime: "", examShift: "", difficultyWeight: 3 }]);
  const [syllabus, setSyllabus] = useState<Record<number, string>>({});
  const [youtubeStart, setYoutubeStart] = useState("18:00");
  const [youtubeEnd, setYoutubeEnd] = useState("20:00");
  const [studyHours, setStudyHours] = useState(6);
  if (!open) return null;

  async function finish() {
    for (let index = 0; index < subjects.length; index += 1) {
      const subject = subjects[index];
      if (!subject.name.trim()) continue;
      const reference = await addDocument("subjects", { name: subject.name.trim(), code: subject.code.trim(), examDate: subject.examDate, internalExamDate: subject.internalExamDate, internalExamTime: subject.internalExamTime, examShift: subject.examShift, difficultyWeight: subject.difficultyWeight, allocatedHoursTotal: 0, readinessScore: 0 });
      const lines = (syllabus[index] ?? "").split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean);
      for (const [unitIndex, topicName] of lines.entries()) {
        await addDocument("syllabus_topics", { subjectId: reference.id, unitNumber: Math.floor(unitIndex / 5) + 1, topicName, estimatedHours: 2, isImportant: false, pyqFrequency: 0, status: "pending", lastStudiedAt: "" });
      }
    }
    localStorage.setItem("examos-routine-v5", JSON.stringify({ youtubeStart, youtubeEnd, dailyStudyHours: studyHours, studyWindows: ["Morning", "Afternoon", "Night"], revisionMinutes: 45, bufferMinutes: 30 }));
    onComplete();
  }

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/75 p-4 backdrop-blur-md">
      <section className="glass max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl p-5">
        <div className="mb-5 flex items-center justify-between"><div><p className="text-xs uppercase tracking-widest text-violet-400">Quick Setup · {step}/3</p><h2 className="mt-1 text-xl font-semibold">Onboard ExamOS</h2></div><button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-zinc-400"><X className="h-5 w-5" /></button></div>
        {step === 1 && (
          <div className="space-y-3">
            {subjects.map((subject, index) => (
              <div key={index} className="grid min-w-0 gap-2 rounded-2xl border border-white/[.06] p-3 md:grid-cols-2">
                <input value={subject.name} onChange={(event) => setSubjects((rows) => rows.map((row, i) => i === index ? { ...row, name: event.target.value } : row))} placeholder="Subject name" className="rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-sm" />
                <input value={subject.code} onChange={(event) => setSubjects((rows) => rows.map((row, i) => i === index ? { ...row, code: event.target.value } : row))} placeholder="Code" className="rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-sm" />
                <input type="date" aria-label="External exam date" value={subject.examDate} onChange={(event) => setSubjects((rows) => rows.map((row, i) => i === index ? { ...row, examDate: event.target.value } : row))} className="rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-sm" />
                <input type="date" aria-label="Internal exam date" value={subject.internalExamDate} onChange={(event) => setSubjects((rows) => rows.map((row, i) => i === index ? { ...row, internalExamDate: event.target.value } : row))} className="rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-sm" />
                <input value={subject.internalExamTime} onChange={(event) => setSubjects((rows) => rows.map((row, i) => i === index ? { ...row, internalExamTime: event.target.value } : row))} placeholder="Internal time" className="rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-sm" />
                <select value={subject.difficultyWeight} onChange={(event) => setSubjects((rows) => rows.map((row, i) => i === index ? { ...row, difficultyWeight: Number(event.target.value) } : row))} className="rounded-xl border border-white/10 bg-zinc-950 px-2 py-2 text-sm">{[1,2,3,4,5].map((value) => <option key={value}>{value}</option>)}</select>
              </div>
            ))}
            <button onClick={() => setSubjects((rows) => [...rows, { name: "", code: "", examDate: "", internalExamDate: "", internalExamTime: "", examShift: "", difficultyWeight: 3 }])} className="rounded-xl border border-white/10 px-3 py-2 text-sm">+ Add Subject</button>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-3">{subjects.filter((subject) => subject.name.trim()).map((subject, index) => <label key={index} className="block text-sm text-zinc-400">{subject.name}<textarea value={syllabus[index] ?? ""} onChange={(event) => setSyllabus((rows) => ({ ...rows, [index]: event.target.value }))} placeholder="Paste syllabus topics separated by lines or commas" className="mt-2 min-h-28 w-full rounded-2xl border border-white/10 bg-zinc-950 p-3 text-sm" /></label>)}</div>
        )}
        {step === 3 && (
          <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm text-zinc-400">YouTube start<input type="time" value={youtubeStart} onChange={(event) => setYoutubeStart(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-white" /></label><label className="text-sm text-zinc-400">YouTube end<input type="time" value={youtubeEnd} onChange={(event) => setYoutubeEnd(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-white" /></label><label className="text-sm text-zinc-400">Daily study hours<input type="number" min="1" max="12" value={studyHours} onChange={(event) => setStudyHours(Number(event.target.value))} className="mt-2 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-white" /></label></div>
        )}
        <div className="mt-5 flex justify-between"><button disabled={step === 1} onClick={() => setStep((value) => value - 1)} className="flex items-center gap-1 rounded-xl border border-white/10 px-3 py-2 text-sm disabled:opacity-40"><ChevronLeft className="h-4 w-4" /> Back</button>{step < 3 ? <button onClick={() => setStep((value) => value + 1)} className="flex items-center gap-1 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold">Next <ChevronRight className="h-4 w-4" /></button> : <button onClick={() => void finish()} className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold"><WandSparkles className="h-4 w-4" /> Auto-Generate</button>}</div>
      </section>
    </div>
  );
}
