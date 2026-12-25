import type { Wallpaper } from './textures';

/**
 * The house as data. World axes: +x east, +z south, +y up.
 * Room rectangles run to wall centre-lines; HALF_WALL is taken off each side.
 */
export const HALF_WALL = 0.07;
export const UP = 3;
export const HOUSE = { x0: 0, x1: 14, z0: 0, z1: 10 };

/** Stairs run from the west landing down towards the east, along the north wall of the entry hall. */
export const STAIRS = { x0: 1.2, x1: 4.98, z0: 5.8, z1: 6.9, steps: 14, rise: UP };

export type WallSide = 'n' | 's' | 'e' | 'w';
export type RoomId =
  | 'kid' | 'bath' | 'sibling' | 'hall' | 'parents'
  | 'living' | 'dining' | 'kitchen' | 'passage' | 'laundry' | 'study' | 'entry';
export type FloorKind = 'wood' | 'tile' | 'carpet';

export interface Opening {
  id: string;
  /** `void` is a missing piece of wall, with no frame. */
  kind: 'door' | 'arch' | 'window' | 'void';
  wall: WallSide;
  /** Centre along the wall, in world x (n/s walls) or world z (e/w walls). */
  at: number;
  width: number;
  /** Bottom and top, measured from the room's floor. */
  bottom: number;
  top: number;
  /** Panes across and up, for windows. */
  panes?: [number, number];
}

export interface RoomDef {
  id: RoomId;
  name: string;
  x0: number; x1: number;
  z0: number; z1: number;
  floorY: number;
  height: number;
  colors: { upper: number; lower: number; trim: number; ceiling: number; floor: number; floor2?: number };
  paper: Wallpaper;
  floor: FloorKind;
  wainscot: number;
  openings: Opening[];
}

export interface DoorDef {
  id: string;
  /** 'x' if the doorway runs along x (a wall between north and south rooms). */
  axis: 'x' | 'z';
  /** Position of the wall line. */
  line: number;
  at: number;
  width: number;
  top: number;
  floorY: number;
  /** North or west room first. */
  rooms: [RoomId, RoomId];
  kind: 'door' | 'arch';
  /** Which end carries the hinges, and which room the door swings into. */
  hinge?: -1 | 1;
  into?: 0 | 1;
  locked?: boolean;
}

const door = (d: Omit<DoorDef, 'top' | 'kind'> & Partial<DoorDef>): DoorDef => ({ top: 2.04, kind: 'door', ...d });

export const DOORS: DoorDef[] = [
  door({ id: 'kid-hall', axis: 'x', line: 4.2, at: 3.0, width: 0.84, floorY: UP, rooms: ['kid', 'hall'], hinge: 1, into: 0 }),
  door({ id: 'kid-bath', axis: 'z', line: 4.8, at: 2.9, width: 0.78, floorY: UP, rooms: ['kid', 'bath'], hinge: 1, into: 1 }),
  door({ id: 'bath-hall', axis: 'x', line: 4.2, at: 6.1, width: 0.78, floorY: UP, rooms: ['bath', 'hall'], hinge: -1, into: 0 }),
  door({ id: 'bath-sibling', axis: 'z', line: 7.4, at: 2.9, width: 0.78, floorY: UP, rooms: ['bath', 'sibling'], hinge: 1, into: 1 }),
  door({ id: 'sibling-hall', axis: 'x', line: 4.2, at: 10.4, width: 0.84, floorY: UP, rooms: ['sibling', 'hall'], hinge: -1, into: 0 }),
  door({ id: 'parents-hall', axis: 'x', line: 5.8, at: 9.2, width: 0.84, floorY: UP, rooms: ['hall', 'parents'], hinge: -1, into: 1 }),
  door({ id: 'living-entry', kind: 'arch', axis: 'x', line: 5.8, at: 5.55, width: 0.96, top: 2.2, floorY: 0, rooms: ['living', 'entry'] }),
  door({ id: 'living-dining', kind: 'arch', axis: 'z', line: 6.2, at: 2.1, width: 1.5, top: 2.25, floorY: 0, rooms: ['living', 'dining'] }),
  door({ id: 'dining-kitchen', axis: 'z', line: 9.8, at: 2.1, width: 0.84, floorY: 0, rooms: ['dining', 'kitchen'], hinge: -1, into: 0 }),
  door({ id: 'dining-passage', axis: 'x', line: 4.2, at: 8.0, width: 0.84, floorY: 0, rooms: ['dining', 'passage'], hinge: 1, into: 0 }),
  door({ id: 'kitchen-laundry', axis: 'x', line: 4.2, at: 12.6, width: 0.84, floorY: 0, rooms: ['kitchen', 'laundry'], hinge: 1, into: 1 }),
  door({ id: 'passage-laundry', axis: 'z', line: 11, at: 5.0, width: 0.84, floorY: 0, rooms: ['passage', 'laundry'], hinge: 1, into: 1 }),
  door({ id: 'entry-passage', kind: 'arch', axis: 'x', line: 5.8, at: 6.9, width: 1.0, top: 2.2, floorY: 0, rooms: ['passage', 'entry'] }),
  door({ id: 'study-entry', axis: 'z', line: 7.6, at: 8.0, width: 0.84, floorY: 0, rooms: ['entry', 'study'], hinge: -1, into: 1, locked: true }),
  door({ id: 'study-laundry', axis: 'z', line: 11, at: 8.4, width: 0.8, floorY: 0, rooms: ['study', 'laundry'], hinge: 1, into: 0, locked: true }),
];

