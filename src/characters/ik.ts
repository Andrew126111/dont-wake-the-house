import * as THREE from 'three';

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();

/** Place a limb segment: its local -y runs along `dir`, its local +z leans towards `front`. */
export function orient(o: THREE.Object3D, pos: THREE.Vector3, dir: THREE.Vector3, front: THREE.Vector3) {
  Y.copy(dir).negate().normalize();
  Z.copy(front).addScaledVector(Y, -front.dot(Y));
  if (Z.lengthSq() < 1e-6) Z.set(0, 0, 1).addScaledVector(Y, -Y.z);
  Z.normalize();
  X.crossVectors(Y, Z);
  o.position.copy(pos);
  o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}

const D = new THREE.Vector3(), P = new THREE.Vector3();
/** Two-bone reach: where the knee or elbow goes, bending towards `pole`. Pulls `end` in if it is too far. */
export function bend(start: THREE.Vector3, end: THREE.Vector3, a: number, b: number, pole: THREE.Vector3, out: THREE.Vector3) {
  D.subVectors(end, start);
  const max = (a + b) * 0.995, min = Math.abs(a - b) * 1.05 + 0.01;
  const d = Math.min(max, Math.max(min, D.length()));
  D.normalize();
  end.copy(start).addScaledVector(D, d);
  const along = (a * a - b * b + d * d) / (2 * d), out2 = Math.sqrt(Math.max(0, a * a - along * along));
  P.copy(pole).addScaledVector(D, -pole.dot(D));
  if (P.lengthSq() < 1e-6) P.set(0, 1, 0);
  P.normalize();
  return out.copy(start).addScaledVector(D, along).addScaledVector(P, out2);
}
