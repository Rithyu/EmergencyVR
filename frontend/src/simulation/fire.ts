// TypeScript port of backend/app/core/fire.py. Drives the live fire visuals
// and client-side route guidance. Not CFD-accurate; educational only.
import { BuildingGraph } from "@/navigation/graph";

export const IGNITION_THRESHOLD = 0.55;
export const MAX_AUTO_SOURCES = 6;

export interface FireSourceInit {
  nodeId: string;
  intensity?: number;
  growthRate?: number;
  fuel?: number;
  consumptionRate?: number;
  influenceRadius?: number;
  ventilation?: number;
}

export class FireSource {
  id: string;
  nodeId: string;
  intensity: number;
  growthRate: number;
  fuel: number;
  consumptionRate: number;
  influenceRadius: number;
  ventilation: number;
  active = true;

  constructor(id: string, init: FireSourceInit) {
    this.id = id;
    this.nodeId = init.nodeId;
    this.intensity = init.intensity ?? 0.15;
    this.growthRate = init.growthRate ?? 0.08;
    this.fuel = init.fuel ?? 0.6;
    this.consumptionRate = init.consumptionRate ?? 0.05;
    this.influenceRadius = init.influenceRadius ?? 14.0;
    this.ventilation = init.ventilation ?? 1.0;
  }

  step(dt: number) {
    if (!this.active) return;
    if (this.fuel <= 0) {
      this.intensity = Math.max(0, this.intensity - 0.25 * dt);
      if (this.intensity <= 0.001) this.active = false;
      return;
    }
    this.intensity = Math.min(1, this.intensity + this.growthRate * this.ventilation * dt);
    this.fuel = Math.max(0, this.fuel - this.consumptionRate * this.intensity * dt);
  }
}

function dijkstraWithin(graph: BuildingGraph, origin: string, maxDistance: number): Map<string, number> {
  const dist = new Map<string, number>([[origin, 0]]);
  const frontier: { d: number; node: string }[] = [{ d: 0, node: origin }];
  while (frontier.length) {
    frontier.sort((a, b) => a.d - b.d);
    const { d, node } = frontier.shift()!;
    if (d > (dist.get(node) ?? Infinity)) continue;
    for (const edge of graph.neighbors(node)) {
      const nxt = graph.other(edge, node);
      const nd = d + edge.baseDistance;
      if (nd > maxDistance) continue;
      if (nd < (dist.get(nxt) ?? Infinity)) {
        dist.set(nxt, nd);
        frontier.push({ d: nd, node: nxt });
      }
    }
  }
  return dist;
}

export class FireEngine {
  graph: BuildingGraph;
  sources = new Map<string, FireSource>();
  nodeIntensity = new Map<string, number>();
  private nextId = 0;

  constructor(graph: BuildingGraph) {
    this.graph = graph;
  }

  addSource(init: FireSourceInit): FireSource {
    this.nextId += 1;
    const source = new FireSource(`fire-${this.nextId}`, init);
    this.sources.set(source.id, source);
    return source;
  }

  activeSources(): FireSource[] {
    return [...this.sources.values()].filter((s) => s.active);
  }

  step(dt: number, allowSpread = true) {
    for (const s of this.sources.values()) s.step(dt);

    const nodeIntensity = new Map<string, number>();
    for (const source of this.activeSources()) {
      const distances = dijkstraWithin(this.graph, source.nodeId, source.influenceRadius);
      for (const [nodeId, d] of distances) {
        const falloff = Math.max(0, 1 - d / source.influenceRadius);
        const contribution = source.intensity * falloff;
        nodeIntensity.set(nodeId, Math.max(nodeIntensity.get(nodeId) ?? 0, contribution));
      }
    }
    this.nodeIntensity = nodeIntensity;

    if (allowSpread && this.activeSources().length < MAX_AUTO_SOURCES) {
      const ignitedAt = new Set(this.activeSources().map((s) => s.nodeId));
      for (const [nodeId, intensity] of nodeIntensity) {
        if (ignitedAt.has(nodeId)) continue;
        const node = this.graph.nodes.get(nodeId)!;
        if (node.fuel > 0 && intensity >= IGNITION_THRESHOLD) {
          this.addSource({ nodeId, intensity: 0.2, fuel: node.fuel });
        }
      }
    }
  }

  riskAt(nodeId: string): number {
    return this.nodeIntensity.get(nodeId) ?? 0;
  }
}
