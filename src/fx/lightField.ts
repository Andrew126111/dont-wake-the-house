import * as THREE from 'three';
import { CONFIG } from '../config';
import { HALF_WALL, type RoomDef } from '../house/layout';

const MAX_WINDOWS = 4;

/**
 * Where moonbeams and the flashlight beam are in the air. Shared by the volumetric pass and the dust,
 * so motes light up exactly where the beams are drawn.
 */
export const lightField = {
  uMoonDir: { value: new THREE.Vector3(...CONFIG.light.moonDir).normalize() },
  uMoonTint: { value: new THREE.Color(CONFIG.light.moonColor) },
  uWinCount: { value: 0 },
  /** xyz: window centre, w: 0 if it faces along x, 1 if along z. */
  uWinPos: { value: Array.from({ length: MAX_WINDOWS }, () => new THREE.Vector4()) },
  /** x: half width, y: half height, zw: pane counts. */
  uWinSize: { value: Array.from({ length: MAX_WINDOWS }, () => new THREE.Vector4()) },
  uRoomMin: { value: Array.from({ length: MAX_WINDOWS }, () => new THREE.Vector3()) },
  uRoomMax: { value: Array.from({ length: MAX_WINDOWS }, () => new THREE.Vector3()) },
  /** Beam 0 is the player's, beam 1 belongs to whichever grown-up is up. */
  uFlashPos: { value: [new THREE.Vector3(), new THREE.Vector3()] },
  uFlashDir: { value: [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -1)] },
  uFlashTint: { value: new THREE.Color(CONFIG.flashlight.color) },
  /** Brightness, and how far the beam gets before hitting a wall. */
  uFlashPower: { value: [new THREE.Vector2(0, 20), new THREE.Vector2(0, 20)] },
};

/** Pick the nearest windows that moonlight can actually enter. */
export function setMoonWindows(rooms: RoomDef[], eye: THREE.Vector3, open: Map<string, number>) {
  const dir = lightField.uMoonDir.value;
  let n = 0;
  const near = rooms.flatMap((r) => r.openings.map((o) => ({ r, o, d: Math.hypot((r.x0 + r.x1) / 2 - eye.x, (r.floorY - eye.y + 1) * 1.5, (r.z0 + r.z1) / 2 - eye.z) })));
  near.sort((a, b) => a.d - b.d);
  for (const { r, o } of near) {
    if (o.kind !== 'window' || n >= MAX_WINDOWS) continue;
      const gap = open.get(o.id) ?? 1;
      if (gap < 0.05) continue;
      const alongX = o.wall === 'n' || o.wall === 's';
      const entering = { n: dir.z, s: -dir.z, w: dir.x, e: -dir.x }[o.wall];
      if (entering < 0.1) continue;
      const plane = { n: r.z0, s: r.z1, w: r.x0, e: r.x1 }[o.wall];
      const y = r.floorY + (o.bottom + o.top) / 2;
      lightField.uWinPos.value[n].set(alongX ? o.at : plane, y, alongX ? plane : o.at, alongX ? 1 : 0);
      lightField.uWinSize.value[n].set((o.width / 2) * gap, (o.top - o.bottom) / 2, ...(o.panes ?? [1, 1]));
      lightField.uRoomMin.value[n].set(r.x0 + HALF_WALL, r.floorY, r.z0 + HALF_WALL);
      lightField.uRoomMax.value[n].set(r.x1 - HALF_WALL, r.floorY + r.height, r.z1 - HALF_WALL);
      n++;
    }
  lightField.uWinCount.value = n;
}

const cosOuter = Math.cos(CONFIG.flashlight.angle).toFixed(4);
const cosInner = Math.cos(CONFIG.flashlight.angle * 0.35).toFixed(4);

export const LIGHT_FIELD_GLSL = /* glsl */ `
uniform vec3 uMoonDir, uMoonTint, uFlashPos[2], uFlashDir[2], uFlashTint;
uniform vec2 uFlashPower[2];
uniform int uWinCount;
uniform vec4 uWinPos[${MAX_WINDOWS}], uWinSize[${MAX_WINDOWS}];
uniform vec3 uRoomMin[${MAX_WINDOWS}], uRoomMax[${MAX_WINDOWS}];

float moonShaft(vec3 p) {
  float sum = 0.0;
  for (int i = 0; i < ${MAX_WINDOWS}; i++) {
    if (i >= uWinCount) break;
    if (any(lessThan(p, uRoomMin[i])) || any(greaterThan(p, uRoomMax[i]))) continue;
    vec4 w = uWinPos[i], s = uWinSize[i];
    // Walk back along the moonlight to the window plane and see whether we pass through glass.
    float t = w.w < 0.5 ? (p.x - w.x) / uMoonDir.x : (p.z - w.z) / uMoonDir.z;
    if (t < 0.0) continue;
    vec3 q = p - uMoonDir * t - w.xyz;
    vec2 uv = vec2(w.w < 0.5 ? q.z : q.x, q.y) / s.xy;
    vec2 edge = smoothstep(1.0, 0.86, abs(uv));
    vec2 cell = abs(fract((uv * 0.5 + 0.5) * s.zw) - 0.5) * 2.0;
    vec2 bars = smoothstep(1.0, 0.8, cell);
    sum += edge.x * edge.y * mix(0.35, 1.0, bars.x * bars.y) * exp(-t * 0.22);
  }
  return sum;
}

float flashBeam(vec3 p) {
  float sum = 0.0;
  for (int i = 0; i < 2; i++) {
    if (uFlashPower[i].x <= 0.0) continue;
    vec3 v = p - uFlashPos[i];
    float d = length(v);
    float cone = smoothstep(${cosOuter}, ${cosInner}, dot(v / max(d, 1e-4), uFlashDir[i]));
    sum += uFlashPower[i].x * cone * smoothstep(0.05, 0.5, d) * smoothstep(uFlashPower[i].y + 0.2, uFlashPower[i].y - 0.2, d) / (0.5 + d * d * 0.55);
  }
  return sum;
}
`;
