# Computer Graphics and VR Concepts

Every concept below is implemented in actual running code, not merely
mentioned. File/function references use `frontend/src/...` paths unless noted.

| Concept | Where implemented |
|---|---|
| 3D geometric modeling | `rendering/buildingGeometry.ts` (`buildGeometry`) - procedural rooms, walls, doors, staircase from graph data |
| World/view/projection transformations | Handled by Three.js's scene graph and `PerspectiveCamera` (via React Three Fiber's default camera, configured in `pages/Simulation.tsx`); explicit object transforms (`position`, `rotation`, `scale`) set per mesh throughout `components/scene/*` |
| Translation, rotation, scaling | `components/scene/Building.tsx` (`Instance position=... scale=...`), `components/scene/PlayerController.tsx` (`camera.position.set`, `camera.rotateY/rotateX`), `rendering/buildingGeometry.ts` staircase step placement |
| Perspective projection | `Canvas camera={{ fov: 75 }}` in `pages/Simulation.tsx` (R3F's default `PerspectiveCamera`) |
| Camera positioning and orientation | `components/scene/PlayerController.tsx` (`useFrame` block: eye height, yaw/pitch from mouse look) |
| Mesh generation | `rendering/buildingGeometry.ts` produces wall/door/floor/ceiling/stair box definitions consumed as `<boxGeometry>`/`<cylinderGeometry>` in `components/scene/Building.tsx`, `PropMarkers.tsx` |
| Texture mapping | Procedural/material-based by design (no external texture assets, per spec's "no unreliable external asset URLs"); material color/roughness stand in for texture in `meshStandardMaterial` usages throughout `components/scene/*` |
| Material properties | `meshStandardMaterial` `roughness`/`emissive`/`emissiveIntensity`/`transparent`/`opacity` props across `Building.tsx`, `FireAndSmoke.tsx`, `PropMarkers.tsx` |
| Ambient and directional lighting | `pages/Simulation.tsx` (`<ambientLight>`, `<directionalLight>`) |
| Point lighting | `components/scene/Building.tsx` (per-room ceiling `pointLight`), `components/scene/FireAndSmoke.tsx` (`pointLight` per fire source, flickering) |
| Dynamic shadows | `Canvas shadows=...`, `castShadow`/`receiveShadow` on walls/floors/NPCs/stairs, `directionalLight shadow-mapSize` tied to graphics preset (`stores/settingsStore.ts`) |
| Particle systems | `components/scene/FireAndSmoke.tsx` (`<Sparkles>` embers per fire source, scaled by intensity) |
| Transparency and alpha blending | `components/scene/FireAndSmoke.tsx` (`SmokePuff`: `transparent opacity={...} depthWrite={false}`), fire cone material |
| Collision detection | `components/scene/PlayerController.tsx` (`resolveCollision`: AABB overlap vs. generated wall segments, axis-separated sliding response) |
| Raycasting | `components/scene/PlayerController.tsx` (`THREE.Raycaster` from camera each frame against `userData.interactableId` objects for hover/interact) |
| Spatial interaction | `interactions/props.ts` + `PropMarkers.tsx` (alarms, extinguishers, exit signs positioned relative to graph nodes); `INTERACT_DISTANCE` gating in `PlayerController.tsx` |
| Animation | `components/scene/NPCs.tsx` (per-frame position interpolation along nav edges), `FireAndSmoke.tsx` (flicker/bob via `useFrame`), staircase traversal in `PlayerController.tsx` |
| Level of detail | Graphics quality presets (`stores/settingsStore.ts` `QUALITY_PRESETS`) scale particle counts, shadow map resolution and fog draw distance - documented simplification rather than per-mesh LOD swapping, see `docs/LIMITATIONS.md` |
| Frustum culling | Provided automatically by Three.js's renderer for all meshes in the scene graph (default behaviour, not disabled anywhere) |
| Spatial audio | *Not implemented* - see `docs/LIMITATIONS.md`; an `audioVolume` setting exists (`stores/settingsStore.ts`) for a planned audio layer |
| Stereoscopic rendering (WebXR) | `pages/Simulation.tsx` (`<XR>` wrapper from `@react-three/xr`, which drives Three.js's native `WebGLRenderer.xr` stereo rendering path when a session is active) |
| VR controller interaction | `components/scene/VRLocomotion.tsx` (reads controller gamepad thumbstick axes), `<Controllers />` from `@react-three/xr` for controller models/ray input |

## Honest notes

- **Texture mapping**: the environment deliberately uses flat-shaded
  procedural materials instead of UV-mapped image textures, to avoid any
  dependency on external texture files/URLs (explicitly disallowed by the
  project brief). The concept is demonstrated at the material-property level
  (`map`-less `meshStandardMaterial` with `roughness`/`color`), not with
  image texture sampling.
- **Spatial audio**: not implemented in this iteration; listed in
  `docs/LIMITATIONS.md` as a known gap rather than silently omitted.
- **VR controller interaction / stereoscopic rendering**: the code path is
  real (it is the same WebXR/Three.js integration used by production WebXR
  apps), but it has not been exercised on physical headset hardware in this
  development environment - see `docs/LIMITATIONS.md` and
  `docs/TEST_REPORT.md`.
