import { describe, expect, it } from "vitest";
import { getBuildingGraph } from "@/navigation/graph";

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
});
