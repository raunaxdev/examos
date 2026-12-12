import { NextResponse } from "next/server";
import { generateWithFallback, parseJsonResponse } from "@/lib/gemini";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fallback = { score: 0, strengths: ["Answer submitted for structured evaluation"], missingKeywords: ["Add subject-specific keywords and diagrams"], modelAnswer: "Write a structured university-style answer with definitions, steps, diagrams or SQL/commands, and a conclusion." };
    const prompt = `Grade this university exam answer as a 15-mark examiner.
Question: ${body.question}
Marks: ${body.maxMarks ?? 15}
Answer: ${body.answer}
Return strict JSON only: {"score":number,"strengths":["string"],"missingKeywords":["string"],"modelAnswer":"string"}`
    const generated = await generateWithFallback(prompt, { responseMimeType: "application/json" }, JSON.stringify(fallback));
    return NextResponse.json(parseJsonResponse(typeof generated === "string" ? generated : JSON.stringify(generated), fallback));
  } catch (error) {
    console.error("ExamOS grade-answer failed", error);
    return NextResponse.json({ score: 0, strengths: [], missingKeywords: ["Evaluation service unavailable"], modelAnswer: "Retry after configuring the Gemini API key." });
  }
}
