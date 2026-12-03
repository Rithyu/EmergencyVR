# User Guide

## 1. Starting the application

```bash
# one-time setup
scripts/setup.sh      # macOS/Linux
scripts/setup.ps1     # Windows PowerShell

# every time you want to run it
scripts/dev.sh        # macOS/Linux
scripts/dev.ps1       # Windows PowerShell
```

This starts the backend on `http://localhost:8010` and the frontend on
`http://localhost:5190`. Open the frontend URL in a browser (Chrome/Edge
recommended for WebXR support detection).

See `README.md` for manual (non-script) startup commands and troubleshooting
port conflicts.

## 2. First run

1. **Trainee Gate** — enter a display name (no login/password; this is a
   training simulator, not a secured system). A `TraineeProfile` row is
   created in the backend database.
2. **Dashboard** — shows your session history (empty on first run), average
   score trend, and a shortcut into Scenario Selection.
3. **Scenario Selection** — six cards, each showing the scenario's briefing,
   objectives, and the adaptive-difficulty summary that will apply to your
   *next* attempt (based on your last up to 3 sessions on that scenario — see
   `docs/ALGORITHMS.md` §5). Click "Start Scenario".

## 3. Controls

| Action | Desktop | VR (when a headset is connected and WebXR is supported) |
|---|---|---|
| Move | W / A / S / D | Thumbstick |
| Look | Mouse | Head orientation |
| Crouch (reduces smoke exposure) | C | Squeeze trigger / grip button |
| Interact with nearby prop (alarm, extinguisher, door) | E | Controller trigger, pointed at the prop |
| Toggle minimap | M | — (minimap is rendered on the HUD, always visible) |
| Pause | Esc | — |

A fire alarm must be activated near the start of scenarios that require it
(see each scenario's objectives panel) to receive full Reaction & Alarm
score credit. Fire extinguishers can be used on small fires; using one on a
large fire (intensity ≥ 0.5) is penalized, not rewarded — see
`docs/ALGORITHMS.md` §6.

## 4. VR mode

On page load, the app calls `navigator.xr.isSessionSupported("immersive-vr")`
to check for real WebXR support. If no compatible headset/browser is
detected, the HUD displays "VR unavailable — desktop mode active" and the
simulation runs normally with keyboard/mouse. If supported, an "Enter VR"
button appears in the HUD. No VR capability is ever claimed or faked when
unavailable — see `docs/LIMITATIONS.md`.

## 5. During a scenario

- The **HUD** shows: elapsed time, current objectives with live completion
  state, a fire/smoke alert when you are near a hazard, and (if applicable)
  the "no safe route" warning if every exit has become unsafe.
- The **minimap** shows room outlines, your position, live fire/smoke
  overlay, and the currently recommended hazard-aware route to the nearest
  safe exit or assembly point.
- A scenario ends when you reach the assembly point marker and dwell there
  briefly ("evacuated"), when the scenario's time limit elapses
  ("timed_out"), or when the page is manually exited mid-session.

## 6. After a scenario: Performance Analysis

Shows your overall score and the five category breakdowns (Reaction & Alarm,
Route Selection, Hazard Avoidance, Equipment Interaction, Evacuation
Efficiency) with a short plain-English explanation per category, plus how
this score compares to your own history on that scenario.

All scores come from the backend's server-authoritative replay of your
recorded events (`verify_session`) — not from any number computed or
reported by the browser — so the figures here cannot be manipulated from the
client. See `docs/ARCHITECTURE.md` for why.

## 7. Replay & Heatmap

Pick any past session to:
- **Replay** your recorded path over time on a top-down floor view, with
  fire/smoke state reconstructed at each recorded timestamp.
- View a **heatmap** overlay showing which rooms/corridors you spent the
  most cumulative time exposed to hazard in, aggregated from recorded
  events.

## 8. Research & Comparison

Runs the real benchmark suite (baseline vs. hazard-aware routing, see
`docs/EXPERIMENTAL_RESULTS.md`) on demand and displays the actual resulting
numbers and chart — this is not a static page, it recomputes from the live
backend code each time you click "Run Benchmark Suite".

## 9. Settings

- **Graphics**: Low/Medium/High quality preset (particle counts and shadow
  resolution only — simulation correctness is unaffected).
- **Audio**: volume slider.
- **Controls**: mouse sensitivity slider.
- **Training Guidance**: toggle for on-screen route guidance during guided
  scenarios.
- **VR Comfort**: toggle for comfort locomotion mode (vignette/snap-turn
  style easing, used when in VR).
- **Accessibility**: high-contrast HUD toggle.

Click "Save Preferences" to persist your choices to the backend
(`UserPreference` table, keyed to your trainee profile) so they are restored
on your next visit.
