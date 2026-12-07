import type { BankQuestion } from "./types";
import { PACK_NINE_NEW_FORMATS } from "./pack-09";
import { PACK_TEN_NEW_FORMATS } from "./pack-10";
import { PACK_ELEVEN_NEW_FORMATS } from "./pack-11";
import { PACK_TWELVE_NEW_FORMATS } from "./pack-12";
import { PACK_THIRTEEN_NEW_FORMATS } from "./pack-13";
import { PACK_FOURTEEN_NEW_FORMATS } from "./pack-14";
import { PACK_FIFTEEN_NEW_FORMATS } from "./pack-15";
import { PACK_SIXTEEN_NEW_FORMATS } from "./pack-16";
import { PACK_SEVENTEEN_NEW_FORMATS } from "./pack-17";
import { PACK_EIGHTEEN_NEW_FORMATS } from "./pack-18";

const staged = [
  ...PACK_NINE_NEW_FORMATS,
  ...PACK_TEN_NEW_FORMATS,
  ...PACK_ELEVEN_NEW_FORMATS,
  ...PACK_TWELVE_NEW_FORMATS,
  ...PACK_THIRTEEN_NEW_FORMATS,
  ...PACK_FOURTEEN_NEW_FORMATS,
  ...PACK_FIFTEEN_NEW_FORMATS,
  ...PACK_SIXTEEN_NEW_FORMATS,
  ...PACK_SEVENTEEN_NEW_FORMATS,
  ...PACK_EIGHTEEN_NEW_FORMATS,
];
export const V2_FORMAT_QUESTIONS: BankQuestion[] = staged.map((q) => {
  if (q.kind === "multiple-response") return {
    ...q, kind: "scenario", correct: -1,
    interaction: { kind: "multiple", count: q.chooseCount, correctIds: q.correctSet.map((i) => optionId(q.id, i)) },
  };
  if (q.kind === "matching") return {
    ...q, kind: "scenario", options: q.rightOptions, correct: -1,
    interaction: { kind: "matching", prompts: q.leftItems, correctIds: q.correctMap.map((i) => optionId(q.id, i)) },
  };
  return { ...q, kind: "chart", chartData: { ...q.chart } };
});

export function optionId(questionId: string, index: number): string {
  return `${questionId}:option:${index + 1}`;
}

export function scoreQuestion(q: BankQuestion, chosenIndex: number, ids?: string[]): boolean {
  if (!q.interaction) return chosenIndex === q.correct;
  const key = q.interaction.correctIds;
  if (!ids || ids.length !== key.length || new Set(ids).size !== ids.length) return false;
  return q.interaction.kind === "matching"
    ? key.every((id, row) => id === ids[row])
    : key.every((id) => ids.includes(id));
}

export function describeAnswer(q: BankQuestion, ids?: string[]): string {
  if (!ids) return "";
  return ids.map((id, row) => {
    const text = q.options.find((_, i) => optionId(q.id, i) === id) ?? "Unanswered";
    return q.interaction?.kind === "matching" ? `${q.interaction.prompts[row]}: ${text}` : text;
  }).join(" • ");
}
