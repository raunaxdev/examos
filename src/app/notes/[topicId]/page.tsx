"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, LoaderCircle, Sparkles, Sunrise } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getCollection, setDocument } from "@/lib/firebase";
import type { SyllabusTopic, TopicNote } from "@/types/exam";

export default function TopicNotesPage() {
  const params = useParams<{ topicId: string }>();
  const routeTopicId = params.topicId;
  const [topicId, setTopicId] = useState(routeTopicId === "overview" ? "" : routeTopicId);
  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [markdownContent, setMarkdownContent] = useState("");
  const [aiCheatSheet, setAiCheatSheet] = useState("");
  const [morningMode, setMorningMode] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void Promise.all([
      getCollection<SyllabusTopic>("syllabus_topics"),
      getCollection<TopicNote>("topic_notes"),
    ]).then(([topicRows, noteRows]) => {
      setTopics(topicRows);
      const selectedId = routeTopicId === "overview" ? topicRows[0]?.id ?? "" : routeTopicId;
      setTopicId(selectedId);
      const note = noteRows.find((row) => row.topicId === selectedId);
      setMarkdownContent(note?.markdownContent ?? "");
      setAiCheatSheet(note?.aiCheatSheet ?? "");
    }).catch(() => setMessage("Configure Firebase to load and save notes."));
  }, [routeTopicId]);

  useEffect(() => {
    if (!topicId) return;
    void getCollection<TopicNote>("topic_notes").then((noteRows) => {
      const note = noteRows.find((row) => row.topicId === topicId);
      setMarkdownContent(note?.markdownContent ?? "");
      setAiCheatSheet(note?.aiCheatSheet ?? "");
    }).catch(() => setMessage("Configure Firebase to load and save notes."));
  }, [topicId]);

  const topic = useMemo(
    () => topics.find((row) => row.id === topicId),
    [topics, topicId],
  );

  async function saveNote() {
    await setDocument<TopicNote>("topic_notes", topicId, {
      id: topicId,
      topicId,
      markdownContent,
      aiCheatSheet,
      updatedAt: new Date().toISOString(),
    });
    setMessage("Notes saved.");
  }

  async function generateCheatSheet() {
    setWorking(true);
    setMessage("");
    try {
      const response = await fetch("/api/summarize-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdownContent, topicName: topic?.topicName ?? "Exam Topic" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setAiCheatSheet(data.aiCheatSheet);
      await setDocument<TopicNote>("topic_notes", topicId, {
        id: topicId,
        topicId,
        markdownContent,
        aiCheatSheet: data.aiCheatSheet,
        updatedAt: new Date().toISOString(),
      });
      setMessage("Five-bullet cheat-sheet generated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Cheat-sheet generation failed.");
    } finally { setWorking(false); }
  }

  return (
    <main className="mx-auto min-h-screen max-w-[1500px] px-5 py-6 md:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>
        <button onClick={() => setMorningMode((value) => !value)} className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${morningMode ? "border-amber-400/40 bg-amber-400/10 text-amber-200" : "border-white/10 text-zinc-400"}`}>
          <Sunrise className="h-4 w-4" /> Exam-Day Morning Mode
        </button>
      </div>
      <h1 className="mb-5 text-2xl font-semibold">{topic?.topicName ?? "Topic Notes"}</h1>
      {message && <div className="mb-4 rounded-xl border border-violet-500/20 bg-violet-500/10 px-4 py-3 text-sm text-violet-200">{message}</div>}
      {topics.length > 0 && (
        <div className="glass mb-5 flex gap-2 overflow-x-auto rounded-2xl p-2">
          {topics.map((item) => (
            <button
              key={item.id}
              onClick={() => setTopicId(item.id)}
              className={`whitespace-nowrap rounded-xl px-3 py-2 text-xs ${topicId === item.id ? "bg-violet-600 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-white"}`}
            >
              {item.topicName}
            </button>
          ))}
        </div>
      )}
      {morningMode ? (
        <section className="glass mx-auto max-w-3xl rounded-3xl p-7">
          <p className="mb-4 text-xs uppercase tracking-[0.22em] text-amber-300">Rapid Revision</p>
          <div className="prose prose-invert max-w-none">
            {aiCheatSheet ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{aiCheatSheet}</ReactMarkdown> : <p className="text-zinc-500">Generate a cheat-sheet to enter Morning Mode.</p>}
          </div>
        </section>
      ) : (
        <div className="grid min-h-[650px] overflow-hidden rounded-3xl border border-white/[.08] lg:grid-cols-2">
          <textarea
            value={markdownContent}
            onChange={(event) => setMarkdownContent(event.target.value)}
            onBlur={() => void saveNote()}
            placeholder="# Start your topic notes..."
            className="min-h-[650px] resize-none border-r border-white/[.08] bg-zinc-950/70 p-6 font-mono text-sm leading-7 text-zinc-200 outline-none"
          />
          <div className="bg-black/20 p-6">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-xs uppercase tracking-widest text-zinc-500">Live Preview</p>
              <button onClick={() => void generateCheatSheet()} disabled={working} className="flex items-center gap-2 rounded-xl bg-violet-600 px-3 py-2 text-xs font-semibold disabled:opacity-50">
                {working ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} 5-Bullet Cheat-Sheet
              </button>
            </div>
            <article className="prose prose-invert max-w-none">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdownContent}</ReactMarkdown>
            </article>
            {aiCheatSheet && (
              <div className="mt-6 rounded-2xl border border-violet-500/20 bg-violet-500/[.05] p-4">
                <p className="mb-3 text-xs uppercase tracking-widest text-violet-300">AI Cheat-Sheet</p>
                <div className="prose prose-invert max-w-none prose-p:my-1">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{aiCheatSheet}</ReactMarkdown>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
