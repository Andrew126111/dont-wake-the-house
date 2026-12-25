import * as THREE from 'three';

export const SLOTS = 5;
/** The last slot is reserved for light spilling in through an open door. */
export const SPILL_SLOT = 4;

/** A lamp that only ever lights its own room, so nothing leaks through walls. */
export class RoomLight {
  /** Multiplier for switches and flicker. */
  power = 1;
  on = true;
  /** Smoothed on/off. */
  level = 1;
  flicker: ((t: number) => number) | null = null;
  bulbs: { mesh: THREE.Mesh; color: THREE.Color }[] = [];
  readonly color: THREE.Color;

  constructor(readonly pos: THREE.Vector3, color: number, public intensity: number, public range: number) {
    this.color = new THREE.Color(color);
  }

  startOff() {
    this.on = false;
    this.level = 0;
    return this;
  }

  get output() {
    return this.intensity * this.power * this.level;
  }

  update(dt: number, time: number) {
    this.level += ((this.on ? 1 : 0) - this.level) * (1 - Math.exp(-dt * 14));
    if (this.level < 0.003 && !this.on) this.level = 0;
    if (this.flicker) this.power = this.flicker(time);
    for (const b of this.bulbs) (b.mesh.material as THREE.MeshBasicMaterial).color.copy(b.color).multiplyScalar(0.04 + 0.96 * this.level * this.power);
  }
}

/** Up to five lights, handed to every material in one room as plain uniforms. */
export class LightSet {
  readonly uRLPos = { value: Array.from({ length: SLOTS }, () => new THREE.Vector4(0, 0, 0, 1)) };
  readonly uRLCol = { value: Array.from({ length: SLOTS }, () => new THREE.Vector3()) };
  readonly lights: RoomLight[] = [];
  readonly spill = new RoomLight(new THREE.Vector3(), 0xffffff, 0, 5);

  add(l: RoomLight) {
    if (this.lights.length >= SPILL_SLOT) throw new Error('A room can have at most four lights');
    this.lights.push(l);
    return l;
  }

  private write(i: number, l: RoomLight) {
    const k = l.output;
    this.uRLPos.value[i].set(l.pos.x, l.pos.y, l.pos.z, l.range);
    this.uRLCol.value[i].set(l.color.r * k, l.color.g * k, l.color.b * k);
  }

  sync() {
    this.lights.forEach((l, i) => this.write(i, l));
    this.write(SPILL_SLOT, this.spill);
  }

  copy(o: LightSet) {
    for (let i = 0; i < SLOTS; i++) {
      this.uRLPos.value[i].copy(o.uRLPos.value[i]);
      this.uRLCol.value[i].copy(o.uRLCol.value[i]);
    }
  }

  /** Light arriving at a point, ignoring shadows. Used to decide how visible the player is. */
  brightnessAt(p: THREE.Vector3) {
    let sum = 0;
    for (let i = 0; i < SLOTS; i++) {
      const q = this.uRLPos.value[i], c = this.uRLCol.value[i];
      const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
      const w = Math.max(0, 1 - (d / q.w) ** 4);
      sum += ((c.x * 0.3 + c.y * 0.55 + c.z * 0.15) * w * w) / (d * d + 0.3);
    }
    return sum;
  }
}

const FRAGMENT = /* glsl */ `
#include <lights_fragment_begin>
{
  IncidentLight rl;
  rl.visible = true;
  for (int i = 0; i < ${SLOTS}; i++) {
    vec3 c = uRLCol[i];
    #ifdef USE_VIS
      if (i < 4) c *= vVis[i];
    #endif
    if (c.r + c.g + c.b < 0.002) continue;
    vec3 l = (viewMatrix * vec4(uRLPos[i].xyz, 1.0)).xyz - geometryPosition;
    float d = length(l);
    float w = d / uRLPos[i].w;
    if (w >= 1.0) continue;
    w = 1.0 - w * w * w * w;
    rl.direction = l / d;
    rl.color = c * w * w / (d * d + 0.05);
    RE_Direct(rl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
}`;

/** Standard material that also receives its room's lights. `vis` geometry carries baked lamp shadows. */
export function litMaterial(params: THREE.MeshStandardMaterialParameters, set: LightSet, vis: boolean) {
  const m = new THREE.MeshStandardMaterial(params);
  if (vis) m.defines = { ...m.defines, USE_VIS: '' };
  m.onBeforeCompile = (s) => {
    s.uniforms.uRLPos = set.uRLPos;
    s.uniforms.uRLCol = set.uRLCol;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n#ifdef USE_VIS\nattribute vec4 vis; varying vec4 vVis;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_VIS\nvVis = vis;\n#endif');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec4 uRLPos[${SLOTS}]; uniform vec3 uRLCol[${SLOTS}];\n#ifdef USE_VIS\nvarying vec4 vVis;\n#endif`)
      .replace('#include <lights_fragment_begin>', FRAGMENT);
  };
  m.customProgramCacheKey = () => (vis ? 'room-vis' : 'room');
  return m;
}
