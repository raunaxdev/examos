export interface Subject {
  id: string;
  name: string;
  code: string;
  examDate: string;
  internalExamDate?: string;
  internalExamTime?: string;
  examShift?: string;
  difficultyWeight: number;
  allocatedHoursTotal: number;
  readinessScore: number;
}

export interface SyllabusTopic {
  id: string;
  subjectId: string;
  unitNumber: number;
  topicName: string;
  estimatedHours: number;
  isImportant: boolean;
  pyqFrequency: number;
  status: "pending" | "in_progress" | "completed" | "revised";
  lastStudiedAt?: string;
}

export interface DailySchedule {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  blockType: "study" | "youtube" | "revision" | "buffer";
  subjectId: string;
  topicId: string;
  taskTitle: string;
  isCompleted: boolean;
  rescheduledCount: number;
}

export interface PyqAnalysis {
  id: string;
  subjectId: string;
  examYear: string;
  importantTopics: Array<{ topic: string; frequencyScore: number; marksWeightage: number }>;
  repeatedQuestions: Array<{ question: string; type: "Long" | "Short"; unit: string }>;
  timeAllocationAdvice: string;
  strategyGuide: string;
}

export interface TopicNote {
  id: string;
  topicId: string;
  markdownContent: string;
  aiCheatSheet: string;
  updatedAt: string;
}

export interface FocusState {
  isActiveStudyNow: boolean;
  currentTopic: string;
  blockStart: string;
  blockEnd: string;
  blockedDomains: string[];
  strictMode: true;
}
