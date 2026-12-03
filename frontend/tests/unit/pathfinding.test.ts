import { describe, expect, it } from "vitest";
import { getBuildingGraph } from "@/navigation/graph";
import { findRoute } from "@/navigation/pathfinding";

describe("findRoute", () => {
  it("baseline shortest path reaches assembly", () => {
    const graph = getBuildingGraph();
    const result = findRoute(graph, "classroom_g1", ["assembly"], { hazardAware: false });
    expect(result.reachable).toBe(true);
    expect(result.path[0]).toBe("classroom_g1");
    expect(result.path[result.path.length - 1]).toBe("assembly");
  });

  it("avoids a node whose fire risk exceeds the unsafe threshold", () => {
    const graph = getBuildingGraph();
    const fireRisk = new Map([["corridor_g_3", 0.9]]);
    const result = findRoute(graph, "classroom_g1", ["assembly"], { fireRisk, hazardAware: true });
    expect(result.reachable).toBe(true);
    expect(result.path).not.toContain("corridor_g_3");
  });

  it("forces a detour when the main exit is blocked", () => {
    const graph = getBuildingGraph();
    const baseline = findRoute(graph, "reception", ["assembly"], { hazardAware: false });
    expect(baseline.path).toEqual(["reception", "exit_a", "assembly"]);
    const rerouted = findRoute(graph, "reception", ["assembly"], { blockedEdges: new Set(["e12"]), hazardAware: false });
    expect(rerouted.reachable).toBe(true);
    expect(rerouted.path).not.toContain("exit_a");
  });

  it("reports no safe route when both exits are blocked", () => {
    const graph = getBuildingGraph();
    const result = findRoute(graph, "reception", ["assembly"], { blockedEdges: new Set(["e12", "e13"]), hazardAware: false });
    expect(result.reachable).toBe(false);
    expect(result.reason).toBeTruthy();
  });

  it("prefers a longer safe route over a shorter unsafe one", () => {
    const graph = getBuildingGraph();
    const fireRisk = new Map([["exit_a", 0.95]]);
    const baseline = findRoute(graph, "reception", ["assembly"], { hazardAware: false });
    const hazardAware = findRoute(graph, "reception", ["assembly"], { fireRisk, hazardAware: true });
    expect(hazardAware.reachable).toBe(true);
    expect(hazardAware.path).not.toContain("exit_a");
    expect(hazardAware.totalDistance).toBeGreaterThan(baseline.totalDistance);
  });
});
