// TypeScript port of backend/app/core/graph.py, reading the same
// assets/building_graph.json (synced into src/data by scripts/sync-assets.mjs).
// This is the frontend's authoritative nav graph for rendering and for the
// real-time client-side simulation; see ARCHITECTURE.md for why this is a
// second implementation of the backend model rather than a shared one, and
// why scoring is still computed authoritatively on the server.
import rawGraph from "@/data/building_graph.json";

export type NodeType = "room" | "corridor" | "stair" | "exit" | "assembly";
export type EdgeType = "door" | "open" | "stair";

export interface GraphNode {
  id: string;
  type: NodeType;
  floor: number;
  pos: [number, number, number];
  fuel: number;
  flammable: string;
}

export interface GraphEdge {
  id: string;
  a: string;
  b: string;
  type: EdgeType;
  baseDistance: number;
  doorPos?: [number, number, number];
}

export interface RoomDef {
  id: string;
  name: string;
  floor: number;
  rect: [number, number, number, number];
  flammable: string;
  fuel: number;
}

export interface CorridorDef {
  id: string;
  floor: number;
  rect: [number, number, number, number];
}

export class BuildingGraph {
  nodes = new Map<string, GraphNode>();
  edges: GraphEdge[] = [];
  adjacency = new Map<string, GraphEdge[]>();
  rooms: RoomDef[] = [];
  corridors: CorridorDef[] = [];
  floorHeight: number;

  constructor(data: any = rawGraph) {
    this.floorHeight = data.floor_height;
    this.rooms = data.rooms;
    this.corridors = data.corridors;

    const fuelByRoom = new Map(data.rooms.map((r: any) => [r.id, { fuel: r.fuel, flammable: r.flammable }]));

    for (const n of data.nodes) {
      const extra = (fuelByRoom.get(n.id) as any) ?? { fuel: 0, flammable: "none" };
      this.nodes.set(n.id, { id: n.id, type: n.type, floor: n.floor, pos: n.pos, fuel: extra.fuel, flammable: extra.flammable });
    }

    for (const e of data.edges) {
      const a = this.nodes.get(e.a)!;
      const b = this.nodes.get(e.b)!;
      const baseDistance = dist3(a.pos, b.pos);
      const edge: GraphEdge = { id: e.id, a: e.a, b: e.b, type: e.type, baseDistance, doorPos: e.door_pos };
      this.edges.push(edge);
      this.pushAdj(e.a, edge);
      this.pushAdj(e.b, edge);
    }
  }

  private pushAdj(nodeId: string, edge: GraphEdge) {
    const list = this.adjacency.get(nodeId) ?? [];
    list.push(edge);
    this.adjacency.set(nodeId, list);
  }

  neighbors(nodeId: string): GraphEdge[] {
    return this.adjacency.get(nodeId) ?? [];
  }

  other(edge: GraphEdge, nodeId: string): string {
    return edge.a === nodeId ? edge.b : edge.a;
  }

  distance(a: string, b: string): number {
    return dist3(this.nodes.get(a)!.pos, this.nodes.get(b)!.pos);
  }
}

export function dist3(a: [number, number, number], b: [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function exitNodeIds(graph: BuildingGraph): string[] {
  return [...graph.nodes.values()].filter((n) => n.type === "exit").map((n) => n.id);
}

export function assemblyNodeIds(graph: BuildingGraph): string[] {
  return [...graph.nodes.values()].filter((n) => n.type === "assembly").map((n) => n.id);
}

let defaultGraph: BuildingGraph | null = null;
let active: BuildingGraph | null = null;

/** Swaps the graph every consumer (rendering, pathfinding, the live
 * simulation) reads via getBuildingGraph() - used to switch to a
 * user-uploaded custom building's graph. Pass no argument to restore the
 * built-in default building. */
export function setActiveBuildingGraph(raw?: any): BuildingGraph {
  if (raw === undefined) {
    if (!defaultGraph) defaultGraph = new BuildingGraph();
    active = defaultGraph;
  } else {
    active = new BuildingGraph(raw);
  }
  return active;
}

export function getBuildingGraph(): BuildingGraph {
  if (!active) {
    if (!defaultGraph) defaultGraph = new BuildingGraph();
    active = defaultGraph;
  }
  return active;
}
