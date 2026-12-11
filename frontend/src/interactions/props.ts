// Registry of interactable emergency-response props, positioned relative to
// graph nodes so they always line up with the procedurally generated rooms.
import { BuildingGraph } from "@/navigation/graph";

export type PropType = "alarm" | "extinguisher" | "exit_sign" | "assembly_marker";

export interface InteractableProp {
  id: string;
  type: PropType;
  nodeId: string;
  position: [number, number, number];
  label: string;
}

// Curated placement for the built-in default building - kept exact for the
// 6 official scenarios. Any custom (uploaded) building falls back to the
// generic, type-driven placement below since it won't have these ids.
const ALARM_NODES = ["corridor_g_2", "corridor_f_2"];
const EXTINGUISHER_NODES = ["lab_g", "electrical_g", "classroom_f2"];
const EXIT_SIGN_NODES = ["exit_a", "exit_b"];
const ASSEMBLY_NODE = "assembly";
const DEFAULT_MAP_NODE_IDS = [...ALARM_NODES, ...EXTINGUISHER_NODES, ...EXIT_SIGN_NODES, ASSEMBLY_NODE];

export function buildInteractableProps(graph: BuildingGraph): InteractableProp[] {
  const isDefaultMap = DEFAULT_MAP_NODE_IDS.every((id) => graph.nodes.has(id));
  return isDefaultMap ? buildCuratedProps(graph) : buildGenericProps(graph);
}

function buildCuratedProps(graph: BuildingGraph): InteractableProp[] {
  const props: InteractableProp[] = [];

  for (const nodeId of ALARM_NODES) {
    const n = graph.nodes.get(nodeId);
    if (!n) continue;
    props.push({ id: `alarm-${nodeId}`, type: "alarm", nodeId, position: [n.pos[0], n.pos[1] + 1.4, n.pos[2] - 1.8], label: "Fire Alarm" });
  }
  for (const nodeId of EXTINGUISHER_NODES) {
    const n = graph.nodes.get(nodeId);
    if (!n) continue;
    props.push({ id: `extinguisher-${nodeId}`, type: "extinguisher", nodeId, position: [n.pos[0] + 1.5, n.pos[1] + 0.6, n.pos[2] + 1.5], label: "Fire Extinguisher" });
  }
  for (const nodeId of EXIT_SIGN_NODES) {
    const n = graph.nodes.get(nodeId);
    if (!n) continue;
    props.push({ id: `exitsign-${nodeId}`, type: "exit_sign", nodeId, position: [n.pos[0], n.pos[1] + 2.4, n.pos[2]], label: "Exit" });
  }
  const assembly = graph.nodes.get(ASSEMBLY_NODE);
  if (assembly) {
    props.push({ id: "assembly-marker", type: "assembly_marker", nodeId: ASSEMBLY_NODE, position: assembly.pos, label: "Assembly Point" });
  }

  return props;
}

const MAX_GENERIC_EXTINGUISHERS = 6;

/** Placement rule for a custom (uploaded) building, which has none of the
 * curated default-map ids: an exit sign at every exit, a marker at every
 * assembly point, one alarm per floor's first corridor, and an extinguisher
 * in every higher-flammability room (capped). */
function buildGenericProps(graph: BuildingGraph): InteractableProp[] {
  const props: InteractableProp[] = [];
  const alarmFloorsSeen = new Set<number>();
  let extinguisherCount = 0;

  for (const [nodeId, n] of graph.nodes) {
    if (n.type === "exit") {
      props.push({ id: `exitsign-${nodeId}`, type: "exit_sign", nodeId, position: [n.pos[0], n.pos[1] + 2.4, n.pos[2]], label: "Exit" });
    } else if (n.type === "assembly") {
      props.push({ id: `assembly-marker-${nodeId}`, type: "assembly_marker", nodeId, position: n.pos, label: "Assembly Point" });
    } else if (n.type === "corridor" && !alarmFloorsSeen.has(n.floor)) {
      alarmFloorsSeen.add(n.floor);
      props.push({ id: `alarm-${nodeId}`, type: "alarm", nodeId, position: [n.pos[0], n.pos[1] + 1.4, n.pos[2] - 1.8], label: "Fire Alarm" });
    } else if (n.type === "room" && (n.flammable === "medium" || n.flammable === "high") && extinguisherCount < MAX_GENERIC_EXTINGUISHERS) {
      extinguisherCount += 1;
      props.push({ id: `extinguisher-${nodeId}`, type: "extinguisher", nodeId, position: [n.pos[0] + 1.5, n.pos[1] + 0.6, n.pos[2] + 1.5], label: "Fire Extinguisher" });
    }
  }

  return props;
}

export const INTERACT_RADIUS = 2.2;
