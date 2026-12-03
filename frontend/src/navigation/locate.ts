// Maps a continuous player position in the 3D scene to the nearest navigation
// graph node, by room/corridor containment first, falling back to nearest
// node by distance (e.g. in doorways or outdoors). This is how the client
// derives "which node is the player in" for route guidance and for the
// movement log sent to the backend.
import { BuildingGraph } from "./graph";

const FLOOR_TOLERANCE = 2.0;

export function nodeAtPosition(graph: BuildingGraph, pos: [number, number, number]): string {
  const [x, y, z] = pos;
  const floor = Math.round(y / graph.floorHeight);

  for (const room of graph.rooms) {
    if (room.floor !== floor) continue;
    const [x0, z0, x1, z1] = room.rect;
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return room.id;
  }
  for (const corridor of graph.corridors) {
    if (corridor.floor !== floor) continue;
    const [x0, z0, x1, z1] = corridor.rect;
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) {
      return nearestNodeOfType(graph, pos, floor, ["corridor", "stair"]);
    }
  }
  return nearestNode(graph, pos, floor);
}

function nearestNode(graph: BuildingGraph, pos: [number, number, number], floor: number): string {
  let best: string | null = null;
  let bestDist = Infinity;
  for (const [id, node] of graph.nodes) {
    if (Math.abs(node.floor - floor) > 0) continue;
    const d = Math.hypot(node.pos[0] - pos[0], node.pos[2] - pos[2]);
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  if (best) return best;
  // Outdoor fallback (e.g. near assembly point, off the modeled floors).
  let globalBest: string | null = null;
  let globalBestDist = Infinity;
  for (const [id, node] of graph.nodes) {
    const d = Math.hypot(node.pos[0] - pos[0], node.pos[1] - pos[1], node.pos[2] - pos[2]);
    if (d < globalBestDist) {
      globalBestDist = d;
      globalBest = id;
    }
  }
  return globalBest ?? "reception";
}

function nearestNodeOfType(graph: BuildingGraph, pos: [number, number, number], floor: number, types: string[]): string {
  let best: string | null = null;
  let bestDist = Infinity;
  for (const [id, node] of graph.nodes) {
    if (node.floor !== floor || !types.includes(node.type)) continue;
    const d = Math.hypot(node.pos[0] - pos[0], node.pos[2] - pos[2]);
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  return best ?? nearestNode(graph, pos, floor);
}

export { FLOOR_TOLERANCE };
