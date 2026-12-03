// TypeScript port of backend/app/core/smoke.py.
import { BuildingGraph } from "@/navigation/graph";
import { FireEngine } from "./fire";

const OUTDOOR_TYPES = new Set(["exit", "assembly"]);

export class SmokeEngine {
  graph: BuildingGraph;
  density = new Map<string, number>();
  generationRate: number;
  diffusionRate: number;
  dissipationRate: number;

  constructor(graph: BuildingGraph, generationRate = 0.35, diffusionRate = 0.5, dissipationRate = 0.08) {
    this.graph = graph;
    this.generationRate = generationRate;
    this.diffusionRate = diffusionRate;
    this.dissipationRate = dissipationRate;
    for (const id of graph.nodes.keys()) this.density.set(id, 0);
  }

  step(dt: number, fire: FireEngine) {
    const generation = new Map<string, number>();
    for (const id of this.graph.nodes.keys()) generation.set(id, 0);
    for (const source of fire.activeSources()) {
      generation.set(source.nodeId, Math.max(generation.get(source.nodeId) ?? 0, this.generationRate * source.intensity));
    }

    const next = new Map(this.density);
    for (const [nodeId, node] of this.graph.nodes) {
      if (OUTDOOR_TYPES.has(node.type)) {
        next.set(nodeId, 0);
        continue;
      }
      let v = next.get(nodeId)! + (generation.get(nodeId) ?? 0) * dt;
      v -= this.dissipationRate * v * dt;
      next.set(nodeId, v);
    }

    for (const edge of this.graph.edges) {
      const aType = this.graph.nodes.get(edge.a)!.type;
      const bType = this.graph.nodes.get(edge.b)!.type;
      if (OUTDOOR_TYPES.has(aType) || OUTDOOR_TYPES.has(bType)) continue;
      const diff = this.density.get(edge.a)! - this.density.get(edge.b)!;
      const flow = this.diffusionRate * diff * dt;
      next.set(edge.a, next.get(edge.a)! - flow);
      next.set(edge.b, next.get(edge.b)! + flow);
    }

    for (const [id, v] of next) next.set(id, Math.max(0, Math.min(1, v)));
    this.density = next;
  }

  visibilityAt(nodeId: string): number {
    return Math.max(0, 1 - (this.density.get(nodeId) ?? 0));
  }

  riskAt(nodeId: string): number {
    return this.density.get(nodeId) ?? 0;
  }
}
