import { describe, expect, it } from "vitest";
import { BuildingGraph } from "@/navigation/graph";
import { FireEngine } from "@/simulation/fire";
import { SmokeEngine } from "@/simulation/smoke";

describe("FireEngine", () => {
  it("grows while fuel remains", () => {
    const graph = new BuildingGraph();
    const engine = new FireEngine(graph);
    const source = engine.addSource({ nodeId: "lab_g", intensity: 0.1, growthRate: 0.1, fuel: 0.9 });
    engine.step(1.0, false);
    expect(source.intensity).toBeGreaterThan(0.1);
    expect(source.fuel).toBeLessThan(0.9);
  });

  it("decays risk with distance", () => {
    const graph = new BuildingGraph();
    const engine = new FireEngine(graph);
    engine.addSource({ nodeId: "lab_g", intensity: 0.8, growthRate: 0, fuel: 1.0, influenceRadius: 20 });
    engine.step(1.0, false);
    expect(engine.riskAt("lab_g")).toBeGreaterThan(engine.riskAt("corridor_g_3"));
    expect(engine.riskAt("corridor_g_3")).toBeGreaterThan(engine.riskAt("classroom_f1"));
  });

  it("spreads to adjacent flammable rooms", () => {
    const graph = new BuildingGraph();
    const engine = new FireEngine(graph);
    engine.addSource({ nodeId: "electrical_g", intensity: 1.0, growthRate: 0, fuel: 1.0, influenceRadius: 20 });
    for (let i = 0; i < 5; i++) engine.step(1.0, true);
    expect(engine.activeSources().length).toBeGreaterThan(1);
  });
});

describe("SmokeEngine", () => {
  it("accumulates near fire and reduces visibility", () => {
    const graph = new BuildingGraph();
    const fire = new FireEngine(graph);
    fire.addSource({ nodeId: "lab_g", intensity: 0.9, growthRate: 0, fuel: 1.0 });
    const smoke = new SmokeEngine(graph, 0.9);
    for (let i = 0; i < 15; i++) {
      fire.step(1.0, false);
      smoke.step(1.0, fire);
    }
    expect(smoke.density.get("lab_g")!).toBeGreaterThan(0);
    expect(smoke.visibilityAt("lab_g")).toBeLessThan(1.0);
  });

  it("never holds smoke in outdoor nodes", () => {
    const graph = new BuildingGraph();
    const fire = new FireEngine(graph);
    fire.addSource({ nodeId: "reception", intensity: 0.9, growthRate: 0, fuel: 1.0 });
    const smoke = new SmokeEngine(graph, 0.9);
    for (let i = 0; i < 10; i++) {
      fire.step(1.0, false);
      smoke.step(1.0, fire);
    }
    expect(smoke.density.get("exit_a")).toBe(0);
    expect(smoke.density.get("assembly")).toBe(0);
  });
});
