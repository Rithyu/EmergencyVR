import { useEffect, useMemo, useRef } from "react";

import { BuildingGraph } from "@/navigation/graph";
import { RouteResult } from "@/navigation/pathfinding";
import { FireEngine } from "@/simulation/fire";
import { SmokeEngine } from "@/simulation/smoke";

interface MinimapProps {
  graph: BuildingGraph;
  fire: FireEngine;
  smoke: SmokeEngine;
  blockedEdges: Set<string>;
  playerPos: [number, number, number];
  route: RouteResult | null;
  showRoute: boolean;
}

const MAP_SIZE = 240;
const WORLD_MARGIN = 4;

interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Computes the minimap's world-space bounds from the building's actual
 * footprint (every room/corridor rect corner and node position), instead of
 * a fixed box sized for the default college building - so any custom
 * building's minimap fits its own floor plan. */
function computeWorldBounds(graph: BuildingGraph): WorldBounds {
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;

  for (const shape of [...graph.rooms, ...graph.corridors]) {
    const [x0, z0, x1, z1] = shape.rect;
    minX = Math.min(minX, x0);
    maxX = Math.max(maxX, x1);
    minZ = Math.min(minZ, z0);
    maxZ = Math.max(maxZ, z1);
  }
  for (const n of graph.nodes.values()) {
    minX = Math.min(minX, n.pos[0]);
    maxX = Math.max(maxX, n.pos[0]);
    minZ = Math.min(minZ, n.pos[2]);
    maxZ = Math.max(maxZ, n.pos[2]);
  }
  if (!Number.isFinite(minX)) return { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
  return { minX: minX - WORLD_MARGIN, maxX: maxX + WORLD_MARGIN, minZ: minZ - WORLD_MARGIN, maxZ: maxZ + WORLD_MARGIN };
}

export default function Minimap({ graph, fire, smoke, blockedEdges, playerPos, route, showRoute }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerFloor = Math.round(playerPos[1] / graph.floorHeight);
  const bounds = useMemo(() => computeWorldBounds(graph), [graph]);

  function worldToMap(x: number, z: number): [number, number] {
    const mx = ((x - bounds.minX) / (bounds.maxX - bounds.minX)) * MAP_SIZE;
    const mz = ((z - bounds.minZ) / (bounds.maxZ - bounds.minZ)) * MAP_SIZE;
    return [mx, mz];
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);
    ctx.fillStyle = "rgba(10,13,20,0.85)";
    ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);

    for (const room of [...graph.rooms, ...graph.corridors]) {
      if (room.floor !== playerFloor) continue;
      const [x0, z0, x1, z1] = room.rect;
      const [mx0, mz0] = worldToMap(x0, z0);
      const [mx1, mz1] = worldToMap(x1, z1);
      ctx.fillStyle = "rgba(60,68,86,0.9)";
      ctx.fillRect(mx0, mz0, mx1 - mx0, mz1 - mz0);
      ctx.strokeStyle = "rgba(120,130,150,0.6)";
      ctx.strokeRect(mx0, mz0, mx1 - mx0, mz1 - mz0);
    }

    for (const [nodeId, intensity] of fire.nodeIntensity) {
      const node = graph.nodes.get(nodeId);
      if (!node || node.floor !== playerFloor || intensity < 0.05) continue;
      const [mx, mz] = worldToMap(node.pos[0], node.pos[2]);
      ctx.fillStyle = `rgba(217,79,79,${Math.min(0.85, intensity)})`;
      ctx.beginPath();
      ctx.arc(mx, mz, 10 + intensity * 10, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const [nodeId, density] of smoke.density) {
      const node = graph.nodes.get(nodeId);
      if (!node || node.floor !== playerFloor || density < 0.05) continue;
      const [mx, mz] = worldToMap(node.pos[0], node.pos[2]);
      ctx.fillStyle = `rgba(150,150,160,${Math.min(0.5, density * 0.6)})`;
      ctx.beginPath();
      ctx.arc(mx, mz, 9 + density * 8, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const edge of graph.edges) {
      if (!blockedEdges.has(edge.id)) continue;
      const a = graph.nodes.get(edge.a)!;
      const b = graph.nodes.get(edge.b)!;
      if (a.floor !== playerFloor) continue;
      const [ax, az] = worldToMap(a.pos[0], a.pos[2]);
      const [bx, bz] = worldToMap(b.pos[0], b.pos[2]);
      ctx.strokeStyle = "#d94f4f";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ax, az);
      ctx.lineTo(bx, bz);
      ctx.stroke();
      ctx.lineWidth = 1;
    }

    if (showRoute && route?.reachable) {
      ctx.strokeStyle = "#2fa86a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      route.path.forEach((nodeId, i) => {
        const n = graph.nodes.get(nodeId)!;
        const [mx, mz] = worldToMap(n.pos[0], n.pos[2]);
        if (i === 0) ctx.moveTo(mx, mz);
        else ctx.lineTo(mx, mz);
      });
      ctx.stroke();
      ctx.lineWidth = 1;
    }

    for (const node of graph.nodes.values()) {
      if (node.type !== "exit" || node.floor !== playerFloor) continue;
      const [mx, mz] = worldToMap(node.pos[0], node.pos[2]);
      ctx.fillStyle = "#2fa86a";
      ctx.fillRect(mx - 4, mz - 4, 8, 8);
    }

    const [px, pz] = worldToMap(playerPos[0], playerPos[2]);
    ctx.fillStyle = "#2f6fed";
    ctx.beginPath();
    ctx.arc(px, pz, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [graph, fire.nodeIntensity, smoke.density, blockedEdges, playerPos, route, showRoute, playerFloor, bounds]);

  return (
    <div className="rounded-lg border border-border bg-panel/90 p-2 shadow-lg">
      <canvas ref={canvasRef} width={MAP_SIZE} height={MAP_SIZE} className="rounded" />
      <div className="mt-1 text-center text-xs text-gray-400">Floor {playerFloor + 1}</div>
    </div>
  );
}
