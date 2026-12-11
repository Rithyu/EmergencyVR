import { Canvas, useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { getBuildingGraph, setActiveBuildingGraph } from "@/navigation/graph";
import { buildGeometry, computeStairShafts } from "@/rendering/buildingGeometry";
import Building from "@/components/scene/Building";
import FireAndSmoke from "@/components/scene/FireAndSmoke";
import NPCs from "@/components/scene/NPCs";
import PlayerController from "@/components/scene/PlayerController";
import PropMarkers from "@/components/scene/PropMarkers";
import VRLocomotion from "@/components/scene/VRLocomotion";
import Hud from "@/components/hud/Hud";
import Minimap from "@/components/hud/Minimap";
import PauseMenu from "@/components/hud/PauseMenu";
import { useXRSupport } from "@/hooks/useXRSupport";
import { buildInteractableProps, InteractableProp } from "@/interactions/props";
import { api } from "@/services/api";
import { useSettingsStore, QUALITY_PRESETS } from "@/stores/settingsStore";
import { useSimulationStore } from "@/stores/simulationStore";
import { useTraineeStore } from "@/stores/traineeStore";
import { ScenarioFull } from "@/types/api";
import { XR, VRButton, Controllers } from "@react-three/xr";

const CRITICAL_FIRE_RISK = 0.9;
const CRITICAL_DWELL_S = 3;
const ASSEMBLY_DWELL_S = 1.5;

/** Picks a sensible place for the trainee to start: a room not itself on
 * fire, preferring the scenario's configured NPC spawn room so trainees
 * start among the simulated occupants. Generic over any building's node
 * ids (not tied to the default college building's room names). */
function pickStartNode(scenario: ScenarioFull): string {
  const graph = getBuildingGraph();
  const fireNodeIds = new Set(scenario.fire_sources.map((f) => f.node_id));
  if (scenario.npc_spawn_node && !fireNodeIds.has(scenario.npc_spawn_node)) {
    return scenario.npc_spawn_node;
  }
  for (const [id, node] of graph.nodes) {
    if (node.type === "room" && !fireNodeIds.has(id)) return id;
  }
  return scenario.npc_spawn_node;
}

export default function SimulationPage() {
  const { scenarioId = "" } = useParams();
  const navigate = useNavigate();
  const traineeId = useTraineeStore((s) => s.traineeId);
  const settings = useSettingsStore();
  const xrSupport = useXRSupport();

  const [scenario, setScenario] = useState<ScenarioFull | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [props, setProps] = useState<InteractableProp[]>([]);
  const [usedPropIds, setUsedPropIds] = useState<Set<string>>(new Set());
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [playerPos, setPlayerPos] = useState<[number, number, number]>([0, 0, 0]);
  const [crouching] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const [completing, setCompleting] = useState(false);

  const init = useSimulationStore((s) => s.initSession);
  const reset = useSimulationStore((s) => s.reset);
  const recordInteraction = useSimulationStore((s) => s.recordInteraction);
  const completeSession = useSimulationStore((s) => s.completeSession);
  const elapsed = useSimulationStore((s) => s.elapsed);
  const alarmActivated = useSimulationStore((s) => s.alarmActivated);
  const recommendedRoute = useSimulationStore((s) => s.recommendedRoute);
  const blockedEdges = useSimulationStore((s) => s.blockedEdges);
  const graph = useSimulationStore((s) => s.graph);
  const fire = useSimulationStore((s) => s.fire);
  const smoke = useSimulationStore((s) => s.smoke);
  const npcs = useSimulationStore((s) => s.npcs);

  useEffect(() => {
    if (!traineeId) {
      navigate("/");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const full = await api.getScenarioFull(scenarioId);
        if (full.building_id && full.building_id !== "default") {
          const building = await api.getBuilding(full.building_id);
          setActiveBuildingGraph(building.graph);
        } else {
          setActiveBuildingGraph();
        }
        const startNode = pickStartNode(full);
        const session = await api.createSession(traineeId, scenarioId, startNode);
        if (cancelled) return;
        setScenario(full);
        await init(full, session.id, session.start_node);
      } catch (err: any) {
        if (!cancelled) setError(err.message ?? "Failed to start session");
      }
    })();
    return () => {
      cancelled = true;
      reset();
    };
  }, [scenarioId, traineeId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (graph) setProps(buildInteractableProps(graph));
  }, [graph]);

  const handleInteract = useCallback(
    (id: string) => {
      const prop = props.find((p) => p.id === id);
      if (!prop || !fire) return;
      if (prop.type === "alarm") {
        if (!usedPropIds.has(id)) {
          recordInteraction("alarm_activated", { node_id: prop.nodeId });
          setUsedPropIds((prev) => new Set(prev).add(id));
        }
      } else if (prop.type === "extinguisher") {
        const intensity = fire.riskAt(prop.nodeId);
        recordInteraction("extinguisher_used", { node_id: prop.nodeId, fire_intensity: intensity });
        setUsedPropIds((prev) => new Set(prev).add(id));
      }
    },
    [props, fire, usedPropIds, recordInteraction],
  );

  const handleComplete = useCallback(
    async (finalOutcome: "evacuated" | "failed" | "incomplete") => {
      if (completing) return;
      setCompleting(true);
      try {
        await completeSession(finalOutcome);
        navigate(`/analysis/${useSimulationStore.getState().sessionId}`);
      } catch (err) {
        setCompleting(false);
      }
    },
    [completing, completeSession, navigate],
  );

  const quality = QUALITY_PRESETS[settings.graphicsQuality];
  const hoveredProp = props.find((p) => p.id === hoveredId);
  const wallsForCollision = useMemo(() => (graph ? buildGeometry(graph).walls : []), [graph]);
  const stairShafts = useMemo(() => (graph ? computeStairShafts(graph) : []), [graph]);

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <p className="text-lg text-danger">{error}</p>
        <button onClick={() => navigate("/scenarios")} className="rounded-md bg-accent px-4 py-2">
          Back to scenarios
        </button>
      </div>
    );
  }

  if (!scenario || !graph || !fire || !smoke || !npcs) {
    return <div className="flex h-full items-center justify-center text-gray-400">Loading scenario...</div>;
  }

  const startPos = graph.nodes.get(useSimulationStore.getState().startNode)!.pos;

  return (
    <div className="relative h-full w-full bg-black">
      {xrSupport === "supported" && (
        <div className="absolute right-4 top-4 z-10">
          <VRButton />
        </div>
      )}
      {xrSupport === "unsupported" && (
        <div className="absolute right-4 top-4 z-10 rounded-md border border-border bg-panel/90 px-3 py-1 text-xs text-gray-400">
          WebXR not available on this device/browser — desktop mode active
        </div>
      )}

      <Canvas shadows={quality.shadows} camera={{ fov: 75 }}>
        <XR>
          <ambientLight intensity={0.35} />
          <directionalLight
            position={[10, 20, 5]}
            intensity={0.8}
            castShadow={quality.shadows}
            shadow-mapSize={[quality.shadowMapSize, quality.shadowMapSize]}
          />
          <fog attach="fog" args={["#0d0f14", 4, quality.drawDistance]} />

          <Building graph={graph} blockedEdges={blockedEdges} />
          <FireAndSmoke fire={fire} smoke={smoke} particleLimit={quality.particleLimit} />
          <NPCs npcs={npcs} />
          <PropMarkers props={props} usedIds={usedPropIds} hoveredId={hoveredId} />
          <Controllers />

          <PlayerController
            walls={wallsForCollision}
            stairShafts={stairShafts}
            floorHeight={graph.floorHeight}
            startPosition={startPos}
            paused={paused}
            onInteractRequest={handleInteract}
            onHoverChange={setHoveredId}
            onMove={setPlayerPos}
            mouseSensitivity={settings.mouseSensitivity}
            onTogglePause={() => setPaused((p) => !p)}
            onToggleMinimap={() => setShowMinimap((m) => !m)}
          />
          <VRLocomotion onMove={setPlayerPos} />

          <SimulationTicker
            onAssemblyReached={() => handleComplete("evacuated")}
            onCriticalExposure={() => handleComplete("failed")}
            playerPos={playerPos}
          />
        </XR>
      </Canvas>

      <Hud
        scenario={scenario}
        elapsed={elapsed}
        hoveredLabel={hoveredProp?.label ?? null}
        alarmActivated={alarmActivated}
        visibility={smoke.visibilityAt(useSimulationStore.getState().playerNodeId)}
        crouching={crouching}
        fireActive={fire.activeSources().length > 0}
      />

      {showMinimap && (
        <div className="absolute bottom-4 right-4 z-10">
          <Minimap
            graph={graph}
            fire={fire}
            smoke={smoke}
            blockedEdges={blockedEdges}
            playerPos={playerPos}
            route={recommendedRoute}
            showRoute={scenario.guided && settings.guidanceEnabled}
          />
        </div>
      )}

      {paused && (
        <PauseMenu
          onResume={() => setPaused(false)}
          onRestart={() => window.location.reload()}
          onExit={() => navigate("/scenarios")}
        />
      )}

      {completing && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 text-lg">
          Scoring your evacuation...
        </div>
      )}
    </div>
  );
}

