import type { ExamPhase } from "./examSections";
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
  phase?: ExamPhase;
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
    const ends = progress.session.sectionEnds;
    const phase = progress.phase;
    if (ends && (!Array.isArray(ends) || ends.length !== 3 ||
        ends[2] !== progress.session.questions.length ||
        ends.some((e, i) => !Number.isSafeInteger(e) || e <= (i ? ends[i - 1]! : 0)) ||
        !phase || !Number.isSafeInteger(phase.section) || phase.section < 0 || phase.section >= ends.length ||
        progress.questionIndex < (phase.section ? ends[phase.section - 1]! : 0) ||
        progress.questionIndex >= ends[phase.section]! ||
        !Number.isFinite(phase.deadlineMs) ||
        (phase.breakUntilMs !== undefined && (!Number.isFinite(phase.breakUntilMs) ||
          !Number.isFinite(phase.frozenMs) || (phase.frozenMs ?? -1) < 0)))) return null;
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
