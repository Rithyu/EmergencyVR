import { useEffect, useState } from "react";
import { Link } from "react-router-dom";


import { api } from "@/services/api";
import { ScenarioSummary } from "@/types/api";

const DIFFICULTY_COLOR: Record<string, string> = {
  beginner: "text-safe",
  intermediate: "text-warn",
  advanced: "text-danger",
  adaptive: "text-accent",
};

export default function ScenarioSelect() {
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.listScenarios().then(setScenarios).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="mx-auto max-w-5xl p-8">
      <h1 className="mb-1 text-2xl font-semibold">Training Scenarios</h1>
      <p className="mb-8 text-gray-400">
        Guided scenarios show route guidance and hazard hints. Assessment scenarios disable guidance so your
        independent decisions can be evaluated.
      </p>
      {error && <p className="text-danger">{error}</p>}

      <Link
        to="/my-buildings"
        className="mb-8 flex items-center justify-between rounded-lg border border-border bg-panel p-5 hover:border-accent"
      >
        <div>
          <h2 className="text-lg font-semibold">Train on your own building</h2>
          <p className="text-sm text-gray-400">Upload a blueprint of your own building and find the safest way out of it.</p>
        </div>
        <span className="rounded-md bg-accent px-4 py-2 text-sm font-medium">My Buildings</span>
      </Link>

      <div className="grid grid-cols-2 gap-5">
        {scenarios.map((s) => (
          <div key={s.id} className="flex flex-col rounded-lg border border-border bg-panel p-5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{s.name}</h2>
              <span className={`text-xs font-semibold uppercase ${DIFFICULTY_COLOR[s.difficulty]}`}>{s.difficulty}</span>
            </div>
            <p className="mb-3 flex-1 text-sm text-gray-400">{s.description}</p>
            <ul className="mb-4 space-y-1 text-sm">
              {s.objectives.map((o) => (
                <li key={o} className="flex gap-2 text-gray-300">
                  <span className="text-accent">&bull;</span>
                  {o}
                </li>
              ))}
            </ul>
            <div className="mb-4 flex gap-4 text-xs text-gray-500">
              <span>~{s.estimated_minutes} min</span>
              <span>{s.guided ? "Guided mode" : "Assessment mode"}</span>
              <span>
                {s.fire_source_count} fire source{s.fire_source_count !== 1 ? "s" : ""}
              </span>
              <span>{s.npc_count} occupants</span>
            </div>
            <Link
              to={`/simulation/${s.id}`}
              data-testid={`start-${s.id}`}
              className="rounded-md bg-accent px-4 py-2 text-center font-medium hover:bg-blue-600"
            >
              Start Scenario
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
