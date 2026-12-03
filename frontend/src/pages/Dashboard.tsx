import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "@/services/api";
import { useTraineeStore } from "@/stores/traineeStore";
import { ScenarioSummary, TrainingHistoryItem } from "@/types/api";

export default function Dashboard() {
  const traineeId = useTraineeStore((s) => s.traineeId);
  const traineeName = useTraineeStore((s) => s.traineeName);
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>([]);
  const [history, setHistory] = useState<TrainingHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!traineeId) return;
    Promise.all([api.listScenarios(), api.getHistory(traineeId)])
      .then(([s, h]) => {
        setScenarios(s);
        setHistory(h);
      })
      .finally(() => setLoading(false));
  }, [traineeId]);

  const completed = history.filter((h) => h.overall_score != null);
  const latestScore = completed[0]?.overall_score ?? null;

  return (
    <div className="mx-auto max-w-5xl p-8">
      <h1 className="mb-1 text-2xl font-semibold">Welcome, {traineeName}</h1>
      <p className="mb-8 text-gray-400">Pick up where you left off, or start a new training scenario.</p>

      <div className="mb-8 grid grid-cols-3 gap-4">
        <StatCard label="Sessions Completed" value={completed.length.toString()} />
        <StatCard label="Latest Score" value={latestScore != null ? `${latestScore.toFixed(0)} / 100` : "—"} />
        <StatCard label="Available Modules" value={scenarios.length.toString()} />
      </div>

      <div className="mb-8 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Training Modules</h2>
        <Link to="/scenarios" className="text-sm text-accent hover:underline">
          View all scenarios
        </Link>
      </div>
      {loading ? (
        <p className="text-gray-400">Loading...</p>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {scenarios.slice(0, 4).map((s) => (
            <Link
              key={s.id}
              to={`/simulation/${s.id}`}
              className="rounded-lg border border-border bg-panel p-4 hover:border-accent"
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="font-medium">{s.name}</span>
                <span className="rounded bg-panel2 px-2 py-0.5 text-xs uppercase text-gray-400">{s.difficulty}</span>
              </div>
              <p className="text-sm text-gray-400">{s.description}</p>
            </Link>
          ))}
        </div>
      )}

      <h2 className="mb-3 mt-10 text-lg font-semibold">Training History</h2>
      {history.length === 0 ? (
        <p className="text-gray-400">No sessions recorded yet.</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-left text-gray-400">
            <tr>
              <th className="py-2">Scenario</th>
              <th className="py-2">Started</th>
              <th className="py-2">Outcome</th>
              <th className="py-2">Score</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {history.map((h) => (
              <tr key={h.session_id} className="border-t border-border">
                <td className="py-2">{h.scenario_id.replace(/_/g, " ")}</td>
                <td className="py-2 text-gray-400">{new Date(h.started_at).toLocaleString()}</td>
                <td className="py-2 capitalize">{h.outcome}</td>
                <td className="py-2">{h.overall_score != null ? h.overall_score.toFixed(0) : "—"}</td>
                <td className="py-2 text-right">
                  {h.overall_score != null && (
                    <Link to={`/analysis/${h.session_id}`} className="text-accent hover:underline">
                      View report
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-panel p-4">
      <div className="text-xs uppercase tracking-wide text-gray-400">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}
