import { expect, test } from 'vitest';
import { CONFIG } from '../src/config';
import { CollisionWorld } from '../src/house/CollisionWorld';

const R = 0.2;
const wall = { x0: 1, x1: 1.2, y0: 0, y1: 3, z0: -5, z1: 5 };

test('stops at a wall and slides along it', () => {
  const w = new CollisionWorld();
  w.add(wall);
  const p = w.move(0, 0, 3, 1, R, 0, 1.2);
  expect(p.x).toBeCloseTo(1 - R, 3);
  expect(p.z).toBeCloseTo(1, 3);
});

test('a fast move cannot tunnel through a thin wall', () => {
  const w = new CollisionWorld();
  w.add(wall);
  expect(w.move(0, 0, 50, 0, R, 0, 1.2).x).toBeLessThan(1);
});

test('low furniture blocks a standing kid but not a crawling one', () => {
  const w = new CollisionWorld();
  w.add({ x0: 1, x1: 2, y0: 0.47, y1: 0.8, z0: -1, z1: 1 });
  expect(w.move(0, 0, 1.5, 0, R, 0, 1.2).x).toBeCloseTo(1 - R, 3);
  expect(w.move(0, 0, 1.5, 0, R, 0, CONFIG.player.crawlHeight).x).toBeCloseTo(1.5, 3);
  expect(w.isFree(1.5, 0, R, 0.3, 1.2)).toBe(false);
  expect(w.clearance(1.5, 0, R, 0, CONFIG.player.crawlHeight)).toBeCloseTo(0.47);
});
