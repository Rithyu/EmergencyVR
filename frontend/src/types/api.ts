export interface ScenarioSummary {
  id: string;
  name: string;
  description: string;
  difficulty: "beginner" | "intermediate" | "advanced" | "adaptive";
  guided: boolean;
  objectives: string[];
  estimated_minutes: number;
  requires_equipment_interaction: boolean;
  npc_count: number;
  fire_source_count: number;
  building_id: string;
}

export interface FireSourceSpec {
  node_id: string;
  intensity: number;
  growth_rate: number;
  fuel: number;
  influence_radius: number;
}

export interface ScheduledEventSpec {
  time_s: number;
  kind: "block_edge" | "unblock_edge" | "trigger_alarm";
  params: Record<string, any>;
}

export interface ScenarioFull extends ScenarioSummary {
  seed: number;
  npc_spawn_node: string;
  smoke_generation_rate: number;
  fire_sources: FireSourceSpec[];
  scheduled_events: ScheduledEventSpec[];
}

export interface Trainee {
  id: number;
  name: string;
}

export interface RouteOut {
  reachable: boolean;
  path: string[];
  goal: string | null;
  total_distance: number;
  hazard_exposure: number;
  reason: string | null;
}

export interface SessionOut {
  id: number;
  scenario_id: string;
  seed: number;
  guided: boolean;
  start_node: string;
  outcome: string;
  initial_route: RouteOut;
}

export interface EventPayload {
  client_event_id: string;
  timestamp_s: number;
  kind: string;
  payload: Record<string, any>;
}

export interface MovementSamplePayload {
  t: number;
  node_id: string;
}

export interface CategoryResult {
  score: number;
  weight: number;
  detail: string;
}

export interface AssessmentOut {
  session_id: number;
  overall_score: number;
  categories: Record<string, CategoryResult>;
  recommendations: string[];
  recommended_path: string[];
}

export interface TrainingHistoryItem {
  session_id: number;
  scenario_id: string;
  started_at: string;
  outcome: string;
  overall_score: number | null;
}

export interface AdaptiveDecision {
  level: string;
  fire_source_count: number;
  smoke_rate_multiplier: number;
  npc_count: number;
  blocked_exit_count: number;
  explanation: string;
  inputs_considered: Record<string, any>;
}

export interface Preferences {
  graphics_quality: "low" | "medium" | "high";
  audio_volume: number;
  mouse_sensitivity: number;
  guidance_enabled: boolean;
  vr_comfort_mode: boolean;
  accessibility: Record<string, any>;
}

export interface BenchmarkRow {
  scenario_id: string;
  seed: number;
  start_node: string;
  sample_time_s: number;
  baseline_reachable: boolean;
  baseline_distance: number;
  baseline_hazard_exposure: number;
  baseline_unsafe_nodes: number;
  baseline_exec_ms: number;
  hazard_reachable: boolean;
  hazard_distance: number;
  hazard_hazard_exposure: number;
  hazard_exec_ms: number;
  hazard_reason: string | null;
}

export interface BenchmarkDetail {
  id: number;
  created_at: string;
  summary: Record<string, number>;
  row_count: number;
  rows: BenchmarkRow[];
}

export interface RoomSummary {
  id: string;
  name: string;
  floor: number;
  flammable: string;
}

export interface BuildingSummary {
  id: string;
  name: string;
  description: string;
  is_builtin: boolean;
  room_count: number;
  floor_count: number;
  created_at: string;
}

export interface BuildingDetail extends BuildingSummary {
  graph: Record<string, any>;
  rooms: RoomSummary[];
}

export interface BuildingValidateResult {
  valid: boolean;
  errors: string[];
  room_count: number;
  floor_count: number;
  exit_count: number;
  assembly_count: number;
}

export interface FireSourceCreate {
  node_id: string;
  intensity?: number;
  growth_rate?: number;
  fuel?: number;
  influence_radius?: number;
}

export interface CustomScenarioCreate {
  name: string;
  description?: string;
  difficulty?: "beginner" | "intermediate" | "advanced";
  guided?: boolean;
  objectives?: string[];
  estimated_minutes?: number;
  fire_sources: FireSourceCreate[];
  npc_count?: number;
  npc_spawn_node: string;
  smoke_generation_rate?: number;
  requires_equipment_interaction?: boolean;
}

export interface ReplayData {
  session_id: number;
  movement: MovementSamplePayload[];
  events: EventPayload[];
  hazard_timeline: {
    t: number;
    fire_intensity: Record<string, number>;
    smoke_density: Record<string, number>;
    congestion: Record<string, number>;
    blocked_edges: string[];
  }[];
  recommended_path: string[];
}
