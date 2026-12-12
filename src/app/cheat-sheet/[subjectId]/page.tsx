"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Printer } from "lucide-react";
import { getCollection } from "@/lib/firebase";
import type { PyqAnalysis, Subject, SyllabusTopic, TopicNote } from "@/types/exam";

export default function CheatSheetPage() {
  const params = useParams<{ subjectId: string }>();
  const [subject, setSubject] = useState<Subject | null>(null);
  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [pyqs, setPyqs] = useState<PyqAnalysis[]>([]);
  const [notes, setNotes] = useState<TopicNote[]>([]);
  useEffect(() => {
    void Promise.all([getCollection<Subject>("subjects"), getCollection<SyllabusTopic>("syllabus_topics"), getCollection<PyqAnalysis>("pyq_analysis"), getCollection<TopicNote>("topic_notes")]).then(([subjects, syllabus, analyses, savedNotes]) => {
      setSubject(subjects.find((item) => item.id === params.subjectId) ?? null);
      setTopics(syllabus.filter((item) => item.subjectId === params.subjectId && item.isImportant));
      setPyqs(analyses.filter((item) => item.subjectId === params.subjectId));
      setNotes(savedNotes);
    }).catch(() => undefined);
  }, [params.subjectId]);
  return (
    <main className="mx-auto w-full max-w-[1000px] px-4 py-6 print:max-w-none print:px-0 print:py-0">
      <button onClick={() => window.print()} className="mb-4 flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold print:hidden"><Printer className="h-4 w-4" /> Print / Save as PDF</button>
      <article className="rounded-2xl border border-white/10 bg-white p-6 text-zinc-950 print:border-0 print:p-2">
        <h1 className="text-2xl font-bold">{subject?.name ?? "Subject"} · Master Cheat-Sheet</h1>
        <p className="mt-1 text-sm text-zinc-600">Exam: {subject?.examDate ?? "Not set"} · Code: {subject?.code ?? "-"}</p>
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <section><h2 className="mb-2 font-bold">Important Topics</h2>{topics.map((topic) => <p key={topic.id}>• {topic.topicName}</p>)}</section>
          <section><h2 className="mb-2 font-bold">PYQ Questions</h2>{pyqs.flatMap((pyq) => pyq.repeatedQuestions).slice(0, 12).map((question, index) => <p key={index}>• {question.question}</p>)}</section>
          <section className="col-span-2"><h2 className="mb-2 font-bold">Saved Exam Notes</h2>{notes.filter((note) => topics.some((topic) => topic.id === note.topicId)).slice(0, 8).map((note) => <p key={note.id} className="mb-1">{note.aiCheatSheet || note.markdownContent}</p>)}</section>
        </div>
      </article>
      <style>{`@media print { @page { size: A4; margin: 10mm; } body { background:white!important; } nav { display:none!important; } }`}</style>
    </main>
  );
}
