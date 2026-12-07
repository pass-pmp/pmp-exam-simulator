import type { StartSessionResponse } from "./types";

const FULL_MOCK_SECONDS = 240 * 60;
const FULL_MOCK_QUESTIONS = 180;

export function mockDurationSeconds(questionCount: number): number {
  return Math.round((questionCount * FULL_MOCK_SECONDS) / FULL_MOCK_QUESTIONS);
}

export type MockAnswers = Record<string, { index: number; answerIds?: string[]; mode: "tap" | "voice" }>;

export interface MockProgress {
  session: StartSessionResponse;
  deadlineMs: number;
  questionIndex: number;
  answers: MockAnswers;
  flags: string[];
}

const KEY = "pmp-exam-simulator.v2.mock-progress";
type MockStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function remainingMockSeconds(deadlineMs: number, nowMs = Date.now()): number {
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
}

export function readMockProgress(storage: MockStorage): MockProgress | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const progress = JSON.parse(raw) as MockProgress;
    if (progress.session?.kind !== "mock" ||
        !Number.isFinite(progress.deadlineMs) ||
        !Array.isArray(progress.session.questions) ||
        !Number.isSafeInteger(progress.questionIndex) ||
        progress.questionIndex < 0 || progress.questionIndex >= progress.session.questions.length ||
        !progress.answers || typeof progress.answers !== "object" || Array.isArray(progress.answers) ||
        !Array.isArray(progress.flags)) return null;
    return progress;
  } catch {
    return null;
  }
}

export function saveMockProgress(storage: MockStorage, value: MockProgress): void {
  storage.setItem(KEY, JSON.stringify(value));
}

export function clearMockProgress(storage: MockStorage): void {
  storage.removeItem(KEY);
}
