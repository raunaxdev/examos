import type { SyllabusTopic } from "@/types/exam";

export type RevisionDueLevel = "none" | "amber" | "red";

export function getRevisionDueLevel(topic: SyllabusTopic, now = new Date()) : RevisionDueLevel {
  if (!topic.lastStudiedAt || topic.status === "revised") return "none";
  const studied = new Date(topic.lastStudiedAt).getTime();
  if (!Number.isFinite(studied)) return "none";
  const days = Math.floor((now.getTime() - studied) / 86400000);
  if (days >= 7) return "red";
  if (days >= 3) return "amber";
  return "none";
}

export function dueRevisionTopics(topics: SyllabusTopic[], now = new Date()) {
  return topics.filter((topic) => getRevisionDueLevel(topic, now) !== "none");
}
