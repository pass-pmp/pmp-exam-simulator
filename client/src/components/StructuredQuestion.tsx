import { useState } from "react";
import type { PublicQuestion } from "../local/types";

export function StructuredQuestion({ question, saved, onSubmit, disabled }: {
  question: PublicQuestion;
  saved?: string[];
  onSubmit: (ids: string[]) => void;
  disabled: boolean;
}) {
  const interaction = question.interaction;
  const [draft, setDraft] = useState(saved ?? []);
  if (!interaction) return null;
  const required = interaction.kind === "multiple" ? interaction.count : interaction.prompts.length;
  const ready = draft.length === required && draft.every(Boolean) && new Set(draft).size === required;
  const optionStyle = "w-full rounded-lg border p-3 text-left";
  return <fieldset className="mt-4 grid gap-3" disabled={disabled}>
    <legend className="font-semibold">{interaction.kind === "multiple" ? `Select ${required} answers` : "Match each item to one response"}</legend>
    {interaction.kind === "multiple" ? interaction.optionIds.map((id, i) => (
      <button key={id} type="button" aria-pressed={draft.includes(id)} className={optionStyle}
        onClick={() => setDraft((current) => current.includes(id) ? current.filter((v) => v !== id) :
          current.length < required ? [...current, id] : current)}
        style={{ background: draft.includes(id) ? "var(--surface2)" : "var(--surface)" }}>
        {String.fromCharCode(65 + i)}. {question.options[i]}
      </button>
    )) : interaction.prompts.map((prompt, i) => (
      <label key={i} className="grid gap-1">
        <span>{prompt}</span>
        <select className={optionStyle} value={draft[i] ?? ""}
          onChange={(event) => {
            const selected = event.target.value;
            setDraft((current) => Array.from({ length: required }, (_, row) => row === i ? selected : current[row] ?? ""));
          }}>
          <option value="">Choose a response</option>
          {interaction.optionIds.map((id, j) => (
            <option key={id} value={id} disabled={draft.includes(id) && draft[i] !== id}>{question.options[j]}</option>
          ))}
        </select>
      </label>
    ))}
    <button type="button" className="rounded-lg p-3 font-bold" disabled={!ready || disabled}
      onClick={() => onSubmit(draft)} style={{ background: "var(--surface2)" }}>
      Confirm answers
    </button>
  </fieldset>;
}

function present(value: unknown, key: string): React.ReactNode {
  if (typeof value === "number" || typeof value === "string") return String(value);
  if (Array.isArray(value)) return value.every((v) => typeof v === "number" || typeof v === "string")
    ? value.join(", ") : <ul className="grid gap-2">{value.map((v, i) => <li key={i}>{present(v, `${key}-${i}`)}</li>)}</ul>;
  if (value && typeof value === "object") return <dl className="grid gap-1">
    {Object.entries(value).map(([name, v]) => <div key={name}>
      <dt className="font-semibold">{name.replace(/([a-z])([A-Z])/g, "$1 $2")}</dt>
      <dd>{present(v, `${key}-${name}`)}</dd>
    </div>)}
  </dl>;
  return null;
}

export function ChartReferenceData({ data }: { data: Record<string, unknown> }) {
  const { title, chartType, ...values } = data;
  return <figure className="mt-4 rounded-lg border p-3">
    <figcaption className="font-semibold">{typeof title === "string" ? title : "Chart reference"}{typeof chartType === "string" ? ` (${chartType.replace(/-/g, " ")})` : ""}</figcaption>
    {present(values, "chart")}
  </figure>;
}
