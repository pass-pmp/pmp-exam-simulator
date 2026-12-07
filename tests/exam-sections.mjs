import assert from "node:assert/strict";
import {
  BREAK_MS, fullMockSectionEnds, canOpenQuestion, startSectionBreak, resumeAfterBreak, tickExam,
} from "../client/src/local/examSections.ts";

const ends = fullMockSectionEnds(180, 6);
assert.deepEqual(ends, [6, 93, 180]); // six is the fixture, not a PMI published size
assert.deepEqual(fullMockSectionEnds(180, 5), [5, 92, 180]);
assert.throws(() => fullMockSectionEnds(180, 0));
const start = 100_000;
const phase = { section: 0, deadlineMs: start + 240 * 60 * 1000 };
assert.ok(canOpenQuestion(ends, phase, 5));
assert.ok(!canOpenQuestion(ends, phase, 6));
const at = start + 20_000;
const firstBreak = startSectionBreak(ends, phase, at);
assert.equal(firstBreak.breakUntilMs, at + BREAK_MS);
assert.equal(firstBreak.frozenMs, phase.deadlineMs - at);
assert.equal(startSectionBreak(ends, firstBreak, at), firstBreak);
for (const i of [0, 5, 6, 92, 93]) assert.ok(!canOpenQuestion(ends, firstBreak, i));
const restored = JSON.parse(JSON.stringify(firstBreak));
assert.deepEqual(tickExam(restored, at + 1000), firstBreak);
const after = tickExam(restored, at + BREAK_MS + 30_000);
assert.equal(after.deadlineMs, phase.deadlineMs + BREAK_MS);
assert.equal(after.deadlineMs - (at + BREAK_MS + 30_000), firstBreak.frozenMs - 30_000);
assert.equal(resumeAfterBreak(firstBreak, at + 10_000).deadlineMs, phase.deadlineMs + 10_000);
assert.ok(!canOpenQuestion(ends, after, 5));
assert.ok(canOpenQuestion(ends, after, 6));
assert.ok(canOpenQuestion(ends, after, 92));
assert.ok(!canOpenQuestion(ends, after, 93));
const secondAt = at + BREAK_MS + 90_000;
const secondBreak = startSectionBreak(ends, after, secondAt);
const last = tickExam(secondBreak, secondAt + BREAK_MS);
assert.ok(!canOpenQuestion(ends, last, 92));
assert.ok(canOpenQuestion(ends, last, 93));
assert.ok(canOpenQuestion(ends, last, 179));
assert.equal(startSectionBreak(ends, last, secondAt + BREAK_MS + 500), last);
assert.equal(startSectionBreak(ends, phase, phase.deadlineMs), phase);
console.log("Case boundary, two breaks, first/second section locks and break resume passed.");