const win = (id: string, wall: WallSide, at: number, width: number, bottom: number, top: number, panes: [number, number]): Opening =>
  ({ id, kind: 'window', wall, at, width, bottom, top, panes });

const TRIM = 0xf0e8d6;
type Base = Omit<RoomDef, 'openings'> & { windows: Opening[] };
const ROOM_DATA: Base[] = [
  {
    id: 'kid', name: 'Your bedroom', x0: 0, x1: 4.8, z0: 0, z1: 4.2, floorY: UP, height: 2.6, paper: 'stars', floor: 'wood', wainscot: 0.82,
    colors: { upper: 0x7f9dbf, lower: 0xd9d2c0, trim: TRIM, ceiling: 0xc3c8d4, floor: 0xa9744a },
    windows: [win('kid-west', 'w', 2.2, 1.5, 0.78, 2.16, [3, 2]), win('kid-north', 'n', 0.85, 0.9, 1.02, 2.16, [2, 2])],
  },
  {
    id: 'bath', name: 'Bathroom', x0: 4.8, x1: 7.4, z0: 0, z1: 4.2, floorY: UP, height: 2.6, paper: 'dots', floor: 'tile', wainscot: 1.15,
    colors: { upper: 0x8fb5ae, lower: 0xe6ebe6, trim: TRIM, ceiling: 0xcfd6d6, floor: 0xe8e6de, floor2: 0x3f5a66 },
    windows: [win('bath-north', 'n', 6.1, 0.8, 1.2, 2.1, [2, 2])],
  },
  {
    id: 'sibling', name: "Ellie's room", x0: 7.4, x1: 14, z0: 0, z1: 4.2, floorY: UP, height: 2.6, paper: 'leaves', floor: 'carpet', wainscot: 0.7,
    colors: { upper: 0xb58fa8, lower: 0xe3d8d2, trim: TRIM, ceiling: 0xd0c8d0, floor: 0x7d6a8c },
    windows: [win('sibling-north', 'n', 10.6, 1.4, 0.85, 2.14, [3, 2])],
  },
  {
    id: 'hall', name: 'Upstairs hall', x0: 0, x1: 14, z0: 4.2, z1: 5.8, floorY: UP, height: 2.6, paper: 'stripes', floor: 'wood', wainscot: 0.9,
    colors: { upper: 0x9aa58c, lower: 0xd8cfb8, trim: TRIM, ceiling: 0xc8c6bc, floor: 0x8f5f3c },
    windows: [win('hall-west', 'w', 5.0, 0.8, 0.7, 2.14, [2, 3])],
  },
  {
    id: 'parents', name: "Mom and Dad's room", x0: 7.6, x1: 14, z0: 5.8, z1: 10, floorY: UP, height: 2.6, paper: 'damask', floor: 'carpet', wainscot: 0.8,
    colors: { upper: 0x7c8f9c, lower: 0xcfc8ba, trim: TRIM, ceiling: 0xc6c6c6, floor: 0x5f7480 },
    windows: [win('parents-south', 's', 11.4, 1.5, 0.8, 2.14, [3, 2])],
  },
  {
    id: 'living', name: 'Living room', x0: 0, x1: 6.2, z0: 0, z1: 5.8, floorY: 0, height: 2.7, paper: 'damask', floor: 'wood', wainscot: 0.85,
    colors: { upper: 0x7f3f3c, lower: 0xd9cdb4, trim: TRIM, ceiling: 0xc9bfae, floor: 0x9a6238 },
    windows: [win('living-west', 'w', 1.25, 1.1, 0.55, 2.2, [2, 3]), win('living-north-a', 'n', 2.5, 1.2, 0.55, 2.2, [2, 3]), win('living-north-b', 'n', 4.6, 1.2, 0.55, 2.2, [2, 3])],
  },
  {
    id: 'dining', name: 'Dining room', x0: 6.2, x1: 9.8, z0: 0, z1: 4.2, floorY: 0, height: 2.7, paper: 'stripes', floor: 'wood', wainscot: 0.95,
    colors: { upper: 0x3f6455, lower: 0xd8d0bc, trim: TRIM, ceiling: 0xc6c4b6, floor: 0x8d5a36 },
    windows: [win('dining-north', 'n', 8.0, 1.5, 0.7, 2.2, [3, 2])],
  },
  {
    id: 'kitchen', name: 'Kitchen', x0: 9.8, x1: 14, z0: 0, z1: 4.2, floorY: 0, height: 2.7, paper: 'plain', floor: 'tile', wainscot: 1.0,
    colors: { upper: 0xd9c48f, lower: 0xe9e2cf, trim: TRIM, ceiling: 0xd6d0c0, floor: 0xe6dcc6, floor2: 0x9c4a3a },
    windows: [win('kitchen-north', 'n', 11.7, 1.2, 1.12, 2.1, [3, 2])],
  },
  {
    id: 'passage', name: 'Passage', x0: 6.2, x1: 11, z0: 4.2, z1: 5.8, floorY: 0, height: 2.7, paper: 'stripes', floor: 'wood', wainscot: 0.9,
    colors: { upper: 0x9aa58c, lower: 0xd8cfb8, trim: TRIM, ceiling: 0xc2bfb2, floor: 0x85573a },
    windows: [],
  },
  {
    id: 'laundry', name: 'Laundry room', x0: 11, x1: 14, z0: 4.2, z1: 10, floorY: 0, height: 2.7, paper: 'plain', floor: 'tile', wainscot: 0.9,
    colors: { upper: 0x9fb4bd, lower: 0xdbe0dd, trim: TRIM, ceiling: 0xc4cacb, floor: 0xb9c2c0, floor2: 0x8d9ba0 },
    windows: [win('laundry-east', 'e', 7.0, 0.9, 1.35, 2.15, [2, 2])],
  },
  {
    id: 'study', name: 'Study', x0: 7.6, x1: 11, z0: 5.8, z1: 10, floorY: 0, height: 2.7, paper: 'damask', floor: 'carpet', wainscot: 1.0,
    colors: { upper: 0x47543f, lower: 0x6d4830, trim: 0x7d5538, ceiling: 0xb5ab98, floor: 0x6c3a35 },
    windows: [win('study-south', 's', 9.3, 1.2, 0.8, 2.15, [2, 2])],
  },
  {
    id: 'entry', name: 'Entry hall', x0: 0, x1: 7.6, z0: 5.8, z1: 10, floorY: 0, height: 5.6, paper: 'stripes', floor: 'wood', wainscot: 0.95,
    colors: { upper: 0x9aa58c, lower: 0xd8cfb8, trim: TRIM, ceiling: 0xc8c6bc, floor: 0x8f5f3c },
    windows: [win('entry-west', 'w', 8.45, 1.1, 0.8, 2.3, [2, 3]), win('entry-west-high', 'w', 8.45, 1.1, 3.3, 5.0, [2, 3]), win('entry-south', 's', 2.2, 1.1, 0.8, 2.3, [2, 3]), win('front-left', 's', 3.72, 0.3, 0.3, 2.04, [1, 4]), win('front-right', 's', 5.28, 0.3, 0.3, 2.04, [1, 4])],
  },
];

/** Every doorway is declared once and becomes an opening in both rooms it joins. */
function doorOpenings(id: RoomId): Opening[] {
  return DOORS.flatMap((d) => {
    const i = d.rooms.indexOf(id);
    if (i < 0) return [];
    const wall: WallSide = d.axis === 'x' ? (i === 0 ? 's' : 'n') : i === 0 ? 'e' : 'w';
    return [{ id: d.id, kind: d.kind, wall, at: d.at, width: d.width, bottom: 0, top: d.top }];
  });
}

export const ROOMS: RoomDef[] = ROOM_DATA.map(({ windows, ...r }) => ({ ...r, openings: [...windows, ...doorOpenings(r.id)] }));
export const room = (id: RoomId) => ROOMS.find((r) => r.id === id)!;

// The upstairs hall is a gallery that looks down into the entry hall.
const galleryAt = 3.8, galleryWidth = 7.46;
room('hall').openings.push({ id: 'gallery', kind: 'void', wall: 's', at: galleryAt, width: galleryWidth, bottom: 0, top: 2.6 });
room('entry').openings.push({ id: 'gallery', kind: 'void', wall: 'n', at: galleryAt, width: galleryWidth, bottom: UP, top: 5.6 });
