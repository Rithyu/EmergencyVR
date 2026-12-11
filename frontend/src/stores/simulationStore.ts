// The live, client-side simulation state for one training session. Runs the
// TypeScript fire/smoke/NPC/pathfinding port at a fixed timestep (decoupled
// from render framerate) so gameplay feels responsive. Every interaction and
// movement sample is queued and flushed to the backend, which is what
// actually computes the score - see ARCHITECTURE.md.
import { create } from "zustand";

import { assemblyNodeIds, exitNodeIds, getBuildingGraph, setActiveBuildingGraph } from "@/navigation/graph";
import { nodeAtPosition } from "@/navigation/locate";
import { findRoute, RouteResult } from "@/navigation/pathfinding";
import { api } from "@/services/api";
import { FireEngine } from "@/simulation/fire";
import { NPCEngine } from "@/simulation/npc";
import { SmokeEngine } from "@/simulation/smoke";
import type { AssessmentOut, EventPayload, MovementSamplePayload, ScenarioFull } from "@/types/api";

export const FIXED_DT = 1 / 30;

export interface DecisionPoint {
  t: number;
  kind: string;
  detail: string;
}

interface SimulationState {
  scenario: ScenarioFull | null;
  sessionId: number | null;
  startNode: string;
  graph: ReturnType<typeof getBuildingGraph> | null;
  fire: FireEngine | null;
  smoke: SmokeEngine | null;
  npcs: NPCEngine | null;
  blockedEdges: Set<string>;
  elapsed: number;
  running: boolean;
  paused: boolean;
  outcome: "in_progress" | "evacuated" | "failed" | "incomplete";
  playerNodeId: string;
  alarmActivated: boolean;
  recommendedRoute: RouteResult | null;
  decisionLog: DecisionPoint[];
  pendingEvents: EventPayload[];
  pendingMovement: MovementSamplePayload[];
  lastFlush: number;
  lastMovementSampleAt: number;
  eventCounter: number;

  initSession: (scenario: ScenarioFull, sessionId: number, startNode: string) => Promise<void>;
  tick: (dt: number) => void;
  recordMovementIfMoved: (pos: [number, number, number], simTime: number) => void;
  recordInteraction: (kind: string, payload?: Record<string, any>) => void;
  flush: () => Promise<void>;
  completeSession: (outcome: "evacuated" | "failed" | "incomplete") => Promise<AssessmentOut>;
  setPaused: (p: boolean) => void;
  reset: () => void;
}

function nextEventId(counter: number): string {
  return `ev-${Date.now()}-${counter}`;
}

