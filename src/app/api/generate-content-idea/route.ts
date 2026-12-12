import { NextResponse } from "next/server";
import { generateWithFallback } from "@/lib/gemini";

export async function POST(request: Request) {
  try {
    const { prompt } = await request.json();
    const fallback = "Hook: Stop losing marks on this topic! Thumbnail: 60-Second Exam Revision. Points: definition, one example, diagram or command, common exam trap.";
    const result = await generateWithFallback(String(prompt ?? "Generate a study-linked Reel"), undefined, fallback);
    return NextResponse.json({ idea: typeof result === "string" ? result : fallback });
  } catch (error) {
    return NextResponse.json({ idea: "Hook: Stop losing marks on this topic! Thumbnail: 60-Second Exam Revision. Points: definition, example, diagram or command.", warning: error instanceof Error ? error.message : "Fallback used" });
  }
}
