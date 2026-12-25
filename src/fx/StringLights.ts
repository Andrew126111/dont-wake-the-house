import * as THREE from 'three';

const COLORS = [0xffb257, 0xff6a4a, 0xffd27a, 0x7fd38a, 0x79a8ff];

/** A drooping wire of bulbs that each breathe at their own pace. */
export class StringLights {
  readonly object = new THREE.Group();
  /** Average brightness, for driving the room light they stand for. */
  level = 1;
  /** Bulbs from this index on are dead, so strings can go out one by one. */
  lit = Infinity;
  private bulbs: THREE.InstancedMesh;
  private base: THREE.Color[] = [];
  private tmp = new THREE.Color();

  constructor(path: THREE.Vector3[], private count: number, wire = true, size = 0.0145) {
    const curve = new THREE.CatmullRomCurve3(path);
    if (wire)
      this.object.add(new THREE.Mesh(new THREE.TubeGeometry(curve, path.length * 6, 0.004, 5), new THREE.MeshStandardMaterial({ color: 0x1d2b20, roughness: 0.8 })));
    this.bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(size, 1), new THREE.MeshBasicMaterial({ fog: false }), count);
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const p = curve.getPointAt((i + 0.5) / count);
      m.makeScale(1, 1.45, 1).setPosition(p.x, p.y - size * 1.5, p.z);
      this.bulbs.setMatrixAt(i, m);
      this.base.push(new THREE.Color(COLORS[i % COLORS.length]));
      this.bulbs.setColorAt(i, this.base[i]);
    }
    this.object.add(this.bulbs);
  }

  update(time: number, power = 1) {
    let sum = 0;
    this.base.forEach((c, i) => {
      const k = (0.62 + 0.38 * Math.sin(time * (0.7 + (i % 5) * 0.23) + i * 2.4)) * (i < this.lit ? power : 0);
      sum += k;
      this.bulbs.setColorAt(i, this.tmp.copy(c).multiplyScalar(0.05 + (i < this.lit ? 0.65 * power : 0) + k * 2.4));
    });
    this.bulbs.instanceColor!.needsUpdate = true;
    this.level = (sum / this.count) * 1.6;
  }
}
