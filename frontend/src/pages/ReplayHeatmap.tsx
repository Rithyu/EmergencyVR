import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";

import { getBuildingGraph } from "@/navigation/graph";
import { api } from "@/services/api";
import { ReplayData } from "@/types/api";

const MAP_SIZE = 480;
const WORLD_MIN_X = -8,
  WORLD_MAX_X = 34,
  WORLD_MIN_Z = -18,
  WORLD_MAX_Z = 16;

function worldToMap(x: number, z: number): [number, number] {
  const mx = ((x - WORLD_MIN_X) / (WORLD_MAX_X - WORLD_MIN_X)) * MAP_SIZE;
  const mz = ((z - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z)) * MAP_SIZE;
  return [mx, mz];
}

export default function ReplayHeatmap() {
  const { sessionId = "" } = useParams();
  const [data, setData] = useState<ReplayData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const graph = useMemo(() => getBuildingGraph(), []);

  useEffect(() => {
    api
      .getReplay(Number(sessionId))
      .then(setData)
      .catch((e) => setError(e.message));
  }, [sessionId]);

  const maxT = data ? Math.max(1, ...data.movement.map((m) => m.t), ...data.hazard_timeline.map((h) => h.t)) : 1;

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setT((prev) => {
        const next = prev + 0.5 * speed;
        if (next >= maxT) {
          setPlaying(false);
          return maxT;
        }
        return next;
      });
    }, 250);
    return () => clearInterval(id);
  }, [playing, speed, maxT]);

  // Heatmap accumulation: how much time (weighted by fire+smoke risk) the
  // trainee spent at each node, built once from the actual movement log.
  const heatmap = useMemo(() => {
    if (!data) return new Map<string, number>();
    const map = new Map<string, number>();
    const sorted = [...data.movement].sort((a, b) => a.t - b.t);
    for (let i = 0; i < sorted.length; i++) {
      const cur = sorted[i];
      const dur = i + 1 < sorted.length ? sorted[i + 1].t - cur.t : 1;
      const snap = data.hazard_timeline.reduce((best, h) => (Math.abs(h.t - cur.t) < Math.abs(best.t - cur.t) ? h : best), data.hazard_timeline[0]);
      const risk = (snap?.fire_intensity[cur.node_id] ?? 0) + (snap?.smoke_density[cur.node_id] ?? 0);
      map.set(cur.node_id, (map.get(cur.node_id) ?? 0) + dur * (0.3 + risk));
    }
    return map;
  }, [data]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);
    ctx.fillStyle = "#10131a";
    ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);

    for (const room of [...graph.rooms, ...graph.corridors]) {
      const [x0, z0, x1, z1] = room.rect;
      const [mx0, mz0] = worldToMap(x0, z0);
      const [mx1, mz1] = worldToMap(x1, z1);
      ctx.strokeStyle = "rgba(120,130,150,0.4)";
      ctx.strokeRect(mx0, mz0, mx1 - mx0, mz1 - mz0);
    }

    const maxHeat = Math.max(1, ...heatmap.values());
    for (const [nodeId, value] of heatmap) {
      const node = graph.nodes.get(nodeId);
      if (!node) continue;
      const [mx, mz] = worldToMap(node.pos[0], node.pos[2]);
      const intensity = value / maxHeat;
      ctx.fillStyle = `rgba(217,79,79,${Math.min(0.75, intensity)})`;
      ctx.beginPath();
      ctx.arc(mx, mz, 14 + intensity * 16, 0, Math.PI * 2);
      ctx.fill();
    }

    if (data.recommended_path.length > 1) {
      ctx.strokeStyle = "#2fa86a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      data.recommended_path.forEach((nodeId, i) => {
        const n = graph.nodes.get(nodeId);
        if (!n) return;
        const [mx, mz] = worldToMap(n.pos[0], n.pos[2]);
        if (i === 0) ctx.moveTo(mx, mz);
        else ctx.lineTo(mx, mz);
      });
      ctx.stroke();
    }

    const sorted = [...data.movement].sort((a, b) => a.t - b.t);
    const traveled = sorted.filter((m) => m.t <= t);
    ctx.strokeStyle = "#2f6fed";
    ctx.lineWidth = 3;
    ctx.beginPath();
    traveled.forEach((m, i) => {
      const n = graph.nodes.get(m.node_id);
      if (!n) return;
      const [mx, mz] = worldToMap(n.pos[0], n.pos[2]);
      if (i === 0) ctx.moveTo(mx, mz);
      else ctx.lineTo(mx, mz);
    });
    ctx.stroke();

    if (traveled.length > 0) {
      const last = graph.nodes.get(traveled[traveled.length - 1].node_id);
      if (last) {
        const [mx, mz] = worldToMap(last.pos[0], last.pos[2]);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(mx, mz, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [data, graph, heatmap, t]);

  if (error) return <div className="p-8 text-danger">{error}</div>;
  if (!data) return <div className="p-8 text-gray-400">Loading replay...</div>;

  const eventsUpTo = data.events.filter((e) => e.timestamp_s <= t);

  return (
    <div className="mx-auto max-w-5xl p-8">
      <h1 className="mb-1 text-2xl font-semibold">Replay &amp; Hazard Heatmap</h1>
      <p className="mb-6 text-gray-400">
        Blue is your recorded path; green is the backend's recommended hazard-aware route; red glow marks where you
        spent time under fire/smoke exposure.
      </p>

      <div className="flex gap-6">
        <canvas ref={canvasRef} width={MAP_SIZE} height={MAP_SIZE} className="rounded-lg border border-border" />

        <div className="flex-1">
          <div className="mb-4 rounded-lg border border-border bg-panel p-4">
            <div className="mb-2 flex items-center gap-3">
              <button onClick={() => setPlaying((p) => !p)} className="rounded-md bg-accent px-3 py-1.5 text-sm">
                {playing ? "Pause" : "Play"}
              </button>
              <select
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="rounded-md border border-border bg-panel2 px-2 py-1 text-sm"
              >
                <option value={1}>1x</option>
                <option value={2}>2x</option>
                <option value={4}>4x</option>
              </select>
              <span className="text-sm text-gray-400">
                t = {t.toFixed(1)}s / {maxT.toFixed(1)}s
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={maxT}
              step={0.5}
              value={t}
              onChange={(e) => setT(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div className="max-h-80 overflow-y-auto rounded-lg border border-border bg-panel p-4 scrollbar-thin">
            <h2 className="mb-2 text-sm font-semibold uppercase text-gray-400">Recorded Events</h2>
            <ul className="space-y-1 text-sm">
              {eventsUpTo.map((e, i) => (
                <li key={i} className="flex gap-2 text-gray-300">
                  <span className="w-14 shrink-0 text-gray-500">{e.timestamp_s.toFixed(1)}s</span>
                  <span>{e.kind.replace(/_/g, " ")}</span>
                </li>
              ))}
              {eventsUpTo.length === 0 && <li className="text-gray-500">No events yet at this point in the replay.</li>}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
