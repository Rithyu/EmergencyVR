import type {
  AdaptiveDecision,
  AssessmentOut,
  BenchmarkDetail,
  BuildingDetail,
  BuildingSummary,
  BuildingValidateResult,
  CustomScenarioCreate,
  EventPayload,
  MovementSamplePayload,
  Preferences,
  ReplayData,
  ScenarioFull,
  ScenarioSummary,
  SessionOut,
  Trainee,
  TrainingHistoryItem,
} from "@/types/api";

const BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8010/api";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...init,
    });
  } catch (err) {
    throw new ApiError(0, "Could not reach the training backend. Is it running on http://localhost:8000?");
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? detail;
    } catch {
      /* ignore */
    }
    throw new ApiError(res.status, detail);
  }
  if (res.status === 204) return undefined as unknown as T;
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string }>("/health"),

  listScenarios: () => request<ScenarioSummary[]>("/scenarios"),
  getScenario: (id: string) => request<ScenarioSummary>(`/scenarios/${id}`),
  getScenarioFull: (id: string) => request<ScenarioFull>(`/scenarios/${id}/full`),

  createTrainee: (name: string) => request<Trainee>("/trainees", { method: "POST", body: JSON.stringify({ name }) }),
  listTrainees: () => request<Trainee[]>("/trainees"),
  getHistory: (traineeId: number) => request<TrainingHistoryItem[]>(`/trainees/${traineeId}/history`),
  getAdaptive: (traineeId: number, scenarioId: string) =>
    request<AdaptiveDecision>(`/trainees/${traineeId}/adaptive/${scenarioId}`),
  getPreferences: (traineeId: number) => request<Preferences>(`/trainees/${traineeId}/preferences`),
  putPreferences: (traineeId: number, data: Partial<Preferences>) =>
    request<Preferences>(`/trainees/${traineeId}/preferences`, { method: "PUT", body: JSON.stringify(data) }),

  createSession: (traineeId: number, scenarioId: string, startNode: string) =>
    request<SessionOut>("/sessions", {
      method: "POST",
      body: JSON.stringify({ trainee_id: traineeId, scenario_id: scenarioId, start_node: startNode }),
    }),
  postEvents: (sessionId: number, events: EventPayload[]) =>
    request<{ accepted: number; duplicates: number }>(`/sessions/${sessionId}/events`, {
      method: "POST",
      body: JSON.stringify({ events }),
    }),
  postMovement: (sessionId: number, samples: MovementSamplePayload[]) =>
    request<{ accepted: number }>(`/sessions/${sessionId}/movement`, {
      method: "POST",
      body: JSON.stringify({ samples }),
    }),
  completeSession: (sessionId: number, outcome: "evacuated" | "failed" | "incomplete") =>
    request<AssessmentOut>(`/sessions/${sessionId}/complete`, { method: "POST", body: JSON.stringify({ outcome }) }),
  getAssessment: (sessionId: number) => request<AssessmentOut>(`/sessions/${sessionId}/assessment`),
  getReplay: (sessionId: number) => request<ReplayData>(`/sessions/${sessionId}/replay`),

  runBenchmark: () => request<BenchmarkDetail>("/benchmarks/run", { method: "POST" }),
  getLatestBenchmark: () => request<BenchmarkDetail>("/benchmarks/latest"),

  listBuildings: () => request<BuildingSummary[]>("/buildings"),
  getBuilding: (id: string) => request<BuildingDetail>(`/buildings/${id}`),
  validateBuilding: (graph: Record<string, any>) =>
    request<BuildingValidateResult>("/buildings/validate", { method: "POST", body: JSON.stringify({ graph }) }),
  createBuilding: (name: string, description: string, graph: Record<string, any>) =>
    request<BuildingDetail>("/buildings", { method: "POST", body: JSON.stringify({ name, description, graph }) }),
  deleteBuilding: (id: string) => request<void>(`/buildings/${id}`, { method: "DELETE" }),
  listBuildingScenarios: (buildingId: string) => request<ScenarioFull[]>(`/buildings/${buildingId}/scenarios`),
  createBuildingScenario: (buildingId: string, payload: CustomScenarioCreate) =>
    request<ScenarioFull>(`/buildings/${buildingId}/scenarios`, { method: "POST", body: JSON.stringify(payload) }),
};
