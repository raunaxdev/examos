import { NextResponse } from "next/server";
import { generateWithFallback, parseJsonResponse } from "@/lib/gemini";

export async function POST(request: Request) {
  try {
    const { topicName, explanation } = await request.json();
    const fallback = { masteryScore: 0, clarity: "Add a simple definition and a beginner example.", gaps: ["Explain the concept from fundamentals"], misconceptions: ["Check terminology and relationships"] };
    const prompt = `Evaluate this Feynman-style explanation for the syllabus topic "${topicName}".
Explanation: ${explanation}
Return strict JSON: {"masteryScore":number,"clarity":"string","gaps":["string"],"misconceptions":["string"]}`;
    const generated = await generateWithFallback(prompt, { responseMimeType: "application/json" }, JSON.stringify(fallback));
    return NextResponse.json(parseJsonResponse(typeof generated === "string" ? generated : JSON.stringify(generated), fallback));
  } catch (error) {
    console.error("ExamOS Feynman evaluation failed", error);
    return NextResponse.json({ masteryScore: 0, clarity: "Retry evaluation", gaps: ["AI service unavailable"], misconceptions: [] });
  }
}
