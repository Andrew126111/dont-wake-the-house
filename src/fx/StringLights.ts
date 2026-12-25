import * as THREE from 'three';

const COLORS = [0xffb257, 0xff6a4a, 0xffd27a, 0x7fd38a, 0x79a8ff];

/** A drooping wire of bulbs that each breathe at their own pace. */
export class StringLights {
  readonly object = new THREE.Group();
  readonly light: THREE.PointLight;
  private bulbs: THREE.InstancedMesh;
  private base: THREE.Color[] = [];
  private tmp = new THREE.Color();

  constructor(path: THREE.Vector3[], count: number, private intensity: number, lightAt: THREE.Vector3) {
    const curve = new THREE.CatmullRomCurve3(path);
    const wire = new THREE.Mesh(
      new THREE.TubeGeometry(curve, path.length * 6, 0.004, 5),
      new THREE.MeshStandardMaterial({ color: 0x1d2b20, roughness: 0.8 }),
    );
    this.bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0145, 1), new THREE.MeshBasicMaterial({ fog: false }), count);
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const p = curve.getPointAt((i + 0.5) / count);
      m.makeScale(1, 1.45, 1).setPosition(p.x, p.y - 0.022, p.z);
      this.bulbs.setMatrixAt(i, m);
      this.base.push(new THREE.Color(COLORS[i % COLORS.length]));
      this.bulbs.setColorAt(i, this.base[i]);
    }
    this.light = new THREE.PointLight(0xffa862, intensity, 4.2, 1.8);
    this.light.position.copy(lightAt);
    this.object.add(wire, this.bulbs, this.light);
  }

  update(time: number) {
    let sum = 0;
    this.base.forEach((c, i) => {
      const k = 0.62 + 0.38 * Math.sin(time * (0.7 + (i % 5) * 0.23) + i * 2.4);
      sum += k;
      this.bulbs.setColorAt(i, this.tmp.copy(c).multiplyScalar(0.7 + k * 2.4));
    });
    this.bulbs.instanceColor!.needsUpdate = true;
    this.light.intensity = this.intensity * (0.6 + (0.6 * sum) / this.base.length);
  }
}
