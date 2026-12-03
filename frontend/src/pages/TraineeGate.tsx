import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { api, ApiError } from "@/services/api";
import { useTraineeStore } from "@/stores/traineeStore";

export default function TraineeGate() {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const setTrainee = useTraineeStore((s) => s.setTrainee);
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const trainee = await api.createTrainee(name.trim());
      setTrainee(trainee.id, trainee.name);
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reach the training backend.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex h-full items-center justify-center">
      <form onSubmit={handleSubmit} className="w-96 rounded-xl border border-border bg-panel p-8">
        <h1 className="mb-1 text-xl font-semibold">EmergencyVR Training</h1>
        <p className="mb-6 text-sm text-gray-400">Enter your name to begin a training session.</p>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Trainee name"
          className="mb-4 w-full rounded-md border border-border bg-panel2 px-3 py-2 outline-none focus:border-accent"
        />
        {error && <p className="mb-3 text-sm text-danger">{error}</p>}
        <button
          type="submit"
          disabled={submitting || !name.trim()}
          className="w-full rounded-md bg-accent px-4 py-2 font-medium disabled:opacity-50"
        >
          {submitting ? "Starting..." : "Continue"}
        </button>
      </form>
    </div>
  );
}
