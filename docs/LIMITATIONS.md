# Limitations

Stated explicitly and up front, per this project's own integrity rules: this
section exists so that nothing here is discovered by a reviewer instead of
disclosed by the authors.

## 1. Not a certified fire-safety tool

The fire growth, smoke diffusion, and evacuation-time models are
**educational graph-diffusion approximations** chosen for real-time
interactivity and explainability (see `docs/ALGORITHMS.md` §2-3), not a
computational-fluid-dynamics or validated fire-engineering simulation (e.g.
FDS/Pyrosim-class tools). Absolute numeric outputs (intensity, visibility,
evacuation-time estimates) should not be read as predictions of real fire
behaviour or used for actual building safety certification, code compliance,
or life-safety decisions.

## 2. No physical VR hardware was available or tested

This is the most important unverified item in the whole project. No WebXR
headset (Quest, Vive, Index, etc.) was accessible in this development
environment. What **was** verified:

- `useXRSupport()` correctly calls the real `navigator.xr.isSessionSupported`
  API and correctly reports "unsupported" in the Chromium/Playwright
  environment used for testing, with the UI correctly falling back to
  desktop controls and stating this on screen rather than hiding it or
  claiming VR support that doesn't exist.
- The `@react-three/xr` integration (`VRLocomotion.tsx`, the XR button, the
  WebXR session request) is written against the real API and type
  definitions and compiles/builds cleanly, but its actual runtime behaviour
  on a headset — controller input mapping, comfort locomotion, stereo
  rendering performance, hand/controller tracking — has not been observed on
  real hardware and is reported here as **unverified**, not as working.

## 3. Dual implementation consistency is structural, not test-enforced

The simulation exists twice (Python backend = scoring authority, TypeScript
= live client rendering) for the reasons in `docs/ARCHITECTURE.md`. Both
implementations are independently unit-tested against the same documented
formulas and behaviours (see `docs/TEST_REPORT.md`), but there is no single
cross-language property/fuzz test asserting the two produce bit-identical
trajectories over arbitrary input sequences. A future divergence (e.g. one
side's formula changed without updating the other) would currently only be
caught by a human noticing a test asserting the wrong documented behaviour in
one language and not the other, not by an automated cross-check.

## 4. Simplified crowd/NPC model

NPCs (`backend/app/core/npc.py`) each independently plan and follow the
shortest baseline path to the nearest exit, contributing to a per-node
congestion value; they do not negotiate with each other, queue realistically
at doorways, or model panic/crowd psychology. This is stated as a
deliberate scope simplification (see `docs/ALGORITHMS.md` §4), not a bug,
but it means congestion numbers should be read as a simplified contributor
to route cost, not a crowd-dynamics result.

## 5. Benchmark scope

The experimental comparison in `docs/EXPERIMENTAL_RESULTS.md` covers 120
samples across this project's 6 scenarios, 5 representative start nodes, and
4 sample times each, on this project's single 25-node building graph. It
does not generalize to other building layouts, larger graphs, or different
hazard configurations without re-running the benchmark against them. The
benchmark's headline numeric result (a ~9.5% average hazard-exposure
reduction) was found, on inspection, to arise entirely from 5 "no safe
route" samples rather than per-sample route differences — this is reported
plainly in `docs/EXPERIMENTAL_RESULTS.md` rather than smoothed over.

## 6. Performance was not formally benchmarked

Frame rate and simulation step time under load (e.g. with the maximum 6 fire
sources and 5 NPCs simultaneously active) were observed informally during
development on one development machine and did not present issues, but no
automated frame-timing benchmark was built, and no claim is made about
performance on lower-spec hardware or standalone VR headsets.

## 7. Authentication and multi-user isolation

There is no login/password system. A "trainee" is just a display name typed
into the Trainee Gate page, matched to (or creating) a `TraineeProfile` row.
This is appropriate for a single-machine classroom/lab training tool, not
for a deployment where session data needs to be protected against other
users of the same machine.

## 8. Browser/platform testing scope

Automated E2E testing (Playwright) ran only against headless Chromium. The
app was developed and manually verified only on Windows with a
Chromium-based browser. Firefox/Safari rendering and WebXR behaviour, and
non-Windows backend deployment, were not exercised.

## 9. Single citation

Per `docs/METHODOLOGY.md`, this project cites exactly one external academic
source (Hart, Nilsson & Raphael's 1968 A* paper) because it is the only
claim in the project that rests on a specific, easily-verifiable prior
result. No other citations are made anywhere in the documentation, by
design, to avoid presenting an unverified or fabricated reference as real.
