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

const ALARM_NODES = ["corridor_g_2", "corridor_f_2"];
const EXTINGUISHER_NODES = ["lab_g", "electrical_g", "classroom_f2"];
const EXIT_SIGN_NODES = ["exit_a", "exit_b"];

export function buildInteractableProps(graph: BuildingGraph): InteractableProp[] {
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
  const assembly = graph.nodes.get("assembly");
  if (assembly) {
    props.push({ id: "assembly-marker", type: "assembly_marker", nodeId: "assembly", position: assembly.pos, label: "Assembly Point" });
  }

  return props;
}

export const INTERACT_RADIUS = 2.2;
