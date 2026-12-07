import assert from "node:assert/strict";
import { registerHooks } from "node:module";
registerHooks({ resolve(specifier, context, next) {
  return next(specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)
    ? specifier + ".ts" : specifier, context);
}});
let seed = 14641;
Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32);
const data = new Map();
globalThis.window = { localStorage: {
  getItem: (k) => data.get(k) ?? null,
  setItem: (k, v) => data.set(k, v),
}};
const { localActions } = await import("../client/src/local/actions.ts");
const bank = await import("../client/src/data/bank/index.ts");
const eligible = new Set(bank.ALL_QUESTIONS.map((q) => q.id));
assert.equal(eligible.size, bank.ALL_QUESTIONS.length, "duplicate bank IDs");
const { LIBRARY_CASE_QUESTIONS } = await import("../client/src/data/bank/libraryCase.ts");
const caseIds = LIBRARY_CASE_QUESTIONS.map(q => q.id);
assert.equal(caseIds.length, 6);
assert.equal(new Set(caseIds).size, 6);
assert.ok(caseIds.every(id => !eligible.has(id)));
const seen = new Set();
for (const size of [25, 50, 75, 100, 120, 150, 180, eligible.size + 1]) {
  for (let repeat = 0; repeat < (size > eligible.size ? 1 : 20); repeat++) {
    const mock = await localActions.startSession({ kind: "mock", size });
    const count = Math.min(size, eligible.size);
    const ids = new Set(mock.questions.map((q) => q.id));
    assert.equal(mock.questions.length, count);
    assert.equal(ids.size, count);
    assert.equal(mock.durationSeconds, count * 80);
    if (size === 180) {
      assert.deepEqual(mock.sectionEnds, [6, 93, 180]);
      assert.deepEqual(mock.questions.slice(0, 6).map(q => q.id), caseIds);
      assert.equal(new Set(mock.questions.slice(0, 6).map(q => q.scenario)).size, 1);
      assert.ok(mock.questions.slice(6).every(q => !q.caseStudy));
    } else {
      assert.equal(mock.sectionEnds, undefined);
      assert.ok(mock.questions.every(q => !q.caseStudy));
    }
    for (const q of mock.questions) {
      assert.ok(eligible.has(q.id) || (size === 180 && caseIds.includes(q.id)));
      if (size === 180) seen.add(q.id);
    }
    for (const m of mock.mix) {
      assert.equal(m.count, mock.questions.filter((q) => q.domain === m.key).length);
    }
  }
}
for (const kind of ["chart", "formula", "scenario"]) {
  const drill = await localActions.startSession({ kind });
  assert.ok(drill.questions.every(q => !q.caseStudy));
  if (kind === "scenario") continue;
  for (const q of bank.PACK_FIVE_QUESTIONS.filter((q) => q.kind === kind)) {
    assert.ok(drill.questions.some((shown) => shown.id === q.id));
  }
}
for (const kind of ["scenario", "formula", "chart"]) {
  assert.ok(bank.PACK_FIVE_QUESTIONS.some((q) => q.kind === kind && seen.has(q.id)));
}
console.log("Mock selection regression passed: 141 sessions plus Pack 5 drills.");
const timing = await import("../client/src/local/mockTiming.ts");
const mock = await localActions.startSession({ kind: "mock", size: 180 });
const question = mock.questions[0];
const progress = { session: mock, deadlineMs: 15_000_000, questionIndex: 1,
  phase: {section: 0, deadlineMs: 15_000_000},
  answers: { [question.id]: { index: 1, mode: "tap" } }, flags: [question.id] };
const storage = { ...window.localStorage, removeItem: (key) => data.delete(key) };
timing.saveMockProgress(storage, progress);
assert.deepEqual(timing.readMockProgress(storage), progress);
assert.equal(timing.remainingMockSeconds(progress.deadlineMs, 625_000), 14375);
assert.equal(timing.remainingMockSeconds(progress.deadlineMs, 15_000_001), 0);
const answer = { sessionId: mock.sessionId, questionId: question.id, chosenIndex: 1, answerMode: "tap" };
assert.equal((await localActions.submitAnswer(answer)).deferred, true);
assert.equal((await localActions.submitAnswer(answer)).deferred, true);
assert.equal((await localActions.finishSession({ sessionId: mock.sessionId })).answered, 1);
timing.clearMockProgress(storage);
assert.equal(timing.readMockProgress(storage), null);
console.log("Mock progress roundtrip, elapsed clock and submission retry passed.");

