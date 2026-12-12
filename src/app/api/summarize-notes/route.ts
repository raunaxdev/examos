import { NextResponse } from "next/server";
import { generateWithFallback } from "@/lib/gemini";

export async function POST(request: Request) {
  try {
    const { markdownContent, topicName } = await request.json();
    if (!String(markdownContent ?? "").trim()) {
      return NextResponse.json({ error: "Notes content is required" }, { status: 400 });
    }
    const prompt = `Create exactly a five-bullet exam cheat-sheet for "${topicName ?? "this topic"}".
Use concise exam-ready bullets containing formulas, definitions, Linux commands, SQL syntax, diagrams, or recall cues where relevant.
Markdown only:
${markdownContent}`;
    const fallback = "- Review the core definitions and formulas\n- Practice the most important diagrams or examples\n- Memorize key Linux commands or SQL syntax\n- Recall unit-wise headings and relationships\n- Test yourself with short-answer questions";
    const text = String(await generateWithFallback(prompt, undefined, fallback)).trim();
    const cheatSheet = text || "- Review the core definitions and formulas\n- Practice the most important diagrams or examples\n- Memorize key Linux commands or SQL syntax\n- Recall unit-wise headings and relationships\n- Test yourself with short-answer questions";
    return NextResponse.json({ aiCheatSheet: cheatSheet });
  } catch (error) {
    console.error("ExamOS summarize-notes route failed", error);
    const fallback = "- Review the core definitions and formulas\n- Practice the most important diagrams or examples\n- Memorize key Linux commands or SQL syntax\n- Recall unit-wise headings and relationships\n- Test yourself with short-answer questions";
    return NextResponse.json({
      aiCheatSheet: fallback,
      warning: error instanceof Error ? error.message : "Gemini fallback used",
    });
  }
}
