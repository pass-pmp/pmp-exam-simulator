import { SafeAreaTopScrim } from "./SafeAreaTopScrim";
import wordmarkUrl from "../assets/passpmp-wordmark.png";

// Front door for the app: a full-screen welcome shown once on fresh load.
// Dismissing it is held in App component state only, so it never touches
// the localStorage store and never reappears during the same visit.
// Colors come from the theme.css variables (PMI palette) so it renders
// correctly in both light and dark modes; the logo gradient uses the
// PMI violet endpoints directly.

export function Hero({ onBegin }: { onBegin: () => void }) {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center px-6 text-center"
      style={{ background: "var(--bg)", color: "var(--text)" }}
    >
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <img
        src={wordmarkUrl}
        alt="PassPMP"
        className="w-80 max-w-full rounded-3xl"
      />
      <h1 className="font-display mt-8 max-w-xl text-4xl font-bold leading-tight sm:text-5xl">
        PMP Prep Exam Simulator
      </h1>
      <p className="mt-3 text-lg" style={{ color: "var(--dim)" }}>
        Voice-driven practice for the real exam.
      </p>
      <button
        type="button"
        onClick={onBegin}
        autoFocus
        className="mt-10 rounded-full px-10 py-3 text-lg font-semibold"
        style={{
          background: "var(--accent-strong)",
          color: "#ffffff",
          border: "1px solid var(--border)",
        }}
      >
        Begin
      </button>
    </div>
  );
}