const { V2_FORMAT_QUESTIONS, scoreQuestion } = await import("../client/src/data/bank/v2Formats.ts");
const { GLOSSARY_TERMS } = await import("../client/src/data/glossary.ts");
assert.equal(eligible.size, 2053);
assert.equal(new Set(GLOSSARY_TERMS.map((term) => term.id)).size, 301);
assert.deepEqual(
  ["multiple", "matching", "chart"].map((kind) => V2_FORMAT_QUESTIONS.filter(
    (q) => kind === "chart" ? q.chartData : q.interaction?.kind === kind).length),
  [150, 70, 80],
);
for (const item of V2_FORMAT_QUESTIONS) {
  if (!item.interaction) {
    assert.ok(item.correct >= 0 && item.correct < item.options.length);
    assert.ok(scoreQuestion(item, item.correct));
    continue;
  }
  const ids = item.interaction.correctIds;
  assert.ok(scoreQuestion(item, -1, ids));
  assert.equal(scoreQuestion(item, -1, ids.slice(1)), false);
  assert.equal(scoreQuestion(item, -1, ids.map(() => ids[0])), false);
  assert.equal(scoreQuestion(item, -1, [...ids].reverse()), item.interaction.kind === "multiple");
}
const all = await localActions.startSession({ kind: "mock", size: 2053 });
for (const q of all.questions) {
  if (!q.interaction) continue;
  assert.ok(!("correctIds" in q.interaction));
  assert.equal(new Set(q.interaction.optionIds).size, q.options.length);
}
const interactions = [
  V2_FORMAT_QUESTIONS.find((q) => q.interaction?.kind === "multiple"),
  V2_FORMAT_QUESTIONS.find((q) => q.interaction?.kind === "matching"),
  V2_FORMAT_QUESTIONS.find((q) => q.chartData),
];
for (const q of interactions) {
  const result = await localActions.submitAnswer({ sessionId: all.sessionId,
    questionId: q.id, chosenIndex: q.correct, answerIds: q.interaction?.correctIds, answerMode: "tap" });
  assert.equal(result.deferred, true);
  assert.equal(result.expectedAnswer, undefined);
}
const review = await localActions.finishSession({ sessionId: all.sessionId });
assert.equal(review.correct, 3);
assert.equal(review.answered, 3);
assert.ok(review.review[0].expectedAnswer);
assert.equal(review.review[0].expectedAnswer, review.review[0].submittedAnswer);
console.log("Full 2,053-item/301-term runtime, new-format scoring and answer secrecy passed.");
const { questionAudio, explanationAudio } = await import("../client/src/audioMap.ts");
const { glossaryAudio } = await import("../client/src/glossaryAudio.ts");
assert.equal(Object.keys(questionAudio).length, 2053);
assert.equal(Object.keys(explanationAudio).length, 2053);
assert.equal(Object.keys(glossaryAudio).length, 301);
for (const id of eligible) {
  assert.ok(questionAudio[id]?.endsWith(`/${id}-q.mp3`), id);
  assert.ok(explanationAudio[id]?.endsWith(`/${id}-e.mp3`), id);
}
console.log("Question, explanation, and glossary audio URL maps cover all independent bank IDs.");

const caseSession = await localActions.startSession({ kind: "mock", size: 180 });
for (const q of LIBRARY_CASE_QUESTIONS) {
  const shown = caseSession.questions.find(item => item.id === q.id);
  assert.equal(shown.caseStudy.item, LIBRARY_CASE_QUESTIONS.indexOf(q)+1);
  if (shown.interaction) assert.ok(!("correctIds" in shown.interaction));
  const receipt = await localActions.submitAnswer({sessionId: caseSession.sessionId,
    questionId: q.id, chosenIndex: q.correct, answerIds: q.interaction?.correctIds, answerMode: "tap"});
  assert.equal(receipt.deferred, true);
  assert.equal(receipt.explanation, "");
}
const caseReview = await localActions.finishSession({sessionId: caseSession.sessionId});
assert.equal(caseReview.correct, 6);
assert.equal(caseReview.answered, 6);
assert.equal(caseReview.totalQuestions, 180);
assert.deepEqual(caseReview.review.map(q => q.questionId), caseIds);
assert.ok(caseReview.review.every(q => q.explanation));
console.log("Original grouped case: full mock only, six scores and deferred review passed.");
