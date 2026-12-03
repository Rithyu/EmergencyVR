# Demo Script (~5 minutes, jury presentation)

Start both servers beforehand (`scripts/dev.ps1` / `scripts/dev.sh`) so the
jury isn't watching a startup log. Have the frontend (`http://localhost:5190`)
open in a browser window, maximized.

## 0. One-line framing (15s)

"This is a VR-capable emergency evacuation trainer. The headline isn't the
3D scene - it's that every safety-relevant decision behind it (which route
is safe, how difficulty adapts, how you're scored) is a deterministic,
explainable algorithm we can show you the code and the test for, not a black
box."

## 1. Trainee Gate → Dashboard (20s)

Type a name, land on the Dashboard. "This is a session history view — empty
right now since this is a fresh profile."

## 2. Scenario Selection (30s)

"Six scenarios, each independently testable." Point at the adaptive
difficulty line on one card: "This number isn't hardcoded - it's computed
live from the rolling average of your last three attempts on this scenario,
by a fixed decision table in `adaptive_difficulty.py`, not a trained model."
Click **Basic Evacuation**.

## 3. The 3D simulation (90s) — the core demo

- Let the scene load; point out the two-floor procedurally-generated
  building (no imported 3D assets - every wall, door gap, and staircase step
  is generated from `assets/building_graph.json`).
- Walk to the fire alarm, press **E** to activate it (note the HUD objective
  ticking off and the Reaction & Alarm category this feeds).
- Open the minimap (**M**), point at the recommended route overlay: "This
  updates live - it's hazard-aware A* re-running as fire and smoke spread,
  not a precomputed path."
- Walk toward a room with visible fire/smoke; narrate: "Smoke reduces
  visibility and feeds into the same cost function the pathfinder uses -
  that's the 'multi-hazard sharing one state' novelty: fire, smoke, NPC
  congestion, and blocked exits are all read by the same router."
- Reach the assembly point marker outside and let the session auto-complete.

## 4. Performance Analysis (30s)

Show the 5-category score breakdown. "Every one of these numbers comes from
the backend replaying your raw recorded events through its own simulation
server-side — `verify_session` — not from anything the browser reported
about itself. That's deliberate: a trainee can't just POST a fake high
score."

## 5. Replay & Heatmap (30s)

Pick the just-completed session. Scrub the replay slider; show the hazard
heatmap overlay. "Reconstructed entirely from recorded events — this is the
post-evacuation analysis novelty."

## 6. Research & Comparison (45s) — the honesty moment

Click "Run Benchmark Suite" live (it actually re-executes
`backend/app/core/benchmark.py` against the running code - not a cached
screenshot). While it runs: "We measured baseline shortest-path against our
hazard-aware router on 120 real samples. The honest result: on this specific
building and these sample times, both routers return the identical path
whenever a route exists at all — the measurable difference is entirely in
the 5 cases where every exit becomes unsafe and our router correctly refuses
to return a path, while the naive baseline still would. We chose to report
that honestly rather than present an inflated 'always finds a safer detour'
number that this particular benchmark run doesn't actually support — the
longer-but-safer-route behavior is real, and separately verified by a unit
test with an injected hazard, cited right there on the page."

This is the single most important line of the whole demo: it demonstrates
the project did real measurement and reported what it found, including a
null-ish result, rather than fabricating a bigger number.

## 7. Settings + VR note (20s)

Open Settings briefly. Then: "On real WebXR hardware this detects the
headset and offers VR mode automatically — `navigator.xr.isSessionSupported`
is checked at runtime, nothing is hardcoded to claim VR support. We did not
have a physical headset available during development, and we say so
explicitly in `docs/LIMITATIONS.md` rather than claiming untested VR
functionality works."

## 8. Close (20s)

"Backend: 62 passing tests. Frontend: 12 unit + 2 end-to-end tests, all
against the real running app, not mocks. Full test and experimental results
are in the repo's `docs/` folder for anything you'd like to verify yourselves."

## If something breaks live

- Backend/frontend not running: `scripts/dev.ps1` in two terminals, or see
  `README.md` manual steps.
- If a scenario session fails to auto-complete (e.g. walked past the
  assembly point trigger radius), fall back to narrating the Performance
  Analysis page from a previously completed session visible on the
  Dashboard instead of forcing a live completion.
