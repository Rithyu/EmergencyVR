import { describe, expect, it } from "vitest";
import { assemblyNodeIds, BuildingGraph, exitNodeIds, getBuildingGraph, setActiveBuildingGraph } from "@/navigation/graph";

describe("BuildingGraph", () => {
  it("loads all nodes and edges", () => {
    const graph = getBuildingGraph();
    expect(graph.nodes.size).toBe(25);
    expect(graph.edges.length).toBe(25);
  });

  it("is fully connected", () => {
    const graph = getBuildingGraph();
    const start = graph.nodes.keys().next().value as string;
    const seen = new Set([start]);
    const stack = [start];
    while (stack.length) {
      const node = stack.pop()!;
      for (const edge of graph.neighbors(node)) {
        const other = graph.other(edge, node);
        if (!seen.has(other)) {
          seen.add(other);
          stack.push(other);
        }
      }
    }
    expect(seen.size).toBe(graph.nodes.size);
  });

  it("derives exit/assembly ids from node type for the default building", () => {
    setActiveBuildingGraph();
    const graph = getBuildingGraph();
    expect(exitNodeIds(graph).sort()).toEqual(["exit_a", "exit_b"]);
    expect(assemblyNodeIds(graph)).toEqual(["assembly"]);
  });

  it("swaps the active graph for a custom building, then restores the default", () => {
    const customRaw = {
      floor_height: 4.0,
      rooms: [{ id: "r1", name: "Room", floor: 0, rect: [0, 0, 4, 4], flammable: "low", fuel: 0.2 }],
      corridors: [],
      nodes: [
        { id: "r1", type: "room", floor: 0, pos: [2, 0, 2] },
        { id: "out", type: "exit", floor: 0, pos: [2, 0, -2] },
        { id: "meet", type: "assembly", floor: 0, pos: [2, 0, -10] },
      ],
      edges: [
        { id: "e1", a: "r1", b: "out", type: "door" },
        { id: "e2", a: "out", b: "meet", type: "open" },
      ],
    };

    setActiveBuildingGraph(customRaw);
    const custom = getBuildingGraph();
    expect(custom.nodes.size).toBe(3);
    expect(exitNodeIds(custom)).toEqual(["out"]);
    expect(assemblyNodeIds(custom)).toEqual(["meet"]);

    setActiveBuildingGraph();
    const restored = getBuildingGraph();
    expect(restored.nodes.size).toBe(25);
  });

  it("BuildingGraph also accepts a raw object directly", () => {
    const graph = new BuildingGraph({
      floor_height: 4.0,
      rooms: [{ id: "r1", name: "Room", floor: 0, rect: [0, 0, 4, 4], flammable: "none", fuel: 0 }],
      corridors: [],
      nodes: [{ id: "r1", type: "room", floor: 0, pos: [0, 0, 0] }],
      edges: [],
    });
    expect(graph.nodes.size).toBe(1);
  });
});
