import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link, useParams } from "react-router-dom";

import { api } from "@/services/api";
import { AssessmentOut } from "@/types/api";

const CATEGORY_LABELS: Record<string, string> = {
  reaction_alarm: "Reaction & Alarm",
  route_selection: "Route Selection",
  hazard_avoidance: "Hazard Avoidance",
  equipment_interaction: "Equipment Use",
  evacuation_efficiency: "Efficiency",
};

export default function PerformanceAnalysis() {
  const { sessionId = "" } = useParams();
  const [assessment, setAssessment] = useState<AssessmentOut | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getAssessment(Number(sessionId))
      .then(setAssessment)
      .catch((e) => setError(e.message));
  }, [sessionId]);

  if (error) return <div className="p-8 text-danger">{error}</div>;
  if (!assessment) return <div className="p-8 text-gray-400">Loading assessment...</div>;

  const chartData = Object.entries(assessment.categories).map(([key, c]) => ({
    name: CATEGORY_LABELS[key] ?? key,
    score: Math.round(c.score),
    weight: c.weight,
  }));

  return (
    <div className="mx-auto max-w-4xl p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Performance Analysis</h1>
        <div className="flex gap-3 text-sm">
          <Link to={`/replay/${sessionId}`} className="rounded-md border border-border px-3 py-1.5 hover:bg-panel2">
            View Replay &amp; Heatmap
          </Link>
          <Link to="/scenarios" className="rounded-md bg-accent px-3 py-1.5 hover:bg-blue-600">
            Train Again
          </Link>
        </div>
      </div>

      <div className="mb-8 flex items-center gap-6 rounded-lg border border-border bg-panel p-6">
        <div className="text-5xl font-bold">{assessment.overall_score.toFixed(0)}</div>
        <div>
          <div className="text-sm text-gray-400">Overall Score (out of 100)</div>
          <div className="text-xs text-gray-500">
            Weighted across 5 categories: Reaction &amp; Alarm (20), Route Selection (25), Hazard Avoidance (25),
            Equipment Use (10), Evacuation Efficiency (20).
          </div>
        </div>
      </div>

      <div className="mb-8 h-64 rounded-lg border border-border bg-panel p-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} layout="vertical" margin={{ left: 40 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2a3040" horizontal={false} />
            <XAxis type="number" domain={[0, 100]} stroke="#8a93a6" />
            <YAxis type="category" dataKey="name" stroke="#8a93a6" width={140} />
            <Tooltip contentStyle={{ background: "#161a23", border: "1px solid #2a3040" }} />
            <Bar dataKey="score" fill="#2f6fed" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-3">
        {Object.entries(assessment.categories).map(([key, c]) => (
          <div key={key} className="rounded-lg border border-border bg-panel p-4">
            <div className="mb-1 flex items-center justify-between">
              <span className="font-medium">{CATEGORY_LABELS[key] ?? key}</span>
              <span className="text-sm text-gray-400">
                {c.score.toFixed(0)} / 100 &middot; weight {c.weight}
              </span>
            </div>
            <p className="text-sm text-gray-400">{c.detail}</p>
          </div>
        ))}
      </div>

      <div className="mb-8 rounded-lg border border-border bg-panel p-5">
        <h2 className="mb-3 text-lg font-semibold">Personalized Recommendations</h2>
        <ul className="space-y-2 text-sm">
          {assessment.recommendations.map((r, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-accent">&bull;</span>
              {r}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-lg border border-border bg-panel p-5">
        <h2 className="mb-2 text-lg font-semibold">Recommended Route</h2>
        <p className="text-sm text-gray-400">
          The hazard-aware path the backend computed for your final position:
        </p>
        <p className="mt-2 font-mono text-sm text-gray-300">
          {assessment.recommended_path.length ? assessment.recommended_path.join(" → ") : "No safe route was available."}
        </p>
      </div>
    </div>
  );
}
