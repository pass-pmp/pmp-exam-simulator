import { optionId, scoreQuestion, describeAnswer } from "../data/bank/v2Formats";
// Ported action logic for the standalone build.
//
// Every handler below is the original server action, moved into the
// client with its logic, scoring, weighting, and session building kept
// line for line where the runtime allows. The differences are only at
// the edges:
//   - Database reads and writes go to the localStorage store in
//     ./store.ts, which keeps the same session and attempt row shapes
//     the server schema used.
//   - The server side query invalidation hook becomes a call to
//     invalidateQueries() on the app's shared QueryClient, at the same
//     points the original called it.
//   - Request validation that the server framework did with schemas is
//     covered by the TypeScript types in ./types.ts plus the same
//     defaults (session size defaults to 10).

import {
  ALL_QUESTIONS,
  ALL_SCENARIO_QUESTIONS,
  ALL_CHART_QUESTIONS,
  ALL_FORMULA_QUESTIONS,
  WEEK_FOUR_QUESTIONS,
  WEEK_FIVE_QUESTIONS,
  WEEK_SIX_QUESTIONS,
  DOMAINS,
  PROCESS_GROUPS,
  allocationForSize,
  findQuestion,
  type BankQuestion,
  type DomainKey,
} from "../data/bank";
import { mockDurationSeconds } from "./mockTiming";
import { fullMockSectionEnds } from "./examSections";
import { LIBRARY_CASE_QUESTIONS } from "../data/bank/libraryCase";
import { GLOSSARY_TERMS, glossaryTermsInText } from "../data/glossary";
import { queryClient } from "../queryClient";
import { loadStore, saveStore, type AttemptRow, type SessionRow } from "./store";
import type {
  BankAuditResponse,
  FinishSessionRequest,
  FinishSessionResponse,
  GlossaryResponse,
  OverviewResponse,
  PublicQuestion,
  ResetProgressResponse,
  StartSessionRequest,
  StartSessionResponse,
  SubmitAnswerRequest,
  SubmitAnswerResponse,
} from "./types";

function toPublic(q: BankQuestion): PublicQuestion {
  return {
    id: q.id,
    kind: q.kind,
    domain: q.domain,
    format: q.format,
    topic: q.topic,
    processGroup: q.processGroup,
    scenario: q.scenario,
    stem: q.stem,
    options: q.options,
    ...(q.caseStudy ? { caseStudy: q.caseStudy } : {}),
    ...(q.chartData ? { chartData: q.chartData } : {}),
    ...(q.interaction ? { interaction: q.interaction.kind === "multiple"
      ? { kind: "multiple" as const, count: q.interaction.count, optionIds: q.options.map((_, i) => optionId(q.id, i)) }
      : { kind: "matching" as const, prompts: q.interaction.prompts, optionIds: q.options.map((_, i) => optionId(q.id, i)) },
    } : {}),
    glossaryTermIds: glossaryTermsInText(
      [q.scenario, q.stem, ...q.options].join(" "),
    ),
  };
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i];
    a[i] = a[j] as T;
    a[j] = tmp as T;
  }
  return a;
}

interface StatAcc {
  attempted: number;
  correct: number;
}

function accuracy(acc: StatAcc | undefined): number | null {
  if (!acc || acc.attempted === 0) return null;
  return Math.round((acc.correct / acc.attempted) * 100);
}

function weightedScore(
  stats: Map<string, StatAcc>,
): { score: number | null; coveredWeight: number } {
  let weighted = 0;
  let covered = 0;
  for (const d of DOMAINS) {
    const acc = stats.get(d.key);
    const a = accuracy(acc);
    if (a !== null) {
      weighted += (a * d.weight) / 100;
      covered += d.weight;
    }
  }
  if (covered === 0) return { score: null, coveredWeight: 0 };
  return { score: Math.round((weighted / covered) * 100), coveredWeight: covered };
}

