import * as THREE from 'three';

/** A very large, very interested face for the far side of a window. Faces +z, chin at the origin. */
export function reindeer() {
  const g = new THREE.Group(), head = new THREE.Group();
  const mat = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, emissive: color, emissiveIntensity: 0.07, ...extra });
  const fur = mat(0x6b4a30), pale = mat(0xb99873), horn = mat(0xc9b48c), black = mat(0x0c0907, { roughness: 0.15 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rot: [number, number, number] = [0, 0, 0], s: [number, number, number] = [1, 1, 1]) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.set(...rot);
    o.scale.set(...s);
    head.add(o);
    return o;
  };
  const ball = (r: number) => new THREE.IcosahedronGeometry(r, 3);
  add(ball(0.13), fur, 0, 0.22, -0.05, [0, 0, 0], [0.95, 1.1, 1]);
  add(new THREE.CylinderGeometry(0.075, 0.115, 0.28, 14), fur, 0, 0.13, 0.08, [1.2, 0, 0]);
  add(ball(0.082), pale, 0, 0.08, 0.2, [0, 0, 0], [1.05, 0.85, 0.9]);
  add(ball(0.034), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4a2a).multiplyScalar(2.2) }), 0, 0.11, 0.272);
  add(new THREE.CylinderGeometry(0.12, 0.2, 0.6, 14), fur, 0, -0.12, -0.2, [0.45, 0, 0]);
  add(ball(0.13), pale, 0, -0.02, -0.06, [0, 0, 0], [0.9, 1.4, 0.8]);
  const lids: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    add(ball(0.03), black, s * 0.098, 0.25, 0.055);
    add(ball(0.007), new THREE.MeshBasicMaterial({ color: 0xffffff }), s * 0.108, 0.262, 0.08);
    lids.push(add(ball(0.0335), fur, s * 0.097, 0.25, 0.054, [0, 0, 0], [1, 0.05, 1]));
    add(ball(0.07), fur, s * 0.2, 0.3, -0.07, [0, 0, s * 0.35], [1.4, 0.45, 0.5]);
    add(ball(0.012), black, s * 0.03, 0.075, 0.268);
    const c = new THREE.CatmullRomCurve3([[0.05, 0.33, -0.06], [0.14, 0.45, -0.12], [0.27, 0.55, -0.12], [0.3, 0.72, -0.05]].map(([x, y, z]) => new THREE.Vector3(x * s, y, z)));
    add(new THREE.TubeGeometry(c, 14, 0.016, 7), horn, 0, 0, 0);
    for (const [t, dx, dy] of [[0.35, -0.02, 0.15], [0.6, 0.1, 0.12], [0.8, -0.08, 0.13]]) {
      const p = c.getPoint(t), q = p.clone().add(new THREE.Vector3(dx * s, dy, 0.05));
      add(new THREE.TubeGeometry(new THREE.LineCurve3(p, q), 1, 0.011, 6), horn, 0, 0, 0);
    }
  }
  g.add(head);
  return { object: g, head, blink: (k: number) => lids.forEach((l) => l.scale.set(1, Math.max(0.05, k), 1)) };
}
