import { NextResponse } from "next/server";
import { generateWithFallback, parseJsonResponse } from "@/lib/gemini";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { subjectId, examYear, base64, mimeType, syllabusTopics = [] } = body as {
      subjectId: string;
      examYear: string;
      base64: string;
      mimeType: string;
      syllabusTopics: Array<{ topicName: string; isImportant: boolean }>;
    };
    if (!base64) return NextResponse.json({ error: "PYQ file is required" }, { status: 400 });

    const prompt = [
        {
          inlineData: { data: base64, mimeType: mimeType || "application/pdf" },
        },
        {
          text: `Analyze this PYQ document and return only strict JSON:
{"importantTopics":[{"topic":"string","frequencyScore":1,"marksWeightage":1}],"repeatedQuestions":[{"question":"string","type":"Long|Short","unit":"string"}],"timeAllocationAdvice":"string","strategyGuide":"string"}
Exam year: ${examYear}
Syllabus: ${JSON.stringify(syllabusTopics)}
Extract repeated long and short questions, high-yield topics, marks weightage, time allocation, diagrams/queries/commands to memorize, and an exam-hall guide.`,
        },
      ];
    const fallback = {
      importantTopics: syllabusTopics.filter((topic) => topic.isImportant).slice(0, 5).map((topic) => ({
        topic: topic.topicName,
        frequencyScore: 3,
        marksWeightage: 10,
      })),
      repeatedQuestions: [],
      timeAllocationAdvice: "Allocate time to the highest-frequency topics first, then reserve 20 minutes for diagrams, queries, commands, and revision.",
      strategyGuide: "Study important topics first, revise formulas and definitions, practice diagrams/queries/commands, and keep 15 minutes for final recall.",
    };
    const generated = await generateWithFallback(prompt, undefined, JSON.stringify(fallback));
    const analysis = parseJsonResponse(typeof generated === "string" ? generated : JSON.stringify(generated), fallback);
    return NextResponse.json({ ...analysis, id: crypto.randomUUID(), subjectId, examYear });
  } catch (error) {
    console.error("ExamOS analyze-pyq route failed", error);
    return NextResponse.json({
      id: crypto.randomUUID(),
      subjectId: "",
      examYear: "",
      importantTopics: [],
      repeatedQuestions: [],
      timeAllocationAdvice: "Allocate time to high-frequency topics first and reserve time for diagrams, queries, commands, and revision.",
      strategyGuide: "Study important topics first, practice recurring questions, and keep 15 minutes for final recall.",
      warning: error instanceof Error ? error.message : "Gemini fallback used",
    });
  }
}
