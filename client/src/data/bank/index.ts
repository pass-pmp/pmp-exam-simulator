import { V2_FORMAT_QUESTIONS } from "./v2Formats";
import { LIBRARY_CASE_QUESTIONS } from "./libraryCase";
import { PACK_NINE_QUESTIONS } from "./pack-09";
import { PACK_TEN_QUESTIONS } from "./pack-10";
import { PACK_ELEVEN_QUESTIONS } from "./pack-11";
import { PACK_TWELVE_QUESTIONS } from "./pack-12";
import { PACK_THIRTEEN_QUESTIONS } from "./pack-13";
import { PACK_FOURTEEN_QUESTIONS } from "./pack-14";
import { PACK_FIFTEEN_QUESTIONS } from "./pack-15";
import { PACK_SIXTEEN_QUESTIONS } from "./pack-16";
import { PACK_SEVENTEEN_QUESTIONS } from "./pack-17";
import { PACK_EIGHTEEN_QUESTIONS } from "./pack-18";
// Original practice bank written for this artifact. Split into per-pack modules in P0-3 (November 13, 2026); question text is unchanged from the single file bank.

import { BUSINESS_QUESTIONS, PROCESS_QUESTIONS, SCENARIO_QUESTIONS } from "./legacy-core";
import { WEEK_ONE_QUESTIONS } from "./legacy-week-one";
import { FORMULA_QUESTIONS } from "./legacy-formula";
import { WEEK_TWO_QUESTIONS } from "./legacy-week-two";
import { WEEK_THREE_QUESTIONS } from "./legacy-week-three";
import { WEEK_FOUR_QUESTIONS } from "./legacy-week-four";
import { WEEK_FIVE_QUESTIONS } from "./legacy-week-five";
import { WEEK_SIX_QUESTIONS } from "./legacy-week-six";
import { CHART_QUESTIONS } from "./legacy-chart";
import { PACK_ONE_QUESTIONS } from "./pack-01";
import { PACK_TWO_QUESTIONS } from "./pack-02";
import { PACK_THREE_QUESTIONS } from "./pack-03";
import { PACK_FOUR_QUESTIONS } from "./pack-04";
import { PACK_FIVE_QUESTIONS } from "./pack-05";
import { PACK_SIX_QUESTIONS } from "./pack-06";
import { PACK_SEVEN_QUESTIONS } from "./pack-07";
import { PACK_EIGHT_QUESTIONS } from "./pack-08";
import { DOMAINS } from "./types";
import type { BankQuestion, DomainKey } from "./types";

export * from "./types";
export { BUSINESS_QUESTIONS, PROCESS_QUESTIONS, SCENARIO_QUESTIONS } from "./legacy-core";
export { WEEK_ONE_QUESTIONS } from "./legacy-week-one";
export { FORMULA_QUESTIONS } from "./legacy-formula";
export { WEEK_TWO_QUESTIONS } from "./legacy-week-two";
export { WEEK_THREE_QUESTIONS } from "./legacy-week-three";
export { WEEK_FOUR_QUESTIONS } from "./legacy-week-four";
export { WEEK_FIVE_QUESTIONS } from "./legacy-week-five";
export { WEEK_SIX_QUESTIONS } from "./legacy-week-six";
export { CHART_QUESTIONS } from "./legacy-chart";
export { PACK_ONE_QUESTIONS } from "./pack-01";
export { PACK_TWO_QUESTIONS } from "./pack-02";
export { PACK_THREE_QUESTIONS } from "./pack-03";
export { PACK_FOUR_QUESTIONS } from "./pack-04";
export { PACK_FIVE_QUESTIONS } from "./pack-05";
export { PACK_SIX_QUESTIONS } from "./pack-06";
export { PACK_SEVEN_QUESTIONS } from "./pack-07";
export { PACK_EIGHT_QUESTIONS } from "./pack-08";

export const ALL_SCENARIO_QUESTIONS: BankQuestion[] = [
  ...SCENARIO_QUESTIONS,
  ...PROCESS_QUESTIONS,
  ...BUSINESS_QUESTIONS,
  ...WEEK_ONE_QUESTIONS,
  ...WEEK_TWO_QUESTIONS,
  ...WEEK_THREE_QUESTIONS,
  ...WEEK_FOUR_QUESTIONS,
  ...WEEK_FIVE_QUESTIONS,
  ...WEEK_SIX_QUESTIONS,
  ...PACK_ONE_QUESTIONS,
  ...PACK_TWO_QUESTIONS,
  ...PACK_THREE_QUESTIONS,
  ...PACK_FOUR_QUESTIONS,
  ...PACK_FIVE_QUESTIONS.filter((q) => q.kind === "scenario"),
  ...PACK_SIX_QUESTIONS,
  ...PACK_SEVEN_QUESTIONS,
  ...PACK_EIGHT_QUESTIONS,
  ...PACK_NINE_QUESTIONS,
  ...PACK_TEN_QUESTIONS,
  ...PACK_ELEVEN_QUESTIONS,
  ...PACK_TWELVE_QUESTIONS,
  ...PACK_THIRTEEN_QUESTIONS,
  ...PACK_FOURTEEN_QUESTIONS,
  ...PACK_FIFTEEN_QUESTIONS,
  ...PACK_SIXTEEN_QUESTIONS,
  ...PACK_SEVENTEEN_QUESTIONS,
  ...PACK_EIGHTEEN_QUESTIONS,
  ...V2_FORMAT_QUESTIONS.filter((q) => q.kind === "scenario"),
];

export const ALL_CHART_QUESTIONS = [
  ...CHART_QUESTIONS,
  ...PACK_FIVE_QUESTIONS.filter((q) => q.kind === "chart"),
  ...V2_FORMAT_QUESTIONS.filter((q) => q.kind === "chart"),
];

export const ALL_FORMULA_QUESTIONS = [
  ...FORMULA_QUESTIONS,
  ...PACK_FIVE_QUESTIONS.filter((q) => q.kind === "formula"),
];

export const ALL_QUESTIONS: BankQuestion[] = [
  ...ALL_SCENARIO_QUESTIONS,
  ...ALL_CHART_QUESTIONS,
  ...ALL_FORMULA_QUESTIONS,
];

export function findQuestion(id: string): BankQuestion | undefined {
  return ALL_QUESTIONS.find((q) => q.id === id) ?? LIBRARY_CASE_QUESTIONS.find((q) => q.id === id);
}

export function spokenQuestionText(q: BankQuestion): string {
  const letters = ["A", "B", "C", "D"];
  const opts = q.options
    .map((o, i) => `Option ${letters[i] ?? ""}: ${o}`)
    .join(". ");
  return `${q.scenario} ${q.stem} ${opts}.`;
}

export function spokenExplanationText(q: BankQuestion): string {
  return `${q.explanation} Exam trap: ${q.trap}`;
}

export function allocationForSize(size: number): Record<DomainKey, number> {
  const result: Record<DomainKey, number> = {
    people: 0,
    "process": 0,
    business: 0,
  };
  const remainders: { key: DomainKey; rem: number }[] = [];
  let assigned = 0;
  for (const d of DOMAINS) {
    const exact = (size * d.weight) / 100;
    const base = Math.floor(exact);
    result[d.key] = base;
    assigned += base;
    remainders.push({ key: d.key, rem: exact - base });
  }
  remainders.sort((a, b) => b.rem - a.rem);
  let idx = 0;
  while (assigned < size && remainders.length > 0) {
    const entry = remainders[idx % remainders.length];
    if (entry) {
      result[entry.key] += 1;
      assigned += 1;
    }
    idx += 1;
  }
  return result;
}
