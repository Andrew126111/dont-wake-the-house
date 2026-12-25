import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config';
import { makeRng } from '../core/math';

const paint = (g: THREE.BufferGeometry, color: number, snow = 0) => {
  const geo = g.index ? g.toNonIndexed() : g;
  geo.computeVertexNormals();
  const n = geo.getAttribute('normal');
  const col = new Float32Array(n.count * 3);
  const base = new THREE.Color(color), white = new THREE.Color(0x5c78b4), c = new THREE.Color();
  for (let i = 0; i < n.count; i++) {
    // Hand-lit from the moon side so the scenery needs no real lights.
    const lit = 0.55 + 0.45 * Math.max(0, -n.getX(i) * 0.7 - n.getZ(i) * 0.3);
    c.copy(base).lerp(white, n.getY(i) > 0.35 ? snow : 0).multiplyScalar(lit);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.deleteAttribute('uv');
  return geo;
};

/** Night sky, moon, snowy garden, pines and sleeping neighbours. */
export function buildOutside(): THREE.Group {
  const group = new THREE.Group();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(80, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, toneMapped: false,
      uniforms: { uMoon: { value: new THREE.Vector3(...CONFIG.light.moonDir).normalize().negate() } },
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec3 vDir; uniform vec3 uMoon;
        float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main() {
          vec3 d = normalize(vDir);
          vec3 c = mix(vec3(0.075, 0.115, 0.235), vec3(0.012, 0.022, 0.065), smoothstep(-0.05, 0.6, d.y));
          vec3 cell = floor(d * 90.0);
          float h = hash(cell);
          vec3 f = fract(d * 90.0) - 0.5;
          c += step(0.988, h) * smoothstep(0.35, 0.0, length(f)) * vec3(0.7, 0.8, 1.0) * fract(h * 991.0);
          float m = dot(d, uMoon);
          float disc = smoothstep(0.99895, 0.9991, m);
          float mare = 0.86 + 0.14 * sin(d.x * 190.0) * sin(d.y * 170.0 + 1.0);
          c += vec3(1.0, 0.96, 0.86) * disc * mare * 2.6;
          c += vec3(0.32, 0.43, 0.75) * (pow(max(m, 0.0), 220.0) * 0.6 + pow(max(m, 0.0), 18.0) * 0.16);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  sky.position.set(7, 3, 5);
  sky.renderOrder = -1;
  group.add(sky);

  const rnd = makeRng(42);
  const parts: THREE.BufferGeometry[] = [];
  const ground = new THREE.CircleGeometry(70, 40).rotateX(-Math.PI / 2).translate(7, -0.2, 5);
  parts.push(paint(ground, 0x3c5288, 0.3));
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2, d = 24 + rnd() * 28, h = 3 + rnd() * 4.5;
    const x = 7 + Math.cos(a) * d, z = 5 + Math.sin(a) * d;
    for (let k = 0; k < 4; k++) {
      const s = 1 - k * 0.22;
      parts.push(paint(new THREE.ConeGeometry(h * 0.23 * s, h * 0.36, 7, 1, true).rotateY(rnd() * 3).translate(x, h * (0.22 + k * 0.21), z), 0x0e1c33, 0.42));
    }
  }
  const glow: THREE.BufferGeometry[] = [];
  for (const [x, z, ry] of [[-30, -15, 0.3], [-27, 14, -0.2], [-3, -32, 1.4], [19, -31, 1.7], [44, 4, 2.9], [6, 40, 0.1]]) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
    parts.push(paint(new THREE.BoxGeometry(6, 4.4, 8).translate(0, 2, 0).applyMatrix4(m), 0x1b2747));
    const roof = new THREE.CylinderGeometry(3.9, 3.9, 8.6, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI).scale(1.05, 0.72, 1).translate(0, 5.5, 0);
    parts.push(paint(roof.applyMatrix4(m), 0x4a639c, 0.8));
    glow.push(new THREE.PlaneGeometry(0.8, 1.1).rotateY(Math.PI / 2).translate(3.03, 2.2, -1.5).applyMatrix4(m));
  }
  const scenery = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  const windows = new THREE.Mesh(mergeGeometries(glow), new THREE.MeshBasicMaterial({ color: 0xffa648, fog: false }));
  group.add(scenery, windows);
  return group;
}
