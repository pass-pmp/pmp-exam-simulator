// Section ends are exclusive indexes. PMI's center-based timing gives
// two breaks, after the case group and roughly halfway through the
// independent items. The mock assigns no official size to the case group.
export const BREAK_MS = 10 * 60 * 1000;

export function fullMockSectionEnds(total: number, caseCount: number): [number, number, number] {
  if (!Number.isSafeInteger(total) || !Number.isSafeInteger(caseCount) || caseCount < 1 || total - caseCount < 2) {
    throw new Error("A full mock needs a complete case group and at least two independent items.");
  }
  return [caseCount, caseCount + Math.floor((total - caseCount) / 2), total];
}

export type ExamPhase = { section: number; deadlineMs: number; breakUntilMs?: number; frozenMs?: number };

export function sectionWindow(ends: readonly number[], section: number): [number, number] {
  return [section ? ends[section - 1]! : 0, ends[section]!];
}

export function canOpenQuestion(ends: readonly number[], phase: ExamPhase, index: number): boolean {
  const [start, end] = sectionWindow(ends, phase.section);
  return !phase.breakUntilMs && Number.isSafeInteger(index) && index >= start && index < end;
}

export function startSectionBreak(ends: readonly number[], phase: ExamPhase, nowMs: number): ExamPhase {
  if (phase.breakUntilMs || phase.section + 1 >= ends.length || phase.deadlineMs <= nowMs) return phase;
  return { section: phase.section + 1, deadlineMs: phase.deadlineMs,
    breakUntilMs: nowMs + BREAK_MS, frozenMs: phase.deadlineMs - nowMs };
}

export function resumeAfterBreak(phase: ExamPhase, nowMs: number): ExamPhase {
  if (!phase.breakUntilMs || phase.frozenMs === undefined) return phase;
  // If a device is relaunched after the break ended, answering time
  // resumes at scheduled expiry, not when the UI happens to reappear.
  return { section: phase.section, deadlineMs: Math.min(phase.breakUntilMs, nowMs) + phase.frozenMs };
}

export function tickExam(phase: ExamPhase, nowMs: number): ExamPhase {
  return phase.breakUntilMs && nowMs >= phase.breakUntilMs ? resumeAfterBreak(phase, nowMs) : phase;
}
