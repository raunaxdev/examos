import { NextResponse } from "next/server";
import { generateJson } from "@/lib/gemini";
import type { DailySchedule, Subject, SyllabusTopic } from "@/types/exam";
import { listFirestoreCollection, setFirestoreDocument } from "@/lib/firestore-rest";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    let schedule = (body.schedule ?? []) as DailySchedule[];
    let subjects = (body.subjects ?? []) as Subject[];
    let topics = (body.syllabusTopics ?? []) as SyllabusTopic[];
    if (!schedule.length) schedule = await listFirestoreCollection<DailySchedule>("daily_schedule");
    if (!subjects.length) subjects = await listFirestoreCollection<Subject>("subjects");
    if (!topics.length) topics = await listFirestoreCollection<SyllabusTopic>("syllabus_topics");
    const today = new Date().toISOString().slice(0, 10);
    const missed = schedule.filter((block) => block.blockType === "study" && block.date <= today && !block.isCompleted);
    if (!missed.length) return NextResponse.json({ schedule, missedCount: 0 });

    const routine = body.routine ?? {};
    const prompt = `You are ExamOS v4.0 missed-task rebalancer.
Return strict JSON with key "schedule". Rebalance the complete supplied schedule.
Missed blocks: ${JSON.stringify(missed)}
Subjects: ${JSON.stringify(subjects)}
Topics: ${JSON.stringify(topics)}
Full schedule: ${JSON.stringify(schedule)}
Today: ${today}
Configured routine: ${JSON.stringify(routine)}
Rules:
- Move missed work only into buffer or low-priority slots in the next 3 days.
- Preserve every fixed YouTube block and protected YouTube window.
- For near exams, compress non-important topics and prioritize important/unfinished topics.
- Increment rescheduledCount for moved blocks.
- Return valid JSON only.`;

    const fallback = schedule.map((block) => ({ ...block }));
    const nextDay = new Date();
    nextDay.setDate(nextDay.getDate() + 1);
    for (const missedBlock of missed) {
      const targetDate = nextDay.toISOString().slice(0, 10);
      const buffer = fallback.find((block) => block.date === targetDate && block.blockType === "buffer");
      const index = fallback.findIndex((block) => block.id === missedBlock.id);
      if (index >= 0) {
        fallback[index] = {
          ...fallback[index],
          date: targetDate,
          startTime: buffer?.startTime ?? "21:45",
          endTime: buffer?.endTime ?? "22:15",
          blockType: "study",
          rescheduledCount: missedBlock.rescheduledCount + 1,
        };
        nextDay.setDate(nextDay.getDate() + 1);
      }
    }
    const result = await generateJson<{ schedule: DailySchedule[] }>(prompt, { schedule: fallback });
    const rebalanceSchedule = Array.isArray(result.schedule) ? result.schedule : fallback;
    await Promise.all(rebalanceSchedule.map((block) =>
      setFirestoreDocument("daily_schedule", block.id, block as unknown as Record<string, unknown>)
    ));
    return NextResponse.json({
      schedule: rebalanceSchedule,
      missedCount: missed.length,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Rebalancing failed" },
      { status: 500 },
    );
  }
}
