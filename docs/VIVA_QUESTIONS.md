# Anticipated Viva Questions

Answers are kept consistent with, and cite, the project's own documentation
and code rather than introducing new claims here.

## Architecture / Design

**Q: Why does the simulation exist in both Python and TypeScript instead of
once, with the frontend just calling an API?**
A: Per-frame gameplay (player movement, fire/smoke rendering, collision)
needs to run at the browser's frame rate with zero network round-trip
latency, which a server-call-per-frame architecture can't provide. But
scoring must not trust the client, or a trainee could report any score they
want. The resolution: TypeScript runs the simulation live for responsive
gameplay; the client only ever sends raw events (movement samples,
interactions, timestamps) to the backend; the backend's `verify_session`
independently replays those raw events through its own Python simulation to
derive hazard exposure and score. See `docs/ARCHITECTURE.md`. The
documented trade-off is that the two implementations must be kept
behaviourally consistent by hand (see `docs/LIMITATIONS.md` §3) since there
is no automated cross-language equivalence test.

**Q: Why A\* and not Dijkstra, or a learned policy?**
A: Dijkstra would also work (A* reduces to it with `h=0`) but the Euclidean
heuristic (`docs/ALGORITHMS.md` §1) prunes the search meaningfully even on
this small graph, and demonstrates the Formal-Basis admissibility argument
directly in code (one of the two foundational CG/AI algorithms this course
asks to be demonstrated). A learned policy was deliberately rejected: the
project brief requires the adaptive/decision logic to be deterministic and
explainable, not a trained model - see the next answer.

**Q: Is the adaptive difficulty system actually machine learning?**
A: No, by explicit design. It's a fixed decision table over the rolling
average of your last ≤3 session scores (`docs/ALGORITHMS.md` §5): no
training data, no weights learned from data, no gradient descent - just
`if/elif` branches with thresholds, and every decision returns a
plain-English explanation naming the exact scores that produced it. This is
stated deliberately, not as a simplification we're hiding.

**Q: How do you guarantee the pathfinder never routes a trainee through
fire?**
A: Node exclusion, not cost penalty. Any node at or above
`UNSAFE_FIRE_RISK = 0.75` (or explicitly blocked) is removed from the graph
*before* the search runs for that call, so no weighting of the cost function
could ever cause the search to select it - verified directly in
`test_pathfinding.py::test_no_safe_route_when_all_exits_blocked` and
`test_hazard_aware_avoids_high_fire_risk_node`. See `docs/ALGORITHMS.md` §1.

## Experimental results

**Q: Your benchmark shows almost no distance difference between baseline
and hazard-aware routing - doesn't that undermine the novelty?**
A: It shows something more specific and more honest than "always finds a
better route": on this building and these 120 sampled conditions, whenever
*any* safe route existed, both algorithms happened to find the same one -
the real, measured difference is that the hazard-aware router correctly
*refuses* to return a path in the 5 samples where every exit was unsafe,
while the baseline, having no hazard concept, still returns one anyway
(see the concrete example in `docs/EXPERIMENTAL_RESULTS.md`). The
"takes a longer but safer path" behaviour is real and is demonstrated
deterministically with injected hazard conditions in
`test_hazard_aware_prefers_safer_over_shorter_route` - it just wasn't the
behaviour this particular sampling happened to exercise, and we report that
rather than cherry-pick a different benchmark to hide it.

**Q: Did you discover and fix anything surprising while building the
benchmark?**
A: Yes - initially `benchmark.py`'s exposure calculation summed hazard risk
over the entire path including the start node, while the pathfinder's own
`RouteResult.hazard_exposure` excludes it, inflating the apparent
improvement through inconsistent accounting rather than a real routing
difference. It was found by inspecting the raw sample data (checking for
any actual per-sample distance/path delta and finding zero), fixed to
measure both algorithms identically, and the benchmark was re-run and
re-documented with the corrected, smaller number.

## Testing / rigor

**Q: How do you know the scores can't be gamed from the browser's dev
tools?**
A: The score is never computed client-side and sent to the server - the
client sends raw timestamped events; `assessment.score_session` only ever
consumes `derive_metrics()` output, which itself comes only from
`simulation.verify_session`'s server-side replay (see `docs/ALGORITHMS.md`
§6). Duplicate/replayed client events are also rejected at ingestion via a
`(session_id, client_event_id)` uniqueness constraint
(`test_duplicate_events_are_rejected`). A trainee could edit any
browser-side state they want; it simply isn't consulted for scoring.

**Q: What hasn't been tested?**
A: Stated directly rather than glossed over, in `docs/LIMITATIONS.md` and
`docs/TEST_REPORT.md`: no physical VR headset was available, so
controller-driven locomotion and stereo rendering on real hardware are
unverified (desktop fallback and the runtime XR-capability check itself
*are* verified); only headless Chromium was used for E2E testing; no
automated performance/frame-rate benchmark or load test was built.

## Scope / honesty

**Q: Is this a real fire-safety simulation?**
A: No, and the documentation says so explicitly (`docs/LIMITATIONS.md` §1).
The fire/smoke models are graph-diffusion approximations chosen for
real-time interactivity and explainability for a CGVR course project, not a
CFD-validated engineering tool, and the project does not claim or support
real-world fire-safety certification use.

**Q: Why only one external citation?**
A: To avoid presenting any citation we couldn't stand behind. The A* paper
(Hart, Nilsson & Raphael, 1968) is cited because the implementation directly
relies on and demonstrates its admissibility argument. No other claim in
this project rests on an external academic source, so none is cited -
inventing citations to look more thorough was explicitly avoided per the
project's own non-negotiable rules (see `docs/METHODOLOGY.md`).