function buildOverview(): OverviewResponse {
  const store = loadStore();
  const rows = store.attempts;
  const domainStats = new Map<string, StatAcc>();
  const topicStats = new Map<string, StatAcc & { domain: DomainKey }>();
  const groupStats = new Map<string, StatAcc>();
  let totalCorrect = 0;
  for (const r of rows) {
    if (r.isCorrect === 1) totalCorrect += 1;
    const d = domainStats.get(r.domain) ?? { attempted: 0, correct: 0 };
    d.attempted += 1;
    if (r.isCorrect === 1) d.correct += 1;
    domainStats.set(r.domain, d);
    const t = topicStats.get(r.topic) ?? {
      attempted: 0,
      correct: 0,
      domain: r.domain,
    };
    t.attempted += 1;
    if (r.isCorrect === 1) t.correct += 1;
    topicStats.set(r.topic, t);
    if (r.processGroup) {
      const g = groupStats.get(r.processGroup) ?? { attempted: 0, correct: 0 };
      g.attempted += 1;
      if (r.isCorrect === 1) g.correct += 1;
      groupStats.set(r.processGroup, g);
    }
  }
  const w = weightedScore(domainStats);
  let weakest: DomainKey | null = null;
  let weakestAcc = Infinity;
  const domains = DOMAINS.map((d) => {
    const acc = domainStats.get(d.key);
    const a = accuracy(acc);
    if (a !== null && a < weakestAcc) {
      weakestAcc = a;
      weakest = d.key;
    }
    return {
      key: d.key,
      name: d.name,
      weight: d.weight,
      attempted: acc?.attempted ?? 0,
      correct: acc?.correct ?? 0,
      accuracy: a,
    };
  });
  const topics = [...topicStats.entries()]
    .map(([topic, acc]) => {
      const a = accuracy(acc);
      return {
        topic,
        domain: acc.domain,
        attempted: acc.attempted,
        correct: acc.correct,
        accuracy: a,
        needsRestudy: a !== null && acc.attempted >= 2 && a < 70,
      };
    })
    .sort((x, y) => (x.accuracy ?? 101) - (y.accuracy ?? 101));
  const processGroups = PROCESS_GROUPS.map((g) => {
    const acc = groupStats.get(g);
    return {
      group: g,
      attempted: acc?.attempted ?? 0,
      correct: acc?.correct ?? 0,
      accuracy: accuracy(acc),
    };
  });
  const sessionRows = [...store.sessions]
    .sort((a, b) => b.id - a.id)
    .slice(0, 8);
  return {
    totalAttempts: rows.length,
    totalCorrect,
    weightedScore: w.score,
    coveredWeight: w.coveredWeight,
    weakestDomain: weakest,
    domains,
    topics,
    processGroups,
    recentSessions: sessionRows.map((s) => ({
      id: s.id,
      kind: s.kind,
      totalQuestions: s.totalQuestions,
      answeredCount: s.answeredCount,
      correctCount: s.correctCount,
      completed: s.completedAt !== null,
      createdAt: s.createdAt,
    })),
    scenarioBankSize: ALL_SCENARIO_QUESTIONS.length,
    chartBankSize: ALL_CHART_QUESTIONS.length,
    formulaBankSize: ALL_FORMULA_QUESTIONS.length,
    mockBankSize: ALL_QUESTIONS.length,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function buildBankAudit(): BankAuditResponse {
  const total = ALL_QUESTIONS.length;
  const weekFourSize = WEEK_FOUR_QUESTIONS.length;
  const weekFiveSize = WEEK_FIVE_QUESTIONS.length;
  const weekSixSize = WEEK_SIX_QUESTIONS.length;
  const afterWeekFiveTotal = total - weekSixSize;
  const afterWeekFourTotal = afterWeekFiveTotal - weekFiveSize;
  const prePackTotal = afterWeekFourTotal - weekFourSize;
  const weekFourCounts = new Map<string, number>();
  for (const q of WEEK_FOUR_QUESTIONS) {
    weekFourCounts.set(q.domain, (weekFourCounts.get(q.domain) ?? 0) + 1);
  }
  const weekFiveCounts = new Map<string, number>();
  for (const q of WEEK_FIVE_QUESTIONS) {
    weekFiveCounts.set(q.domain, (weekFiveCounts.get(q.domain) ?? 0) + 1);
  }
  const weekSixCounts = new Map<string, number>();
  for (const q of WEEK_SIX_QUESTIONS) {
    weekSixCounts.set(q.domain, (weekSixCounts.get(q.domain) ?? 0) + 1);
  }
  const counts = new Map<string, number>();
  for (const q of ALL_QUESTIONS) {
    counts.set(q.domain, (counts.get(q.domain) ?? 0) + 1);
  }
  const domains = DOMAINS.map((d) => {
    const count = counts.get(d.key) ?? 0;
    const afterWeekFiveCount = count - (weekSixCounts.get(d.key) ?? 0);
    const afterWeekFourCount = afterWeekFiveCount - (weekFiveCounts.get(d.key) ?? 0);
    const prePackCount = afterWeekFourCount - (weekFourCounts.get(d.key) ?? 0);
    const targetCount = (total * d.weight) / 100;
    const preTargetCount = (prePackTotal * d.weight) / 100;
    return {
      key: d.key,
      name: d.name,
      targetWeight: d.weight,
      count,
      share: total === 0 ? 0 : round1((count / total) * 100),
      targetCount: round1(targetCount),
      shortfall: round1(Math.max(0, targetCount - count)),
      prePackCount,
      prePackShare:
        prePackTotal === 0 ? 0 : round1((prePackCount / prePackTotal) * 100),
      afterWeekFourCount,
      afterWeekFourShare:
        afterWeekFourTotal === 0
          ? 0
          : round1((afterWeekFourCount / afterWeekFourTotal) * 100),
      afterWeekFiveCount,
      afterWeekFiveShare:
        afterWeekFiveTotal === 0
          ? 0
          : round1((afterWeekFiveCount / afterWeekFiveTotal) * 100),
      prePackShortfall: round1(Math.max(0, preTargetCount - prePackCount)),
    };
  });
  const people = domains.find((d) => d.key === "people");
  return {
    totalQuestions: total,
    prePackTotal,
    weekFourSize,
    afterWeekFourTotal,
    weekFiveSize,
    afterWeekFiveTotal,
    weekSixSize,
    peopleShortfallPrePack: people ? people.prePackShortfall : 0,
    peopleShortfallNow: people ? people.shortfall : 0,
    domains: domains.map(({ prePackShortfall: _omit, ...rest }) => rest),
  };
}

async function getOverview(_args: Record<string, never>): Promise<OverviewResponse> {
  return buildOverview();
}

async function getBankAudit(
  _args: Record<string, never>,
): Promise<BankAuditResponse> {
  return buildBankAudit();
}

async function getGlossary(
  _args: Record<string, never>,
): Promise<GlossaryResponse> {
  return {
    terms: GLOSSARY_TERMS.map((t) => ({
      id: t.id,
      term: t.term,
      domain: t.domain,
      processGroup: t.processGroup,
      definition: t.definition,
      confusedWith: t.confusedWith,
      trapNote: t.trapNote,
    })),
  };
}

async function startSession(
  args: StartSessionRequest,
): Promise<StartSessionResponse> {
  const size = args.size ?? 10;
  let picked: BankQuestion[] = [];
  let sectionEnds: number[] | undefined;
  let mix: { key: DomainKey; name: string; weight: number; count: number }[] = [];
  if (args.kind === "chart") {
    picked = [...ALL_CHART_QUESTIONS];
    mix = DOMAINS.map(({ key, name, weight }) => ({
      key, name, weight, count: picked.filter((q) => q.domain === key).length,
    }));
  } else if (args.kind === "formula") {
    picked = [...ALL_FORMULA_QUESTIONS];
    mix = DOMAINS.map(({ key, name, weight }) => ({
      key, name, weight, count: picked.filter((q) => q.domain === key).length,
    }));
  } else if (args.kind === "mock") {
    // Draw unique bank items. Use proportional type targets first, then
    // fill shortages from the remaining eligible bank.
    const eligible = [...new Map(ALL_QUESTIONS.map((q) => [q.id, q])).values()];
    // This original case is deliberately excluded from the standalone drill and independent pools.
    // Reserve it as one whole group only in the 180-question full mock.
    const caseGroup = size === 180 ? LIBRARY_CASE_QUESTIONS : [];
    const cappedSize = Math.min(
      Number.isFinite(size) ? Math.max(0, Math.floor(size) - caseGroup.length) : 0,
      eligible.length,
    );
    const formulaTarget = Math.round((cappedSize * ALL_FORMULA_QUESTIONS.length) / eligible.length);
    const chartTarget = Math.min(
      cappedSize - formulaTarget,
      Math.round((cappedSize * ALL_CHART_QUESTIONS.length) / eligible.length),
    );
    const alloc = allocationForSize(cappedSize - formulaTarget - chartTarget);
    const ids = new Set<string>();
    const draw = (pool: BankQuestion[], count: number) => {
      let remaining = count;
      for (const item of shuffle(pool)) {
        if (remaining <= 0) break;
        if (ids.has(item.id)) continue;
        ids.add(item.id);
        picked.push(item);
        remaining--;
      }
    };
    for (const { key } of DOMAINS) {
      draw(ALL_SCENARIO_QUESTIONS.filter((q) => q.domain === key), alloc[key]);
    }
    draw(ALL_FORMULA_QUESTIONS, formulaTarget);
    draw(ALL_CHART_QUESTIONS, chartTarget);
    draw(eligible, cappedSize - picked.length);
    picked = [...caseGroup, ...shuffle(picked)];
    if (caseGroup.length) sectionEnds = fullMockSectionEnds(picked.length, caseGroup.length);
    mix = DOMAINS.map(({ key, name, weight }) => ({
      key, name, weight, count: picked.filter((q) => q.domain === key).length,
    }));
  } else {
    const alloc = allocationForSize(size);
    const byDomain = new Map<DomainKey, BankQuestion[]>();
    for (const q of ALL_SCENARIO_QUESTIONS) {
      const list = byDomain.get(q.domain) ?? [];
      list.push(q);
      byDomain.set(q.domain, list);
    }
    for (const d of DOMAINS) {
      const pool = shuffle(byDomain.get(d.key) ?? []);
      const take = Math.min(alloc[d.key], pool.length);
      picked.push(...pool.slice(0, take));
      mix.push({ key: d.key, name: d.name, weight: d.weight, count: take });
    }
    picked = shuffle(picked);
  }
  const store = loadStore();
  const row: SessionRow = {
    id: store.nextSessionId,
    kind: args.kind,
    totalQuestions: picked.length,
    answeredCount: 0,
    correctCount: 0,
    completedAt: null,
    createdAt: new Date().toISOString(),
  };
  store.nextSessionId += 1;
  store.sessions.push(row);
  saveStore(store);
  void queryClient.invalidateQueries();
  return {
    sessionId: row.id,
    kind: args.kind,
    durationSeconds:
      args.kind === "mock" ? mockDurationSeconds(picked.length) : 0,
    mix,
    ...(sectionEnds ? { sectionEnds } : {}),
    questions: picked.map(toPublic),
  };
}

async function submitAnswer(
  args: SubmitAnswerRequest,
): Promise<SubmitAnswerResponse> {
  const q = findQuestion(args.questionId);
  if (!q) throw new Error("Unknown question");
  const store = loadStore();
  const isCorrect = scoreQuestion(q, args.chosenIndex, args.answerIds);
  const preSess = store.sessions.find((s) => s.id === args.sessionId);
  // Mock exam conditions: answers are recorded, but no correctness,
  // correct answer, or explanation is revealed until the exam is
  // finished. finishSession returns the full review at the end.
  const deferred = preSess?.kind === "mock" && preSess.completedAt === null;
  // A reload during submission may replay already stored mock answers.
  if (deferred && store.attempts.some((row) => row.sessionId === args.sessionId && row.questionId === q.id)) {
    return { correct: false, correctIndex: -1, explanation: "", trap: "",
      topic: q.topic, glossaryTermIds: [], deferred: true };
  }
  const attempt: AttemptRow = {
    id: store.nextAttemptId,
    sessionId: args.sessionId,
    questionId: q.id,
    kind: q.kind,
    domain: q.domain,
    topic: q.topic,
    processGroup: q.processGroup,
    chosenIndex: args.chosenIndex,
    answerIds: args.answerIds,
    isCorrect: isCorrect ? 1 : 0,
    answerMode: args.answerMode,
    createdAt: new Date().toISOString(),
  };
  store.nextAttemptId += 1;
  store.attempts.push(attempt);
  const sess = store.sessions.find((s) => s.id === args.sessionId);
  if (sess) {
    sess.answeredCount += 1;
    sess.correctCount += isCorrect ? 1 : 0;
  }
  saveStore(store);
  void queryClient.invalidateQueries();
  if (deferred) {
    return {
      correct: false,
      correctIndex: -1,
      explanation: "",
      trap: "",
      topic: q.topic,
      glossaryTermIds: [],
      deferred: true,
    };
  }
  return {
    correct: isCorrect,
    correctIndex: q.correct,
    expectedAnswer: q.interaction ? describeAnswer(q, q.interaction.correctIds) : undefined,
    submittedAnswer: q.interaction ? describeAnswer(q, args.answerIds) : undefined,
    explanation: q.explanation,
    trap: q.trap,
    topic: q.topic,
    glossaryTermIds: glossaryTermsInText(`${q.explanation} ${q.trap}`),
    deferred: false,
  };
}

async function finishSession(
  args: FinishSessionRequest,
): Promise<FinishSessionResponse> {
  const store = loadStore();
  const sessRow = store.sessions.find((s) => s.id === args.sessionId);
  if (sessRow) {
    sessRow.completedAt = new Date().toISOString();
  }
  const rows = store.attempts.filter((a) => a.sessionId === args.sessionId);
  const sessionKind = sessRow?.kind ?? "scenario";
  const domainStats = new Map<string, StatAcc>();
  const topicStats = new Map<string, StatAcc>();
  const groupStats = new Map<string, StatAcc>();
  for (const r of rows) {
    const d = domainStats.get(r.domain) ?? { attempted: 0, correct: 0 };
    d.attempted += 1;
    if (r.isCorrect === 1) d.correct += 1;
    domainStats.set(r.domain, d);
    const t = topicStats.get(r.topic) ?? { attempted: 0, correct: 0 };
    t.attempted += 1;
    if (r.isCorrect === 1) t.correct += 1;
    topicStats.set(r.topic, t);
    if (r.processGroup) {
      const g = groupStats.get(r.processGroup) ?? { attempted: 0, correct: 0 };
      g.attempted += 1;
      if (r.isCorrect === 1) g.correct += 1;
      groupStats.set(r.processGroup, g);
    }
  }
  const w = weightedScore(domainStats);
  let weakestTopic: string | null = null;
  let weakestAcc = Infinity;
  for (const [topic, acc] of topicStats.entries()) {
    const a = accuracy(acc);
    if (a !== null && a < weakestAcc) {
      weakestAcc = a;
      weakestTopic = topic;
    }
  }
  // The per question review, with explanations, is built only for a
  // mock exam, and only now that the exam is finished. Practice sets
  // already saw each explanation as they went.
  const review =
    sessionKind === "mock"
      ? rows.flatMap((r) => {
          const q = findQuestion(r.questionId);
          if (!q) return [];
          return [
            {
              questionId: q.id,
              kind: q.kind,
              domain: q.domain,
              topic: q.topic,
              processGroup: q.processGroup,
              scenario: q.scenario,
              stem: q.stem,
              options: q.options,
              chosenIndex: r.chosenIndex,
              correctIndex: q.correct,
              expectedAnswer: q.interaction ? describeAnswer(q, q.interaction.correctIds) : undefined,
              submittedAnswer: q.interaction ? describeAnswer(q, r.answerIds) : undefined,
              correct: r.isCorrect === 1,
              explanation: q.explanation,
              trap: q.trap,
              glossaryTermIds: glossaryTermsInText(
                `${q.explanation} ${q.trap}`,
              ),
            },
          ];
        })
      : [];
  saveStore(store);
  void queryClient.invalidateQueries();
  return {
    sessionId: args.sessionId,
    kind: sessionKind,
    answered: rows.length,
    correct: rows.filter((r) => r.isCorrect === 1).length,
    domains: DOMAINS.map((d) => {
      const acc = domainStats.get(d.key);
      return {
        key: d.key,
        name: d.name,
        weight: d.weight,
        attempted: acc?.attempted ?? 0,
        correct: acc?.correct ?? 0,
        accuracy: accuracy(acc),
      };
    }),
    weightedScore: w.score,
    coveredWeight: w.coveredWeight,
    weakestTopic,
    totalQuestions: sessRow?.totalQuestions ?? rows.length,
    processGroups: PROCESS_GROUPS.map((g) => {
      const acc = groupStats.get(g);
      return {
        group: g,
        attempted: acc?.attempted ?? 0,
        correct: acc?.correct ?? 0,
        accuracy: accuracy(acc),
      };
    }),
    review,
  };
}

async function resetProgress(
  _args: Record<string, never>,
): Promise<ResetProgressResponse> {
  const store = loadStore();
  store.attempts = [];
  store.sessions = [];
  saveStore(store);
  void queryClient.invalidateQueries();
  return { ok: true };
}

export const localActions = {
  getOverview,
  getBankAudit,
  getGlossary,
  startSession,
  submitAnswer,
  finishSession,
  resetProgress,
};

export type LocalActions = typeof localActions;