export const useSimulationStore = create<SimulationState>((set, get) => ({
  scenario: null,
  sessionId: null,
  startNode: "classroom_g1",
  graph: null,
  fire: null,
  smoke: null,
  npcs: null,
  blockedEdges: new Set(),
  elapsed: 0,
  running: false,
  paused: false,
  outcome: "in_progress",
  playerNodeId: "classroom_g1",
  alarmActivated: false,
  recommendedRoute: null,
  decisionLog: [],
  pendingEvents: [],
  pendingMovement: [],
  lastFlush: 0,
  lastMovementSampleAt: -999,
  eventCounter: 0,

  initSession: async (scenario, sessionId, startNode) => {
    if (scenario.building_id && scenario.building_id !== "default") {
      const building = await api.getBuilding(scenario.building_id);
      setActiveBuildingGraph(building.graph);
    } else {
      setActiveBuildingGraph();
    }
    const graph = getBuildingGraph();
    const fire = new FireEngine(graph);
    for (const spec of scenario.fire_sources) {
      fire.addSource({
        nodeId: spec.node_id,
        intensity: spec.intensity,
        growthRate: spec.growth_rate,
        fuel: spec.fuel,
        influenceRadius: spec.influence_radius,
      });
    }
    const smoke = new SmokeEngine(graph, scenario.smoke_generation_rate);
    const npcs = new NPCEngine(graph, exitNodeIds(graph));
    if (scenario.npc_count > 0) npcs.spawn(scenario.npc_spawn_node, scenario.npc_count);

    set({
      scenario,
      sessionId,
      startNode,
      graph,
      fire,
      smoke,
      npcs,
      blockedEdges: new Set(),
      elapsed: 0,
      running: true,
      paused: false,
      outcome: "in_progress",
      playerNodeId: startNode,
      alarmActivated: false,
      recommendedRoute: null,
      decisionLog: [],
      pendingEvents: [],
      pendingMovement: [{ t: 0, node_id: startNode }],
      lastFlush: 0,
      lastMovementSampleAt: 0,
      eventCounter: 0,
    });
  },

  tick: (dt) => {
    const s = get();
    if (!s.running || s.paused || !s.graph || !s.fire || !s.smoke || !s.npcs || !s.scenario) return;

    const elapsed = s.elapsed + dt;
    const blockedEdges = new Set(s.blockedEdges);
    for (const ev of s.scenario.scheduled_events) {
      if (ev.time_s <= elapsed) {
        if (ev.kind === "block_edge") blockedEdges.add(ev.params.edge_id);
        if (ev.kind === "unblock_edge") blockedEdges.delete(ev.params.edge_id);
      }
    }
    const blockChanged = blockedEdges.size !== s.blockedEdges.size;

    s.fire.step(dt);
    s.smoke.step(dt, s.fire);
    s.npcs.step(dt, blockedEdges);

    const route = findRoute(s.graph, s.playerNodeId, assemblyNodeIds(s.graph), {
      fireRisk: s.fire.nodeIntensity,
      smokeRisk: s.smoke.density,
      congestion: s.npcs.congestion,
      blockedEdges,
    });

    const decisionLog = s.decisionLog;
    if (blockChanged) {
      decisionLog.push({ t: elapsed, kind: "route_recalculated", detail: "An exit or corridor became blocked; route recalculated." });
    }

    set({ elapsed, blockedEdges, recommendedRoute: route, decisionLog });
  },

  recordMovementIfMoved: (pos, simTime) => {
    const s = get();
    if (!s.graph || !s.running) return;
    const nodeId = nodeAtPosition(s.graph, pos);
    if (nodeId !== s.playerNodeId || simTime - s.lastMovementSampleAt > 1.0) {
      const pendingMovement = [...s.pendingMovement];
      if (nodeId !== s.playerNodeId || pendingMovement.length === 0) {
        pendingMovement.push({ t: simTime, node_id: nodeId });
      }
      set({ playerNodeId: nodeId, pendingMovement, lastMovementSampleAt: simTime });
    }
  },

  recordInteraction: (kind, payload = {}) => {
    const s = get();
    const eventCounter = s.eventCounter + 1;
    const event: EventPayload = {
      client_event_id: nextEventId(eventCounter),
      timestamp_s: s.elapsed,
      kind,
      payload,
    };
    const updates: Partial<SimulationState> = {
      pendingEvents: [...s.pendingEvents, event],
      eventCounter,
    };
    if (kind === "alarm_activated") updates.alarmActivated = true;
    set(updates);
  },

  flush: async () => {
    const s = get();
    if (s.sessionId == null) return;
    const events = s.pendingEvents;
    const movement = s.pendingMovement;
    if (events.length === 0 && movement.length === 0) return;
    set({ pendingEvents: [], pendingMovement: [] });
    try {
      if (events.length) await api.postEvents(s.sessionId, events);
      if (movement.length) await api.postMovement(s.sessionId, movement);
    } catch {
      // Network hiccup: put the data back so the next flush retries it.
      set((prev) => ({
        pendingEvents: [...events, ...prev.pendingEvents],
        pendingMovement: [...movement, ...prev.pendingMovement],
      }));
    }
  },

  completeSession: async (outcome) => {
    const s = get();
    await get().flush();
    set({ running: false, outcome });
    if (s.sessionId == null) throw new Error("No active session");
    return api.completeSession(s.sessionId, outcome);
  },

  setPaused: (paused) => set({ paused }),

  reset: () =>
    set({
      scenario: null,
      sessionId: null,
      graph: null,
      fire: null,
      smoke: null,
      npcs: null,
      blockedEdges: new Set(),
      elapsed: 0,
      running: false,
      paused: false,
      outcome: "in_progress",
      recommendedRoute: null,
      decisionLog: [],
      pendingEvents: [],
      pendingMovement: [],
    }),
}));
