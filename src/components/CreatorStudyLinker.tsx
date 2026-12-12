"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import type { SyllabusTopic } from "@/types/exam";

export default function CreatorStudyLinker({ topics }: { topics: SyllabusTopic[] }) {
  const [idea, setIdea] = useState("");
  const [loading, setLoading] = useState(false);
  async function generate() {
    setLoading(true);
    const candidates = topics.filter((topic) => topic.isImportant && topic.status !== "revised").slice(0, 3).map((topic) => topic.topicName);
    const prompt = candidates.length ? `Create a 60-second Reel hook about ${candidates.join(", ")}: include thumbnail title and code/diagram points.` : "Create a 60-second Reel hook for a BCA student exam revision.";
    try {
      const response = await fetch("/api/generate-content-idea", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt }) });
      const data = await response.json();
      setIdea(data.idea ?? prompt);
    } catch { setIdea(prompt); } finally { setLoading(false); }
  }
  return (
    <div className="mt-3 rounded-2xl border border-red-500/20 bg-red-500/[.05] p-3"><button onClick={() => void generate()} className="flex items-center gap-2 text-xs font-semibold text-red-300"><Sparkles className="h-4 w-4" />{loading ? "Generating…" : "Generate Study-Linked Content Idea"}</button>{idea && <p className="mt-2 text-xs leading-5 text-zinc-300">{idea}</p>}</div>
  );
}
