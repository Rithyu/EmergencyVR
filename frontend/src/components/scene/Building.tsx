import { Instance, Instances } from "@react-three/drei";
import { useMemo } from "react";

import { BuildingGraph } from "@/navigation/graph";
import { buildGeometry } from "@/rendering/buildingGeometry";

interface BuildingProps {
  graph: BuildingGraph;
  blockedEdges: Set<string>;
}

export default function Building({ graph, blockedEdges }: BuildingProps) {
  const geometry = useMemo(() => buildGeometry(graph), [graph]);

  return (
    <group name="building">
      {/* Walls - instanced for performance (one draw call for ~80 boxes). */}
      <Instances limit={geometry.walls.length} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#cfd3da" roughness={0.9} />
        {geometry.walls.map((w) => (
          <Instance key={w.id} position={w.center} scale={w.size} />
        ))}
      </Instances>

      {/* Doors - individually colored so blocked doors read as red. */}
      {geometry.doors.map((d) => (
        <mesh key={d.id} position={d.center} scale={d.size} castShadow>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={blockedEdges.has(d.edgeId) ? "#d94f4f" : "#8a5a33"} roughness={0.6} />
        </mesh>
      ))}

      {/* Emergency/general ceiling lighting - one fixture per room. */}
      {graph.rooms
        .filter((r) => r.id !== "stair_bottom" && r.id !== "stair_top")
        .map((r) => {
          const [x0, z0, x1, z1] = r.rect;
          const y = r.floor * graph.floorHeight;
          return (
            <pointLight
              key={`light-${r.id}`}
              position={[(x0 + x1) / 2, y + 2.9, (z0 + z1) / 2]}
              intensity={0.9}
              distance={9}
              color="#fff3d6"
            />
          );
        })}

      {/* Floors */}
      {[...geometry.roomFloors, ...geometry.corridorFloors].map((f) => (
        <mesh key={f.id} position={f.center} receiveShadow>
          <boxGeometry args={f.size} />
          <meshStandardMaterial color="#9aa0ab" roughness={1} />
        </mesh>
      ))}

      {/* Ceilings */}
      {geometry.ceilings.map((c) => (
        <mesh key={c.id} position={c.center}>
          <boxGeometry args={c.size} />
          <meshStandardMaterial color="#e5e7eb" roughness={1} side={2} />
        </mesh>
      ))}

      {/* Staircase */}
      <Instances limit={geometry.stairSteps.length} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#7d828c" roughness={0.8} />
        {geometry.stairSteps.map((s) => (
          <Instance key={s.id} position={s.center} scale={s.size} />
        ))}
      </Instances>

      {/* Ground plane around the building, including the outdoor assembly area */}
      <mesh position={[14, -0.06, -4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[120, 80]} />
        <meshStandardMaterial color="#3c4a3a" roughness={1} />
      </mesh>
    </group>
  );
}
