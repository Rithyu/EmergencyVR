import { useEffect, useRef } from "react";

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
const WORLD_MIN_X = -8,
  WORLD_MAX_X = 34,
  WORLD_MIN_Z = -18,
  WORLD_MAX_Z = 16;

function worldToMap(x: number, z: number): [number, number] {
  const mx = ((x - WORLD_MIN_X) / (WORLD_MAX_X - WORLD_MIN_X)) * MAP_SIZE;
  const mz = ((z - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z)) * MAP_SIZE;
  return [mx, mz];
}

export default function Minimap({ graph, fire, smoke, blockedEdges, playerPos, route, showRoute }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerFloor = Math.round(playerPos[1] / graph.floorHeight);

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

    for (const exitId of ["exit_a", "exit_b"]) {
      const node = graph.nodes.get(exitId);
      if (!node) continue;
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
  }, [graph, fire.nodeIntensity, smoke.density, blockedEdges, playerPos, route, showRoute, playerFloor]);

  return (
    <div className="rounded-lg border border-border bg-panel/90 p-2 shadow-lg">
      <canvas ref={canvasRef} width={MAP_SIZE} height={MAP_SIZE} className="rounded" />
      <div className="mt-1 text-center text-xs text-gray-400">Floor {playerFloor + 1}</div>
    </div>
  );
}
