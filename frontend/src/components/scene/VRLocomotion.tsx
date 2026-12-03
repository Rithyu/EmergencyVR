import { useXR } from "@react-three/xr";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const MOVE_SPEED = 2.6;

/**
 * Thumbstick-driven VR locomotion: translates the XR player rig relative to
 * headset yaw. Implemented against the standard WebXR gamepad axes and
 * defensively guarded, since it cannot be exercised on physical headset
 * hardware in this development environment - see LIMITATIONS.md.
 */
export default function VRLocomotion({ onMove }: { onMove: (pos: [number, number, number]) => void }) {
  const { player, controllers, isPresenting } = useXR();

  useFrame((state, dt) => {
    if (!isPresenting) return;
    const controller = controllers[0];
    const gamepad = controller?.inputSource?.gamepad;
    if (!gamepad) return;

    const axes = gamepad.axes;
    const x = axes.length >= 4 ? axes[2] : axes[0] ?? 0;
    const y = axes.length >= 4 ? axes[3] : axes[1] ?? 0;
    if (Math.abs(x) < 0.12 && Math.abs(y) < 0.12) return;

    const headYaw = new THREE.Euler().setFromQuaternion(state.camera.quaternion, "YXZ").y;
    const move = new THREE.Vector3(x, 0, y).applyAxisAngle(new THREE.Vector3(0, 1, 0), headYaw);
    move.multiplyScalar(MOVE_SPEED * Math.min(dt, 0.05));
    player.position.add(move);

    onMove([player.position.x, player.position.y, player.position.z]);
  });

  return null;
}
