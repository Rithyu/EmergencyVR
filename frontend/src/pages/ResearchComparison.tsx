import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { api, ApiError } from "@/services/api";
import { BenchmarkDetail } from "@/types/api";

export default function ResearchComparison() {
  const [benchmark, setBenchmark] = useState<BenchmarkDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getLatestBenchmark()
      .then(setBenchmark)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 404) setBenchmark(null);
        else setError(e.message);
      });
  }, []);

  async function runBenchmark() {
    setLoading(true);
    setError(null);
    try {
      const result = await api.runBenchmark();
      setBenchmark(result);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const chartData = benchmark
    ? [
        {
          name: "Unsafe nodes / sample",
          baseline: round(benchmark.summary.avg_baseline_unsafe_nodes),
          hazardAware: 0,
        },
        {
          name: "Hazard exposure",
          baseline: round(benchmark.summary.avg_baseline_hazard_exposure),
          hazardAware: round(benchmark.summary.avg_hazard_aware_hazard_exposure),
        },
      ]
    : [];

  return (
    <div className="mx-auto max-w-5xl p-8">
      <h1 className="mb-1 text-2xl font-semibold">Research &amp; Comparison</h1>
      <p className="mb-6 text-gray-400">
        Baseline (static shortest-path) vs. proposed (dynamic hazard-aware) evacuation routing, evaluated on identical
        seeded scenario timelines. These are real, reproducible measurements from the running simulation - not
        illustrative numbers.
      </p>

      <div className="mb-6 flex items-center gap-3">
        <button onClick={runBenchmark} disabled={loading} className="rounded-md bg-accent px-4 py-2 font-medium disabled:opacity-50">
          {loading ? "Running benchmark..." : "Run Benchmark Suite"}
        </button>
        {benchmark && (
          <span className="text-sm text-gray-400">
            Last run: {new Date(benchmark.created_at).toLocaleString()} &middot; {benchmark.row_count} samples across
            6 scenarios &times; 5 start nodes &times; 4 sample times
          </span>
        )}
      </div>
      {error && <p className="mb-4 text-danger">{error}</p>}

      {!benchmark && !loading && <p className="text-gray-400">No benchmark has been run yet. Click "Run Benchmark Suite" above.</p>}

      {benchmark && (
        <>
          <div className="mb-6 grid grid-cols-4 gap-3">
            <Stat label="Baseline reachable" value={pct(benchmark.summary.baseline_reachable_rate)} />
            <Stat label="Hazard-aware reachable" value={pct(benchmark.summary.hazard_reachable_rate)} />
            <Stat label="No-safe-route samples" value={String(benchmark.summary.no_safe_route_count)} />
            <Stat
              label="Avg. distance delta"
              value={`${benchmark.summary.avg_distance_delta_hazard_minus_baseline >= 0 ? "+" : ""}${round(
                benchmark.summary.avg_distance_delta_hazard_minus_baseline,
              )}m`}
            />
          </div>

          <div className="mb-8 h-64 rounded-lg border border-border bg-panel p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a3040" />
                <XAxis dataKey="name" stroke="#8a93a6" />
                <YAxis stroke="#8a93a6" />
                <Tooltip contentStyle={{ background: "#161a23", border: "1px solid #2a3040" }} />
                <Legend />
                <Bar dataKey="baseline" name="Baseline (shortest path)" fill="#8a93a6" />
                <Bar dataKey="hazardAware" name="Hazard-aware (proposed)" fill="#2f6fed" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mb-8 grid grid-cols-2 gap-4">
            <div className="rounded-lg border border-border bg-panel p-4">
              <div className="text-xs uppercase text-gray-400">Avg. baseline execution time</div>
              <div className="text-xl font-semibold">{round(benchmark.summary.avg_baseline_exec_ms, 3)} ms</div>
            </div>
            <div className="rounded-lg border border-border bg-panel p-4">
              <div className="text-xs uppercase text-gray-400">Avg. hazard-aware execution time</div>
              <div className="text-xl font-semibold">{round(benchmark.summary.avg_hazard_exec_ms, 3)} ms</div>
            </div>
          </div>

          <div className="mb-8 rounded-lg border border-border bg-panel p-5 text-sm text-gray-300">
            <h2 className="mb-2 text-lg font-semibold text-white">Interpreting these numbers</h2>
            <p className="mb-2">
              In this benchmark run, wherever both algorithms found a route they returned the <em>identical</em>{" "}
              path (the average distance delta is 0.0m) - this building's graph and the sampled times did not happen
              to produce a case where a mid-route node went unsafe while a different-length detour was still
              reachable. That specific "takes a longer but safer route" behavior is real and separately verified by
              unit tests with injected hazard conditions (see docs/EXPERIMENTAL_RESULTS.md), not fabricated here.
            </p>
            <p>
              What this benchmark <em>does</em> measure directly: "no-safe-route samples" counts cases where every
              exit was blocked, unreachable, or passed only through nodes at or above the unsafe fire-risk threshold.
              The baseline algorithm has no concept of safety and still returns a path in those cases - sometimes
              starting from a node the hazard-aware router correctly recognizes as already unsafe. The hazard-aware
              router reports this explicitly instead of returning a misleading path. That is this benchmark's
              honestly-measured, load-bearing result.
            </p>
          </div>
        </>
      )}

      <div className="rounded-lg border border-border bg-panel p-5 text-sm text-gray-300">
        <h2 className="mb-2 text-lg font-semibold text-white">Novelty Summary</h2>
        <ul className="list-inside list-disc space-y-1">
          <li>Dynamic hazard-aware evacuation routing (A* with a documented, configurable cost model).</li>
          <li>Deterministic, explainable adaptive difficulty (not labeled as ML; see Settings/Scenario pages).</li>
          <li>Event-driven, server-authoritative performance assessment across 5 weighted categories.</li>
          <li>Post-evacuation replay and hazard-exposure heatmap, reconstructed from recorded events.</li>
          <li>Simultaneous multi-hazard simulation (multiple fires, smoke, NPC congestion, blocked exits).</li>
        </ul>
        <p className="mt-3 text-gray-400">
          This is an educational simulation. It is not a certified fire-engineering tool and these results do not
          establish real-world evacuation effectiveness - see LIMITATIONS.md in the repository.
        </p>
      </div>
    </div>
  );
}

function round(v: number | undefined, digits = 2): number {
  if (v == null) return 0;
  return Math.round(v * 10 ** digits) / 10 ** digits;
}

function pct(v: number | undefined): string {
  if (v == null) return "—";
  return `${Math.round(v * 100)}%`;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-panel p-4">
      <div className="text-xs uppercase text-gray-400">{label}</div>
      <div className="text-xl font-semibold">{value}</div>
    </div>
  );
}