function SimulationTicker({
  onAssemblyReached,
  onCriticalExposure,
  playerPos,
}: {
  onAssemblyReached: () => void;
  onCriticalExposure: () => void;
  playerPos: [number, number, number];
}) {
  const tick = useSimulationStore((s) => s.tick);
  const recordMovement = useSimulationStore((s) => s.recordMovementIfMoved);
  const flush = useSimulationStore((s) => s.flush);
  const dwellAtAssembly = useRef(0);
  const dwellAtCritical = useRef(0);
  const lastFlush = useRef(0);
  const triggered = useRef(false);

  useFrame((_, dt) => {
    tick(dt);
    const state = useSimulationStore.getState();
    recordMovement(playerPos, state.elapsed);

    if (state.elapsed - lastFlush.current > 2.0) {
      lastFlush.current = state.elapsed;
      flush();
    }

    if (triggered.current || state.outcome !== "in_progress") return;

    const atAssembly = state.graph?.nodes.get(state.playerNodeId)?.type === "assembly";
    if (atAssembly) {
      dwellAtAssembly.current += dt;
      if (dwellAtAssembly.current >= ASSEMBLY_DWELL_S) {
        triggered.current = true;
        onAssemblyReached();
      }
    } else {
      dwellAtAssembly.current = 0;
    }

    const risk = state.fire?.riskAt(state.playerNodeId) ?? 0;
    if (risk >= CRITICAL_FIRE_RISK) {
      dwellAtCritical.current += dt;
      if (dwellAtCritical.current >= CRITICAL_DWELL_S) {
        triggered.current = true;
        onCriticalExposure();
      }
    } else {
      dwellAtCritical.current = 0;
    }
  });

  return null;
}
