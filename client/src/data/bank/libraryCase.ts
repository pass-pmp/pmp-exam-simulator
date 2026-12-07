import type { BankQuestion } from "./types";
import { optionId } from "./v2Formats";

export const LIBRARY_CASE = {
  id: "case-library-returns-v1",
  title: "Library returns pilot",
  scenario: "A regional library network is replacing manual book-return check-in with kiosks at six branches. The contract requires approved accessibility evidence before any branch is enabled. Two branches are piloting the kiosks in two-week software increments alongside fixed hardware milestones. The approved release plan calls for both pilot branches to launch together. Its gate requires at least 99% check-in accuracy, completed staff training and approved accessibility evidence at both branches. Only the steering committee can change that plan.\n\nIn pilot week two, accuracy reaches 99.4% and staff training is complete at both branches. The reviewer approves Branch A but finds a keyboard-focus defect at Branch B. The vendor offers an emergency patch, and the sponsor wants both branches live on Friday to keep a publicity slot. Open defects at the end of four reporting weeks are 12, 9, 7 and 8. The week-four count includes the Branch B defect.",
} as const;

const make = (n: number, data: Omit<BankQuestion, "id" | "topic" | "processGroup" | "scenario" | "caseStudy">): BankQuestion => ({
  id: `${LIBRARY_CASE.id}-${String(n).padStart(2, "0")}`,
  topic: LIBRARY_CASE.title,
  processGroup: null,
  scenario: LIBRARY_CASE.scenario,
  caseStudy: { id: LIBRARY_CASE.id, title: LIBRARY_CASE.title, item: n, total: 6 },
  ...data,
});

const ids = (n: number, indices: number[]) =>
  indices.map(i => optionId(`${LIBRARY_CASE.id}-${String(n).padStart(2, "0")}`, i));

export const LIBRARY_CASE_QUESTIONS: BankQuestion[] = [
  make(1, { kind: "scenario", domain: "process", format: "first",
    stem: "What should the project manager do first?",
    options: [
      "Enable both branches because check-in accuracy exceeds the target.",
      "Document the unmet criterion, evaluate the patch and one-branch alternatives with the team, and bring a recommendation to the steering committee.",
      "Put the issue on the next sprint backlog and keep both launch dates.",
      "Ask the vendor to decide whether the defect blocks launch.",
    ], correct: 1,
    explanation: "Accuracy and training passed, but Branch B lacks approved accessibility evidence. Evaluate compliant options and refer any change to the steering committee, which owns the release decision.",
    trap: "A passed metric does not override another mandatory release criterion.",
  }),
  make(2, { kind: "scenario", domain: "business", format: "best",
    stem: "Which two items provide the strongest evidence that Branch B meets the pilot readiness gate?",
    options: [
      "The confirmed publicity announcement.",
      "Reviewer-approved results for the failed keyboard path and affected regression cases.",
      "The vendor’s assurance that the patch is low-risk.",
      "A documented recheck against the training, accuracy and accessibility criteria.",
      "A green milestone marker in the schedule.",
    ], correct: -1, interaction: { kind: "multiple", count: 2, correctIds: ids(2, [1,3]) },
    explanation: "Branch B needs reviewer-approved evidence that the accessibility defect is fixed. The documented recheck also confirms the other launch criteria still hold.",
    trap: "Vendor confidence and a green schedule marker do not prove readiness.",
  }),
  make(3, { kind: "scenario", domain: "process", format: "best",
    stem: "Branch A meets its branch-level checks. What makes an A-only Friday launch viable under the approved release plan?",
    options: [
      "Enable A and seek retroactive approval.",
      "Have the branch managers approve the change separately.",
      "Obtain steering committee approval of the revised plan and keep B disabled until its criteria are met.",
      "Temporarily remove the keyboard check at B.",
    ], correct: 2,
    explanation: "The current plan requires both pilot branches to launch together. Only the steering committee can approve an A-only exception, and the accessibility contract still applies to B.",
    trap: "Technical readiness at A does not grant authority to change the release plan.",
  }),
  make(4, { kind: "scenario", domain: "people", format: "best",
    stem: "Match each situation to the project manager’s most appropriate response.",
    options: [
      "Update the branch communications to reflect the approved dates.",
      "Assign the patch assessment and retest to an owner with a due date.",
      "Facilitate a discussion of compliant options and decision criteria.",
    ], correct: -1, interaction: { kind: "matching", prompts: [
      "The sponsor and accessibility reviewer disagree about Friday.",
      "Once a staggered launch is approved, branch staff need their dates.",
      "The vendor must estimate the patch and retest it.",
    ], correctIds: ids(4, [2,0,1]) },
    explanation: "Facilitate the sponsor and reviewer discussion, communicate approved dates to staff, and give the vendor work a named owner and deadline.",
    trap: "Use the response that addresses the immediate need, not the same communication method for all three.",
  }),
  make(5, { kind: "chart", domain: "process", format: "best",
    stem: "What should the project manager report from the open-defect trend and the gate evidence?",
    options: [
      "The open count fell by four overall and rose by one in week four. Branch B’s accessibility criterion remains unmet.",
      "Every week improved.",
      "The trend proves Branch B is ready.",
      "Exactly one defect opened and none closed in week four.",
    ], correct: 0,
    chartData: { title: "Open defects at week end", weeklyCounts: { "Week 1": 12, "Week 2": 9, "Week 3": 7, "Week 4": 8 } },
    explanation: "Open defects fell from 12 to 8, then rose from 7 to 8 in week four. The net count alone does not show how many defects opened or closed, and the keyboard-focus defect is still open.",
    trap: "Do not infer defect inflows, closures or release readiness from net counts.",
  }),
  make(6, { kind: "scenario", domain: "business", format: "next",
    stem: "After an approved A-only launch, how should the project manager record the outcome?",
    options: [
      "Record both branches as launched because staff completed training.",
      "Mark Branch B ready because the vendor promised a patch.",
      "Close both readiness checks when the publicity runs.",
      "Record A’s launch and leave B’s readiness issue open with an owner, evidence needed and the next review.",
    ], correct: 3,
    explanation: "Record the actual rollout. Branch B remains outstanding until the required accessibility evidence is approved.",
    trap: "A commitment or announcement is not evidence of acceptance.",
  }),
];
