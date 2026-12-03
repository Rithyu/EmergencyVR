import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

import { NPCEngine } from "@/simulation/npc";

export default function NPCs({ npcs }: { npcs: NPCEngine }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!groupRef.current) return;
    let i = 0;
    for (const npc of npcs.npcs.values()) {
      const mesh = groupRef.current.children[i] as THREE.Mesh | undefined;
      if (mesh) {
        mesh.visible = !npc.evacuated;
        const [x, y, z] = npcs.worldPosition(npc);
        mesh.position.set(x, y + 0.9, z);
      }
      i++;
    }
  });

  return (
    <group ref={groupRef} name="npcs">
      {[...npcs.npcs.values()].map((npc) => (
        <mesh key={npc.id} castShadow>
          <capsuleGeometry args={[0.28, 1.1, 4, 8]} />
          <meshStandardMaterial color="#4d7ea8" />
        </mesh>
      ))}
    </group>
  );
}
