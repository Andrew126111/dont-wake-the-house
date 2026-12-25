/**
 * The house as data. World axes: +x east, +z south, +y up.
 * Room rectangles run to wall centre-lines; HALF_WALL is taken off each side.
 */
export const HALF_WALL = 0.07;
export const UPSTAIRS_Y = 3;

export type WallSide = 'n' | 's' | 'e' | 'w';

export interface Opening {
  id: string;
  kind: 'door' | 'window';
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
  id: string;
  name: string;
  x0: number; x1: number;
  z0: number; z1: number;
  floorY: number;
  height: number;
  colors: { upper: number; lower: number; trim: number; ceiling: number; floor: number };
  wainscot: number;
  openings: Opening[];
}

export const KID_BEDROOM: RoomDef = {
  id: 'kid', name: 'Your bedroom',
  x0: 0, x1: 4.8, z0: 0, z1: 4.2, floorY: UPSTAIRS_Y, height: 2.6,
  colors: { upper: 0x7f9dbf, lower: 0xd9d2c0, trim: 0xf0e8d6, ceiling: 0xc3c8d4, floor: 0xa9744a },
  wainscot: 0.82,
  openings: [
    { id: 'kid-west', kind: 'window', wall: 'w', at: 2.2, width: 1.5, bottom: 0.78, top: 2.16, panes: [3, 2] },
    { id: 'kid-north', kind: 'window', wall: 'n', at: 0.85, width: 0.9, bottom: 1.02, top: 2.16, panes: [2, 2] },
    { id: 'kid-hall', kind: 'door', wall: 's', at: 3.0, width: 0.84, bottom: 0, top: 2.04 },
    { id: 'kid-bath', kind: 'door', wall: 'e', at: 2.9, width: 0.76, bottom: 0, top: 2.04 },
  ],
};

export const ROOMS: RoomDef[] = [KID_BEDROOM];
