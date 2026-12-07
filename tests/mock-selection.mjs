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
const seen = new Set();
for (const size of [25, 50, 75, 100, 120, 150, 180, eligible.size + 1]) {
  for (let repeat = 0; repeat < (size > eligible.size ? 1 : 20); repeat++) {
    const mock = await localActions.startSession({ kind: "mock", size });
    const count = Math.min(size, eligible.size);
    const ids = new Set(mock.questions.map((q) => q.id));
    assert.equal(mock.questions.length, count);
    assert.equal(ids.size, count);
    assert.equal(mock.durationSeconds, count * 80);
    for (const q of mock.questions) {
      assert.ok(eligible.has(q.id));
      if (size === 180) seen.add(q.id);
    }
    for (const m of mock.mix) {
      assert.equal(m.count, mock.questions.filter((q) => q.domain === m.key).length);
    }
  }
}
for (const kind of ["chart", "formula"]) {
  const drill = await localActions.startSession({ kind });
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
const progress = { session: mock, deadlineMs: 15_000_000, questionIndex: 18,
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
