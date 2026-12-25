import * as THREE from 'three';
import { expect, test } from 'vitest';
import { bend, orient } from './ik';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

test('the knee keeps both bones the right length and bends forwards', () => {
  const hip = v(0, 1, 0), foot = v(0.1, 0.25, 0.15), knee = v(0, 0, 0);
  bend(hip, foot, 0.45, 0.42, v(0, 0, 1), knee);
  expect(knee.distanceTo(hip)).toBeCloseTo(0.45, 4);
  expect(knee.distanceTo(foot)).toBeCloseTo(0.42, 4);
  expect(knee.z).toBeGreaterThan(0.1);
});

test('a target out of reach is pulled in', () => {
  const foot = v(0, -5, 0);
  bend(v(0, 1, 0), foot, 0.45, 0.42, v(0, 0, 1), v(0, 0, 0));
  expect(foot.y).toBeGreaterThan(0.1);
});

test('a segment points along its bone', () => {
  const o = new THREE.Object3D(), d = v(0.3, -0.8, 0.2).normalize();
  orient(o, v(0, 0, 0), d, v(0, 0, 1));
  const down = v(0, -1, 0).applyQuaternion(o.quaternion);
  expect(down.distanceTo(d)).toBeLessThan(1e-5);
});
