// TypeScript port of backend/app/core/pathfinding.py - same cost model,
// same UNSAFE_FIRE_RISK threshold, same no-safe-route semantics. Used here to
// drive live in-session route guidance and the minimap; the trainee's score
// is always computed by the backend's own copy against the raw event log.
import { BuildingGraph } from "./graph";

export const UNSAFE_FIRE_RISK = 0.75;

export interface HazardWeights {
  distance: number;
  fire: number;
  smoke: number;
  congestion: number;
}

export const DEFAULT_WEIGHTS: HazardWeights = { distance: 1.0, fire: 40.0, smoke: 25.0, congestion: 10.0 };

export interface RouteResult {
  reachable: boolean;
  path: string[];
  goal: string | null;
  totalDistance: number;
  totalCost: number;
  hazardExposure: number;
  unsafeNodesAvoided: string[];
  reason: string | null;
}

function reachableUnsafeNodes(fireRisk: Map<string, number>, blockedNodes: Set<string>): Set<string> {
  const unsafe = new Set<string>(blockedNodes);
  for (const [node, risk] of fireRisk) if (risk >= UNSAFE_FIRE_RISK) unsafe.add(node);
  return unsafe;
}

interface AStarItem {
  priority: number;
  node: string;
}

function aStarSingleGoal(
  graph: BuildingGraph,
  start: string,
  goal: string,
  weights: HazardWeights,
  fireRisk: Map<string, number>,
  smokeRisk: Map<string, number>,
  congestion: Map<string, number>,
  excluded: Set<string>,
  blockedEdges: Set<string>,
  hazardAware: boolean,
): { path: string[]; cost: number; hazard: number } | null {
  if (excluded.has(start) || excluded.has(goal)) return null;

  const goalPos = graph.nodes.get(goal)!.pos;
  const h = (node: string) => {
    const p = graph.nodes.get(node)!.pos;
    return Math.hypot(p[0] - goalPos[0], p[1] - goalPos[1], p[2] - goalPos[2]) * weights.distance;
  };

  const open: AStarItem[] = [{ priority: h(start), node: start }];
  const gScore = new Map<string, number>([[start, 0]]);
  const hazardAccum = new Map<string, number>([[start, 0]]);
  const cameFrom = new Map<string, string>();
  const visited = new Set<string>();

  while (open.length > 0) {
    open.sort((a, b) => a.priority - b.priority);
    const current = open.shift()!.node;
    if (visited.has(current)) continue;
    visited.add(current);

    if (current === goal) {
      const path: string[] = [current];
      let cur = current;
      while (cameFrom.has(cur)) {
        cur = cameFrom.get(cur)!;
        path.push(cur);
      }
      path.reverse();
      return { path, cost: gScore.get(goal)!, hazard: hazardAccum.get(goal)! };
    }

    for (const edge of graph.neighbors(current)) {
      if (blockedEdges.has(edge.id)) continue;
      const nxt = graph.other(edge, current);
      if (excluded.has(nxt)) continue;

      let stepCost = edge.baseDistance * weights.distance;
      if (hazardAware) {
        stepCost += (fireRisk.get(nxt) ?? 0) * weights.fire;
        stepCost += (smokeRisk.get(nxt) ?? 0) * weights.smoke;
        stepCost += (congestion.get(nxt) ?? 0) * weights.congestion;
      }

      const tentative = gScore.get(current)! + stepCost;
      if (tentative < (gScore.get(nxt) ?? Infinity)) {
        gScore.set(nxt, tentative);
        hazardAccum.set(nxt, hazardAccum.get(current)! + (fireRisk.get(nxt) ?? 0) + (smokeRisk.get(nxt) ?? 0));
        cameFrom.set(nxt, current);
        open.push({ priority: tentative + h(nxt), node: nxt });
      }
    }
  }
  return null;
}

export function findRoute(
  graph: BuildingGraph,
  start: string,
  goalIds: string[],
  opts: {
    fireRisk?: Map<string, number>;
    smokeRisk?: Map<string, number>;
    congestion?: Map<string, number>;
    blockedEdges?: Set<string>;
    blockedNodes?: Set<string>;
    weights?: HazardWeights;
    hazardAware?: boolean;
  } = {},
): RouteResult {
  const fireRisk = opts.fireRisk ?? new Map();
  const smokeRisk = opts.smokeRisk ?? new Map();
  const congestion = opts.congestion ?? new Map();
  const blockedEdges = opts.blockedEdges ?? new Set<string>();
  const blockedNodes = opts.blockedNodes ?? new Set<string>();
  const weights = opts.weights ?? DEFAULT_WEIGHTS;
  const hazardAware = opts.hazardAware ?? true;

  const excluded = hazardAware ? reachableUnsafeNodes(fireRisk, blockedNodes) : new Set(blockedNodes);
  if (excluded.has(start)) {
    return {
      reachable: false, path: [], goal: null, totalDistance: 0, totalCost: 0, hazardExposure: 0,
      unsafeNodesAvoided: [...excluded], reason: "Starting location is itself unsafe.",
    };
  }

  let best: { path: string[]; cost: number; hazard: number; goal: string } | null = null;
  for (const goal of goalIds) {
    const result = aStarSingleGoal(graph, start, goal, weights, fireRisk, smokeRisk, congestion, excluded, blockedEdges, hazardAware);
    if (!result) continue;
    if (!best || result.cost < best.cost) best = { ...result, goal };
  }

  if (!best) {
    return {
      reachable: false, path: [], goal: null, totalDistance: 0, totalCost: 0, hazardExposure: 0,
      unsafeNodesAvoided: [...excluded],
      reason: hazardAware
        ? "No safe route exists: all exits are blocked, unreachable, or pass only through nodes exceeding the unsafe fire-risk threshold."
        : "No route exists: all exits are blocked or unreachable.",
    };
  }

  let totalDistance = 0;
  for (let i = 0; i < best.path.length - 1; i++) totalDistance += graph.distance(best.path[i], best.path[i + 1]);

  return {
    reachable: true, path: best.path, goal: best.goal, totalDistance, totalCost: best.cost,
    hazardExposure: best.hazard, unsafeNodesAvoided: [...excluded], reason: null,
  };
}
