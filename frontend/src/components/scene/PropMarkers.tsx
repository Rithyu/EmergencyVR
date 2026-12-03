import { InteractableProp } from "@/interactions/props";

interface PropMarkersProps {
  props: InteractableProp[];
  usedIds: Set<string>;
  hoveredId: string | null;
}

export default function PropMarkers({ props, usedIds, hoveredId }: PropMarkersProps) {
  return (
    <group name="props">
      {props.map((p) => (
        <group key={p.id} position={p.position} userData={{ interactableId: p.id }}>
          <PropMesh prop={p} used={usedIds.has(p.id)} hovered={hoveredId === p.id} />
        </group>
      ))}
    </group>
  );
}

function PropMesh({ prop, used, hovered }: { prop: InteractableProp; used: boolean; hovered: boolean }) {
  const emissive = hovered ? 0.6 : 0.1;

  if (prop.type === "alarm") {
    return (
      <mesh userData={{ interactableId: prop.id }}>
        <boxGeometry args={[0.3, 0.3, 0.12]} />
        <meshStandardMaterial color={used ? "#8a1f1f" : "#d94f4f"} emissive="#d94f4f" emissiveIntensity={emissive} />
      </mesh>
    );
  }
  if (prop.type === "extinguisher") {
    return (
      <mesh userData={{ interactableId: prop.id }}>
        <cylinderGeometry args={[0.15, 0.18, 0.55, 12]} />
        <meshStandardMaterial color="#c23b3b" emissive="#ffffff" emissiveIntensity={hovered ? 0.3 : 0} />
      </mesh>
    );
  }
  if (prop.type === "exit_sign") {
    return (
      <mesh userData={{ interactableId: prop.id }}>
        <boxGeometry args={[0.6, 0.25, 0.05]} />
        <meshStandardMaterial color="#1f8a4d" emissive="#2fa86a" emissiveIntensity={0.8} />
      </mesh>
    );
  }
  return (
    <group>
      <mesh position={[0, 2.4, 0]} rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[1.6, 0.5, 0.05]} />
        <meshStandardMaterial color="#1f8a4d" emissive="#2fa86a" emissiveIntensity={0.7} />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 2.4, 8]} />
        <meshStandardMaterial color="#9aa0ab" />
      </mesh>
    </group>
  );
}
