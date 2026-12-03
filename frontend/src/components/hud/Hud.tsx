import { ScenarioFull } from "@/types/api";

interface HudProps {
  scenario: ScenarioFull;
  elapsed: number;
  hoveredLabel: string | null;
  alarmActivated: boolean;
  visibility: number;
  crouching: boolean;
  fireActive: boolean;
}

function formatTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function Hud({ scenario, elapsed, hoveredLabel, alarmActivated, visibility, crouching, fireActive }: HudProps) {
  return (
    <div className="pointer-events-none absolute inset-0 select-none">
      <div className="absolute left-4 top-4 rounded-lg border border-border bg-panel/90 px-4 py-2">
        <div className="text-xs uppercase tracking-wide text-gray-400">{scenario.name}</div>
        <div className="text-2xl font-semibold tabular-nums">{formatTime(elapsed)}</div>
      </div>

      <div className="absolute left-4 top-20 w-64 rounded-lg border border-border bg-panel/90 px-4 py-3">
        <div className="mb-1 text-xs uppercase tracking-wide text-gray-400">Objectives</div>
        <ul className="space-y-1 text-sm">
          {scenario.objectives.map((o) => (
            <li key={o} className="flex gap-2">
              <span className="text-accent">&bull;</span>
              <span>{o}</span>
            </li>
          ))}
        </ul>
      </div>

      {fireActive && (
        <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-md bg-danger/90 px-4 py-1 text-sm font-semibold tracking-wide">
          FIRE DETECTED{!alarmActivated ? " — ACTIVATE ALARM" : ""}
        </div>
      )}

      {hoveredLabel && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 rounded-md border border-border bg-panel/95 px-4 py-2 text-sm">
          Press <kbd className="rounded bg-panel2 px-1.5 py-0.5">E</kbd> to interact with {hoveredLabel}
        </div>
      )}

      {crouching && (
        <div className="absolute bottom-24 right-6 rounded-md bg-panel2/90 px-3 py-1 text-xs text-gray-300">Crouching (reduced smoke exposure)</div>
      )}

      <div className="absolute inset-0" style={{ backgroundColor: `rgba(20,20,22,${(1 - visibility) * 0.55})` }} />

      <div className="absolute bottom-4 left-4 text-xs text-gray-500">
        WASD move &middot; Mouse look &middot; E interact &middot; C crouch &middot; M minimap &middot; Esc pause
      </div>
    </div>
  );
}
