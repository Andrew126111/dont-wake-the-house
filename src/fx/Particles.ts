import * as THREE from 'three';
import { CONFIG } from '../config';
import { makeRng } from '../core/math';
import { LIGHT_FIELD_GLSL, lightField } from './lightField';

function randomPoints(count: number, seed: number) {
  const rnd = makeRng(seed);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from({ length: count * 3 }, rnd), 3));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(Float32Array.from({ length: count }, rnd), 1));
  return g;
}

/** Motes that wrap around the camera and only show up where a beam hits them. */
export class Dust {
  readonly object: THREE.Points;
  private u = { uTime: { value: 0 }, uScale: { value: 1 } };

  constructor() {
    const size = 5;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...lightField, ...this.u },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float uTime, uScale;
        varying vec3 vCol;
        ${LIGHT_FIELD_GLSL}
        void main() {
          vec3 p = position * ${size.toFixed(1)};
          float t = uTime * (0.4 + seed * 0.6);
          p += vec3(sin(t * 0.31 + seed * 40.0), sin(t * 0.23 + seed * 70.0) - t * 0.025, cos(t * 0.27 + seed * 90.0)) * 0.35;
          p = mod(p - cameraPosition, ${size.toFixed(1)}) - ${(size / 2).toFixed(1)} + cameraPosition;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float d = -mv.z;
          float twinkle = 0.55 + 0.45 * sin(t * 1.7 + seed * 100.0);
          vCol = (uMoonTint * moonShaft(p) * 0.5 + uFlashTint * flashBeam(p) * 1.1) * twinkle
            * smoothstep(0.12, 0.5, d) * smoothstep(${(size / 2).toFixed(1)}, 1.6, d);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((0.6 + seed) * 0.0052 * uScale / max(d, 0.1), 1.0, 7.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCol;
        void main() { gl_FragColor = vec4(vCol * smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5)), 1.0); }`,
    });
    this.object = new THREE.Points(randomPoints(CONFIG.fx.dust, 3), mat);
    this.object.frustumCulled = false;
  }

  update(time: number, viewportHeight: number) {
    this.u.uTime.value = time;
    this.u.uScale.value = viewportHeight;
  }
}

/** Snowfall around the camera, hidden inside the walls of the house. */
export class Snow {
  readonly object: THREE.Points;
  private u = { uTime: { value: 0 }, uScale: { value: 1 } };

  constructor(house: THREE.Box3) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...this.u, uMin: { value: house.min }, uMax: { value: house.max } },
      transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float uTime, uScale;
        uniform vec3 uMin, uMax;
        varying float vA;
        void main() {
          vec3 size = vec3(24.0, 12.0, 24.0);
          vec3 p = position * size;
          p.y -= uTime * (0.55 + seed * 0.5);
          p.x += uTime * 0.25 + sin(uTime * 0.7 + seed * 50.0) * 0.3;
          p.z += cos(uTime * 0.5 + seed * 80.0) * 0.3;
          p = mod(p - cameraPosition, size) - size * 0.5 + cameraPosition;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          bool inside = all(greaterThan(p, uMin)) && all(lessThan(p, uMax));
          vA = inside ? 0.0 : smoothstep(12.0, 7.0, length(p.xz - cameraPosition.xz));
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((0.6 + seed) * 0.022 * uScale / max(-mv.z, 0.1), 1.0, 14.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float a = vA * smoothstep(0.5, 0.12, length(gl_PointCoord - 0.5));
          if (a < 0.01) discard;
          gl_FragColor = vec4(vec3(0.42, 0.52, 0.78), a * 0.8);
        }`,
    });
    this.object = new THREE.Points(randomPoints(CONFIG.fx.snow, 8), mat);
    this.object.frustumCulled = false;
  }

  update(time: number, viewportHeight: number) {
    this.u.uTime.value = time;
    this.u.uScale.value = viewportHeight;
  }
}
