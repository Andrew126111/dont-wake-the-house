import type { Kit } from '../Kit';
import { lightSwitch } from '../furniture/common';
import { Curtain, curtainRod, Drapes, windowFittings } from '../furniture/fittings';
import { HALF_WALL as T, type WallSide } from '../layout';
import type { RoomLight } from '../lights';
import { wallFrame } from '../RoomShell';

/** Fits every window in the room: glazing, snow, and either short curtains or full drapes. */
export function dressWindows(kit: Kit, style: Record<string, { short?: number; drapes?: number; width?: number }>) {
  const r = kit.room.def;
  for (const o of r.openings) {
    if (o.kind !== 'window') continue;
    windowFittings(kit, r, o);
    const s = style[o.id];
    if (s?.drapes !== undefined) new Drapes(kit, r, o, s.drapes);
    if (s?.short !== undefined) {
      curtainRod(kit, r, o);
      for (const side of [-1, 1] as const) new Curtain(kit, r, o, side, s.short, s.width ?? 0.3);
    }
  }
}

/** Cold light spilling in from the sky near a window. */
export function skySpill(kit: Kit, id: string, intensity: number, range = 6.5) {
  const r = kit.room.def, o = r.openings.find((w) => w.id === id)!;
  const p = wallFrame(r, o.wall).point(o.at, (o.bottom + o.top) / 2 + 0.2, -0.5);
  return kit.at(0, 0).light(p.x, p.y - r.floorY, p.z, 0x7ba0f0, intensity, range);
}

/** A kit standing against a wall and facing into the room. */
export function against(kit: Kit, side: WallSide, along: number, out = 0, y = 0): Kit {
  const r = kit.room.def;
  if (side === 'n') return kit.at(along, r.z0 + T + out, 0, y);
  if (side === 's') return kit.at(along, r.z1 - T - out, Math.PI, y);
  if (side === 'w') return kit.at(r.x0 + T + out, along, Math.PI / 2, y);
  return kit.at(r.x1 - T - out, along, -Math.PI / 2, y);
}

export const switchOn = (kit: Kit, side: WallSide, along: number, light: RoomLight) => lightSwitch(against(kit, side, along, 0.004), light);
