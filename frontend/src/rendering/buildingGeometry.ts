// Procedural geometry derived purely from assets/building_graph.json: room and
// corridor rectangles become floors and walls, door edges become gaps with a
// door panel, and the stair_bottom/stair_top pair becomes a physical
// staircase. No external mesh assets - this keeps the environment reliable
// and dependency-free (see spec section 7/26).
import { BuildingGraph, RoomDef } from "@/navigation/graph";

export const WALL_HEIGHT = 3.2;
export const WALL_THICK = 0.18;
export const DOOR_WIDTH = 1.6;
export const DOOR_HEIGHT = 2.15;

export interface StairShaft {
  id: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  baseY: number;
  riseY: number;
}

/** Derives every staircase's footprint and vertical rise from "stair"-type
 * edges (connecting two different-floor nodes) and the lower node's own
 * room rect - generic over any number of staircases/floors, instead of a
 * single box sized for the default building's one staircase. */
export function computeStairShafts(graph: BuildingGraph): StairShaft[] {
  const rectById = new Map(graph.rooms.map((r) => [r.id, r.rect] as const));
  const shafts: StairShaft[] = [];

  for (const edge of graph.edges) {
    if (edge.type !== "stair") continue;
    const a = graph.nodes.get(edge.a);
    const b = graph.nodes.get(edge.b);
    if (!a || !b || a.floor === b.floor) continue;

    const lowerId = a.floor < b.floor ? edge.a : edge.b;
    const rect = rectById.get(lowerId);
    if (!rect) continue;

    const [rx0, rz0, rx1, rz1] = rect;
    const inset = Math.min(1, (rx1 - rx0) / 4, (rz1 - rz0) / 4);
    shafts.push({
      id: edge.id,
      x0: rx0 + inset,
      x1: rx1 - inset,
      z0: rz0 + inset,
      z1: rz1 - inset,
      baseY: Math.min(a.floor, b.floor) * graph.floorHeight,
      riseY: Math.abs(a.floor - b.floor) * graph.floorHeight,
    });
  }

  return shafts;
}

export interface WallSegment {
  id: string;
  center: [number, number, number];
  size: [number, number, number]; // width(x), height(y), depth(z)
}

export interface DoorMesh {
  id: string;
  center: [number, number, number];
  size: [number, number, number];
  axis: "x" | "z"; // the axis the door panel swings across
  edgeId: string;
}

export interface FloorSlab {
  id: string;
  center: [number, number, number];
  size: [number, number, number];
}

export interface StairStep {
  id: string;
  center: [number, number, number];
  size: [number, number, number];
}

type Side = "south" | "north" | "west" | "east";

interface DoorOnSide {
  side: Side;
  coord: number; // position along the wall's running axis
  edgeId: string;
  pos: [number, number, number];
}

interface OpenSide {
  side: Side;
}

function findDoorsAndOpenings(graph: BuildingGraph, room: RoomDef): { doors: DoorOnSide[]; opens: Side[] } {
  const [x0, z0, x1, z1] = room.rect;
  const tol = 0.6;
  const doors: DoorOnSide[] = [];
  const opens: Side[] = [];

  for (const edge of graph.neighbors(room.id)) {
    if (edge.type === "door" && edge.doorPos) {
      const [dx, , dz] = edge.doorPos;
      if (Math.abs(dz - z0) < tol) doors.push({ side: "south", coord: dx, edgeId: edge.id, pos: edge.doorPos });
      else if (Math.abs(dz - z1) < tol) doors.push({ side: "north", coord: dx, edgeId: edge.id, pos: edge.doorPos });
      else if (Math.abs(dx - x0) < tol) doors.push({ side: "west", coord: dz, edgeId: edge.id, pos: edge.doorPos });
      else if (Math.abs(dx - x1) < tol) doors.push({ side: "east", coord: dz, edgeId: edge.id, pos: edge.doorPos });
    } else if (edge.type === "open") {
      // Open structural connection (e.g. a stair landing) - determine which
      // side faces the other node and leave that side fully open.
      const other = graph.nodes.get(graph.other(edge, room.id));
      if (!other) continue;
      if (Math.abs(other.pos[2] - z0) < 3) opens.push("south");
      else if (Math.abs(other.pos[2] - z1) < 3) opens.push("north");
      else if (Math.abs(other.pos[0] - x0) < 3) opens.push("west");
      else if (Math.abs(other.pos[0] - x1) < 3) opens.push("east");
    }
  }
  return { doors, opens };
}

