// TypeScript port of backend/app/core/npc.py.
import { BuildingGraph } from "@/navigation/graph";
import { findRoute } from "@/navigation/pathfinding";

const NODE_CAPACITY = 3.0;

export interface NPC {
  id: string;
  nodeId: string;
  path: string[];
  progress: number;
  speed: number;
  evacuated: boolean;
  floor: number;
}

export class NPCEngine {
  graph: BuildingGraph;
  exitIds: string[];
  npcs = new Map<string, NPC>();
  congestion = new Map<string, number>();

  constructor(graph: BuildingGraph, exitIds: string[]) {
    this.graph = graph;
    this.exitIds = exitIds;
  }

  spawn(nodeId: string, count: number) {
    for (let i = 0; i < count; i++) {
      const id = `npc-${this.npcs.size + 1}`;
      const npc: NPC = { id, nodeId, path: [], progress: 0, speed: 1.1 + Math.random() * 0.4, evacuated: false, floor: this.graph.nodes.get(nodeId)!.floor };
      this.replan(npc, new Set());
      this.npcs.set(id, npc);
    }
  }

  private replan(npc: NPC, blockedEdges: Set<string>) {
    const result = findRoute(this.graph, npc.nodeId, this.exitIds, { blockedEdges, hazardAware: false });
    npc.path = result.reachable ? result.path : [];
    npc.progress = 0;
  }

  step(dt: number, blockedEdges: Set<string>) {
    for (const npc of this.npcs.values()) {
      if (npc.evacuated) continue;
      if (npc.path.length < 2) {
        this.replan(npc, blockedEdges);
        if (npc.path.length < 2) continue;
      }
      const [a, b] = npc.path;
      const edge = this.graph.neighbors(a).find((e) => this.graph.other(e, a) === b);
      if (!edge || blockedEdges.has(edge.id)) {
        this.replan(npc, blockedEdges);
        continue;
      }
      npc.progress += npc.speed * dt;
      if (npc.progress >= edge.baseDistance) {
        npc.nodeId = b;
        npc.floor = this.graph.nodes.get(b)!.floor;
        npc.path.shift();
        npc.progress = 0;
        if (this.exitIds.includes(npc.nodeId)) npc.evacuated = true;
      }
    }

    const counts = new Map<string, number>();
    for (const npc of this.npcs.values()) {
      if (!npc.evacuated) counts.set(npc.nodeId, (counts.get(npc.nodeId) ?? 0) + 1);
    }
    const congestion = new Map<string, number>();
    for (const [nodeId, count] of counts) congestion.set(nodeId, Math.min(1, count / NODE_CAPACITY));
    this.congestion = congestion;
  }

  evacuatedCount(): number {
    return [...this.npcs.values()].filter((n) => n.evacuated).length;
  }

  /** Interpolated world position for rendering, between nodeId and the next path node. */
  worldPosition(npc: NPC): [number, number, number] {
    const from = this.graph.nodes.get(npc.nodeId)!.pos;
    if (npc.path.length < 2) return from;
    const edge = this.graph.neighbors(npc.nodeId).find((e) => this.graph.other(e, npc.nodeId) === npc.path[1]);
    if (!edge) return from;
    const to = this.graph.nodes.get(npc.path[1])!.pos;
    const t = Math.min(1, npc.progress / edge.baseDistance);
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
  }
}
