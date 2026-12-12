import { NextResponse } from "next/server";
import { generateJson } from "@/lib/gemini";
import type { DailySchedule, Subject, SyllabusTopic } from "@/types/exam";
import { listFirestoreCollection, setFirestoreDocument } from "@/lib/firestore-rest";
import { dueRevisionTopics } from "@/lib/spacedRepetition";

function addMinutes(startTime: string, duration: number) {
  const [hours, minutes] = startTime.split(":").map(Number);
  const total = hours * 60 + minutes + duration;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function buildFallbackSchedule(
  subjects: Subject[],
  topics: SyllabusTopic[],
  dailyStudyHours: number,
  youtubeWindow: { startTime: string; endTime: string },
  revisionMinutes = 45,
  bufferMinutes = 30,
  scheduleStart = "",
  scheduleEnd = "",
) {
  const schedule: DailySchedule[] = [];
  const today = new Date();
  const finalExam = subjects.reduce((latest, subject) =>
    subject.examDate > latest ? subject.examDate : latest, today.toISOString().slice(0, 10));
  const orderedSubjects = [...subjects].sort((a, b) => a.examDate.localeCompare(b.examDate));
  const cursor = new Date(`${scheduleStart || today.toISOString().slice(0, 10)}T12:00:00`);
  const finalDate = scheduleEnd || finalExam;
  let topicIndex = 0;

  while (cursor.toISOString().slice(0, 10) <= finalDate) {
    const date = cursor.toISOString().slice(0, 10);
    const examHalls: Record<string, [string, string, string]> = {
      "2026-12-15": ["11:00", "14:00", "Web Designing Internal Exam"],
      "2026-12-16": ["11:00", "16:30", "Operating Systems Internal + Viva"],
      "2026-12-17": ["11:00", "14:00", "Linux Server Administration Internal Exam"],
      "2026-12-18": ["10:00", "16:30", "RDBMS & Linux Shell Internal Exams"],
      "2026-12-26": ["14:00", "17:00", "Web Designing External Exam"],
      "2026-12-29": ["14:00", "17:00", "Operating Systems External Exam"],
      "2026-12-31": ["14:00", "17:00", "Linux Server Administration External Exam"],
      "2027-01-02": ["14:00", "17:00", "RDBMS Using MySQL External Exam"],
      "2027-01-05": ["14:00", "17:00", "Linux & Shell Programming External Exam"],
    };
    if (examHalls[date]) {
      const [startTime, endTime, taskTitle] = examHalls[date];
      schedule.push({
        id: crypto.randomUUID(), date, startTime, endTime, blockType: "study",
        subjectId: "", topicId: "", taskTitle, isCompleted: false, rescheduledCount: 0,
      });
    }
    schedule.push({
      id: crypto.randomUUID(), date, startTime: youtubeWindow.startTime, endTime: youtubeWindow.endTime,
      blockType: "youtube", subjectId: "", topicId: "", taskTitle: "Fixed YouTube / Content Creation", isCompleted: false, rescheduledCount: 0,
    });

    for (let hour = 7; hour < 7 + Math.max(2, dailyStudyHours); hour += 2) {
      if (hour >= Number(youtubeWindow.startTime.slice(0, 2)) && hour < Number(youtubeWindow.endTime.slice(0, 2))) continue;
      if (examHalls[date]) {
        const [examStart, examEnd] = examHalls[date];
        const examStartHour = Number(examStart.slice(0, 2));
        const examEndHour = Number(examEnd.slice(0, 2));
        if (hour + 2 > examStartHour && hour < examEndHour) continue;
      }
      const subject = orderedSubjects[topicIndex % Math.max(1, orderedSubjects.length)];
      const subjectTopics = topics.filter((topic) => topic.subjectId === subject?.id);
      const topic = subjectTopics[topicIndex % Math.max(1, subjectTopics.length)];
      if (!subject) continue;
      schedule.push({
        id: crypto.randomUUID(), date, startTime: `${String(hour).padStart(2, "0")}:00`,
        endTime: `${String(hour + 2).padStart(2, "0")}:00`, blockType: "study",
        subjectId: subject.id, topicId: topic?.id ?? "", taskTitle: topic?.topicName ?? `${subject.name} focused study`,
        isCompleted: false, rescheduledCount: 0,
      });
      topicIndex += 1;
    }

    const revisionStart = "21:00";
    schedule.push({
      id: crypto.randomUUID(), date, startTime: revisionStart, endTime: addMinutes(revisionStart, revisionMinutes), blockType: "revision",
      subjectId: orderedSubjects[topicIndex % Math.max(1, orderedSubjects.length)]?.id ?? "",
      topicId: "", taskTitle: dueRevisionTopics(topics)[0]?.topicName ? `Revision Due: ${dueRevisionTopics(topics)[0].topicName}` : "Night revision & recall", isCompleted: false, rescheduledCount: 0,
    });
    const bufferStart = addMinutes(revisionStart, revisionMinutes);
    schedule.push({
      id: crypto.randomUUID(), date, startTime: bufferStart, endTime: addMinutes(bufferStart, bufferMinutes), blockType: "buffer",
      subjectId: "", topicId: "", taskTitle: "Catch-up buffer", isCompleted: false, rescheduledCount: 0,
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return schedule;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    let subjects = (body.subjects ?? []) as Subject[];
    let topics = (body.syllabusTopics ?? []) as SyllabusTopic[];
    if (!subjects.length) subjects = await listFirestoreCollection<Subject>("subjects");
    if (!topics.length) topics = await listFirestoreCollection<SyllabusTopic>("syllabus_topics");
    const preferredDailyStudyHours = Number(body.preferredDailyStudyHours ?? 6);
    const youtubeWindow = body.youtubeWindow ?? { startTime: "18:00", endTime: "20:00" };
    const routine = body.routine ?? {};
    const revisionMinutes = Number(routine.revisionMinutes ?? 45);
    const bufferMinutes = Number(routine.bufferMinutes ?? 30);
    const scheduleStart = String(body.scheduleStart ?? "");
    const scheduleEnd = String(body.scheduleEnd ?? "");

    if (!subjects.length) return NextResponse.json({ error: "Add at least one subject" }, { status: 400 });

    const prompt = `You are ExamOS v5.0, an expert BCA exam scheduler.
Generate a strict JSON object only with key "schedule". Each schedule item must match:
{"id":"string","date":"YYYY-MM-DD","startTime":"HH:MM","endTime":"HH:MM","blockType":"study|youtube|revision|buffer","subjectId":"string","topicId":"string","taskTitle":"string","isCompleted":false,"rescheduledCount":0}
Subjects: ${JSON.stringify(subjects)}
Syllabus topics: ${JSON.stringify(topics)}
Today: ${new Date().toISOString().slice(0, 10)}
Preferred daily study hours: ${preferredDailyStudyHours}
Fixed YouTube window every day: ${JSON.stringify(youtubeWindow)}
Night revision duration: ${revisionMinutes} minutes
Buffer duration: ${bufferMinutes} minutes
Preferred study windows: ${JSON.stringify(routine.studyWindows ?? ["Morning", "Afternoon", "Night"])}
Schedule range: ${scheduleStart || "today"} to ${scheduleEnd || "final exam"}
Rules:
1. Schedule from today until the final exam date.
2. Protect the YouTube window every day and never schedule study in it.
3. Prioritize nearer exams, difficulty, important topics, PYQ frequency, and unfinished revisions.
4. Include deep study, night revision, and buffer blocks.
5. Return valid JSON only.`;

    const fallbackSchedule = buildFallbackSchedule(subjects, topics, preferredDailyStudyHours, youtubeWindow, revisionMinutes, bufferMinutes, scheduleStart, scheduleEnd);
    const result = await generateJson<{ schedule: DailySchedule[] }>(prompt, { schedule: fallbackSchedule });
    const schedule = Array.isArray(result.schedule) && result.schedule.length ? result.schedule : fallbackSchedule;
    await Promise.all(schedule.map((block) =>
      setFirestoreDocument("daily_schedule", block.id || crypto.randomUUID(), block as unknown as Record<string, unknown>)
    ));
    return NextResponse.json({ schedule });
  } catch (error) {
    console.error("ExamOS generate-schedule route failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Schedule generation failed" },
      { status: 500 },
    );
  }
}
