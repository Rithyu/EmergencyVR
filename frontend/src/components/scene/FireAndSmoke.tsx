import { Billboard, Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

import { FireEngine } from "@/simulation/fire";
import { SmokeEngine } from "@/simulation/smoke";

interface FireAndSmokeProps {
  fire: FireEngine;
  smoke: SmokeEngine;
  particleLimit: number;
}

export default function FireAndSmoke({ fire, smoke, particleLimit }: FireAndSmokeProps) {
  return (
    <group name="fire-and-smoke">
      {fire.activeSources().map((s) => (
        <FireFlame key={s.id} position={fire.graph.nodes.get(s.nodeId)!.pos} intensity={s.intensity} particleLimit={particleLimit} />
      ))}
      {[...smoke.density.entries()]
        .filter(([, d]) => d > 0.08)
        .map(([nodeId, d]) => (
          <SmokePuff key={nodeId} position={smoke.graph.nodes.get(nodeId)!.pos} density={d} />
        ))}
    </group>
  );
}

function FireFlame({ position, intensity, particleLimit }: { position: [number, number, number]; intensity: number; particleLimit: number }) {
  const light = useRef<THREE.PointLight>(null);
  const coneRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const flicker = 0.8 + Math.sin(clock.elapsedTime * 18 + position[0]) * 0.2 * Math.random();
    if (light.current) light.current.intensity = 2.5 * intensity * flicker;
    if (coneRef.current) coneRef.current.scale.setScalar(0.6 + intensity * 0.8 * flicker);
  });

  const count = Math.max(8, Math.round(particleLimit * 0.15 * intensity));

  return (
    <group position={[position[0], position[1] + 0.1, position[2]]}>
      <pointLight ref={light} color="#ff7a26" distance={9} />
      <mesh ref={coneRef} position={[0, 0.4, 0]}>
        <coneGeometry args={[0.4, 1.1, 10]} />
        <meshStandardMaterial color="#ff5a1f" emissive="#ff9a2e" emissiveIntensity={2} transparent opacity={0.85} />
      </mesh>
      <Sparkles count={count} scale={[1.2, 1.6, 1.2]} size={3} speed={0.6} color="#ffb347" position={[0, 0.8, 0]} />
    </group>
  );
}

function SmokePuff({ position, density }: { position: [number, number, number]; density: number }) {
  const ref = useRef<THREE.Group>(null);
  const seed = useMemo(() => Math.random() * 10, []);

  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.position.y = position[1] + 1.6 + Math.sin(clock.elapsedTime + seed) * 0.15;
    }
  });

  return (
    <group ref={ref} position={[position[0], position[1] + 1.6, position[2]]}>
      <Billboard>
        <mesh>
          <circleGeometry args={[1.6 + density * 1.4, 16]} />
          <meshBasicMaterial color="#555962" transparent opacity={Math.min(0.55, density * 0.6)} depthWrite={false} />
        </mesh>
      </Billboard>
    </group>
  );
}
