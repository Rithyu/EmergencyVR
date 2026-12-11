import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { StairShaft, WallSegment } from "@/rendering/buildingGeometry";

const EYE_HEIGHT = 1.65;
const CROUCH_HEIGHT = 1.0;
const PLAYER_RADIUS = 0.35;
const WALK_SPEED = 3.4;
const CROUCH_SPEED = 1.8;
const INTERACT_DISTANCE = 2.4;

export interface PlayerControllerHandle {
  getPosition: () => [number, number, number];
  isCrouching: () => boolean;
}

interface PlayerControllerProps {
  walls: WallSegment[];
  stairShafts: StairShaft[];
  floorHeight: number;
  startPosition: [number, number, number];
  paused: boolean;
  onInteractRequest: (interactableId: string) => void;
  onHoverChange: (interactableId: string | null) => void;
  onMove: (pos: [number, number, number]) => void;
  mouseSensitivity: number;
  onTogglePause: () => void;
  onToggleMinimap: () => void;
}

export default function PlayerController({
  walls,
  stairShafts,
  floorHeight,
  startPosition,
  paused,
  onInteractRequest,
  onHoverChange,
  onMove,
  mouseSensitivity,
  onTogglePause,
  onToggleMinimap,
}: PlayerControllerProps) {
  const { camera, gl, scene } = useThree();
  const keys = useRef<Record<string, boolean>>({});
  // Most ground-floor rooms have their door on the north (+Z) wall; facing
  // that way by default means a trainee spawns looking toward the exit path
  // instead of a blank wall. Three.js forward is -Z at yaw 0, so PI flips it.
  const yaw = useRef(Math.PI);
  const pitch = useRef(0);
  const position = useRef(new THREE.Vector3(...startPosition));
  const crouching = useRef(false);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const hoveredRef = useRef<string | null>(null);

  useEffect(() => {
    camera.position.set(startPosition[0], startPosition[1] + EYE_HEIGHT, startPosition[2]);
    position.current.set(startPosition[0], startPosition[1], startPosition[2]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const canvas = gl.domElement;

    const onClick = () => {
      if (!paused) canvas.requestPointerLock();
    };
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      yaw.current -= e.movementX * 0.0022 * mouseSensitivity;
      pitch.current -= e.movementY * 0.0022 * mouseSensitivity;
      pitch.current = Math.max(-Math.PI / 2.5, Math.min(Math.PI / 2.5, pitch.current));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      keys.current[e.code] = true;
      if (e.code === "KeyC") crouching.current = !crouching.current;
      if (e.code === "KeyE" && hoveredRef.current) onInteractRequest(hoveredRef.current);
      if (e.code === "Escape") onTogglePause();
      if (e.code === "KeyM") onToggleMinimap();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };

    canvas.addEventListener("click", onClick);
    document.addEventListener("mousemove", onMouseMove);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      canvas.removeEventListener("click", onClick);
      document.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [gl, paused, mouseSensitivity, onInteractRequest, onTogglePause, onToggleMinimap]);

  function resolveCollision(next: THREE.Vector3, currentFloorY: number) {
    for (const w of walls) {
      const [cx, , cz] = w.center;
      const [sx, , sz] = w.size;
      const halfX = sx / 2 + PLAYER_RADIUS;
      const halfZ = sz / 2 + PLAYER_RADIUS;
      // Only collide with walls on the player's current floor.
      if (Math.abs(w.center[1] - (currentFloorY + 1.6)) > 2.2) continue;
      if (Math.abs(next.x - cx) < halfX && Math.abs(next.z - cz) < halfZ) {
        const overlapX = halfX - Math.abs(next.x - cx);
        const overlapZ = halfZ - Math.abs(next.z - cz);
        if (overlapX < overlapZ) {
          next.x += next.x > cx ? overlapX : -overlapX;
        } else {
          next.z += next.z > cz ? overlapZ : -overlapZ;
        }
      }
    }
  }

  function floorYAt(x: number, z: number): number {
    for (const { x0, x1, z0, z1, baseY, riseY } of stairShafts) {
      if (x >= x0 - 0.3 && x <= x1 + 0.3 && z >= z0 - 0.2 && z <= z1 + 0.2) {
        const t = Math.max(0, Math.min(1, (z - z0) / (z1 - z0)));
        return baseY + t * riseY;
      }
    }
    return Math.round(position.current.y / floorHeight) * floorHeight;
  }

  useFrame((_, dt) => {
    if (paused) return;
    const speed = crouching.current ? CROUCH_SPEED : WALK_SPEED;
    const forward = (keys.current["KeyW"] ? 1 : 0) - (keys.current["KeyS"] ? 1 : 0);
    const strafe = (keys.current["KeyD"] ? 1 : 0) - (keys.current["KeyA"] ? 1 : 0);

    const dir = new THREE.Vector3(strafe, 0, -forward);
    if (dir.lengthSq() > 0) {
      dir.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw.current);
      dir.multiplyScalar(speed * Math.min(dt, 0.05));
    }

    const currentFloorY = Math.round(position.current.y / floorHeight) * floorHeight;
    const next = position.current.clone().add(dir);
    resolveCollision(next, currentFloorY);
    next.y = floorYAt(next.x, next.z);
    position.current.copy(next);

    const eye = crouching.current ? CROUCH_HEIGHT : EYE_HEIGHT;
    camera.position.set(position.current.x, position.current.y + eye, position.current.z);
    camera.rotation.set(0, 0, 0);
    camera.rotateY(yaw.current);
    camera.rotateX(pitch.current);

    raycaster.set(camera.position, camera.getWorldDirection(new THREE.Vector3()));
    const hits = raycaster.intersectObjects(scene.children, true);
    let hoveredId: string | null = null;
    for (const hit of hits) {
      const id = hit.object.userData?.interactableId as string | undefined;
      if (id && hit.distance <= INTERACT_DISTANCE) {
        hoveredId = id;
        break;
      }
      if (hit.distance > INTERACT_DISTANCE) break;
    }
    if (hoveredId !== hoveredRef.current) {
      hoveredRef.current = hoveredId;
      onHoverChange(hoveredId);
    }

    onMove([position.current.x, position.current.y, position.current.z]);
  });

  return null;
}