function wallsForSide(
  roomId: string,
  side: Side,
  rect: [number, number, number, number],
  floorY: number,
  door: DoorOnSide | undefined,
  open: boolean,
): { walls: WallSegment[]; door?: DoorMesh } {
  const [x0, z0, x1, z1] = rect;
  const y = floorY + WALL_HEIGHT / 2;
  const walls: WallSegment[] = [];
  if (open) return { walls };

  const horizontal = side === "south" || side === "north";
  const z = side === "south" ? z0 : side === "north" ? z1 : undefined;
  const x = side === "west" ? x0 : side === "east" ? x1 : undefined;

  if (horizontal) {
    const length = x1 - x0;
    if (!door) {
      walls.push({ id: `${roomId}-${side}`, center: [(x0 + x1) / 2, y, z!], size: [length, WALL_HEIGHT, WALL_THICK] });
      return { walls };
    }
    const gapCenter = door.coord;
    const leftLen = Math.max(0, gapCenter - DOOR_WIDTH / 2 - x0);
    const rightLen = Math.max(0, x1 - (gapCenter + DOOR_WIDTH / 2));
    if (leftLen > 0.05) walls.push({ id: `${roomId}-${side}-a`, center: [x0 + leftLen / 2, y, z!], size: [leftLen, WALL_HEIGHT, WALL_THICK] });
    if (rightLen > 0.05) walls.push({ id: `${roomId}-${side}-b`, center: [x1 - rightLen / 2, y, z!], size: [rightLen, WALL_HEIGHT, WALL_THICK] });
    return {
      walls,
      door: {
        id: `${roomId}-${side}-door`,
        center: [gapCenter, floorY + DOOR_HEIGHT / 2, z!],
        size: [DOOR_WIDTH, DOOR_HEIGHT, WALL_THICK],
        axis: "x",
        edgeId: door.edgeId,
      },
    };
  } else {
    const length = z1 - z0;
    if (!door) {
      walls.push({ id: `${roomId}-${side}`, center: [x!, y, (z0 + z1) / 2], size: [WALL_THICK, WALL_HEIGHT, length] });
      return { walls };
    }
    const gapCenter = door.coord;
    const nearLen = Math.max(0, gapCenter - DOOR_WIDTH / 2 - z0);
    const farLen = Math.max(0, z1 - (gapCenter + DOOR_WIDTH / 2));
    if (nearLen > 0.05) walls.push({ id: `${roomId}-${side}-a`, center: [x!, y, z0 + nearLen / 2], size: [WALL_THICK, WALL_HEIGHT, nearLen] });
    if (farLen > 0.05) walls.push({ id: `${roomId}-${side}-b`, center: [x!, y, z1 - farLen / 2], size: [WALL_THICK, WALL_HEIGHT, farLen] });
    return {
      walls,
      door: {
        id: `${roomId}-${side}-door`,
        center: [x!, floorY + DOOR_HEIGHT / 2, gapCenter],
        size: [WALL_THICK, DOOR_HEIGHT, DOOR_WIDTH],
        axis: "z",
        edgeId: door.edgeId,
      },
    };
  }
}

export interface BuildingGeometry {
  walls: WallSegment[];
  doors: DoorMesh[];
  roomFloors: FloorSlab[];
  corridorFloors: FloorSlab[];
  ceilings: FloorSlab[];
  stairSteps: StairStep[];
}

export function buildGeometry(graph: BuildingGraph): BuildingGeometry {
  const walls: WallSegment[] = [];
  const doors: DoorMesh[] = [];
  const roomFloors: FloorSlab[] = [];
  const corridorFloors: FloorSlab[] = [];
  const ceilings: FloorSlab[] = [];

  for (const room of graph.rooms) {
    const floorY = room.floor * graph.floorHeight;
    const { doors: doorList, opens } = findDoorsAndOpenings(graph, room);
    const [x0, z0, x1, z1] = room.rect;

    roomFloors.push({
      id: `room-floor-${room.id}`,
      center: [(x0 + x1) / 2, floorY, (z0 + z1) / 2],
      size: [x1 - x0, 0.1, z1 - z0],
    });
    if (graph.nodes.get(room.id)?.type !== "stair") {
      ceilings.push({
        id: `room-ceiling-${room.id}`,
        center: [(x0 + x1) / 2, floorY + WALL_HEIGHT, (z0 + z1) / 2],
        size: [x1 - x0, 0.1, z1 - z0],
      });
    }

    for (const side of ["south", "north", "west", "east"] as Side[]) {
      const door = doorList.find((d) => d.side === side);
      const open = opens.includes(side);
      const result = wallsForSide(room.id, side, room.rect, floorY, door, open);
      walls.push(...result.walls);
      if (result.door) doors.push(result.door);
    }
  }

  for (const corridor of graph.corridors) {
    const floorY = corridor.floor * graph.floorHeight;
    const [x0, z0, x1, z1] = corridor.rect;
    corridorFloors.push({
      id: `corridor-floor-${corridor.id}`,
      center: [(x0 + x1) / 2, floorY, (z0 + z1) / 2],
      size: [x1 - x0, 0.1, z1 - z0],
    });
    ceilings.push({
      id: `corridor-ceiling-${corridor.id}`,
      center: [(x0 + x1) / 2, floorY + WALL_HEIGHT, (z0 + z1) / 2],
      size: [x1 - x0, 0.1, z1 - z0],
    });

    const y = floorY + WALL_HEIGHT / 2;
    walls.push({ id: `${corridor.id}-west-cap`, center: [x0, y, (z0 + z1) / 2], size: [WALL_THICK, WALL_HEIGHT, z1 - z0] });
    walls.push({ id: `${corridor.id}-east-cap`, center: [x1, y, (z0 + z1) / 2], size: [WALL_THICK, WALL_HEIGHT, z1 - z0] });
  }

  // Staircases: a straight run of ascending step-boxes within each stair
  // shaft's footprint, rising its full floor-to-floor height.
  const stairSteps: StairStep[] = [];
  const stepCount = 16;
  for (const shaft of computeStairShafts(graph)) {
    const riser = shaft.riseY / stepCount;
    const stepDepth = (shaft.z1 - shaft.z0) / stepCount;
    for (let i = 0; i < stepCount; i++) {
      const z = shaft.z0 + stepDepth * (i + 0.5);
      const height = riser * (i + 1);
      stairSteps.push({
        id: `stair-step-${shaft.id}-${i}`,
        center: [(shaft.x0 + shaft.x1) / 2, shaft.baseY + height / 2, z],
        size: [shaft.x1 - shaft.x0, height, stepDepth],
      });
    }
  }

  return { walls, doors, roomFloors, corridorFloors, ceilings, stairSteps };
}
