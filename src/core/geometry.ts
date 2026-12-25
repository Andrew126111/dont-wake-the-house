import * as THREE from 'three';

/**
 * Box with bevelled edges in 44 triangles. Face normals are kept at the bevels, so the edges shade as
 * if rounded. Tiny parts fall back to a plain 12-triangle box.
 */
export function chamferBox(w: number, h: number, d: number, bevel: number): THREE.BufferGeometry {
  if (bevel < 0.0045 || Math.max(w, h, d) < 0.035) return new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const half = [w / 2, h / 2, d / 2];
  const pos: number[] = [], nor: number[] = [];
  // Vertex of the corner (sx, sy, sz) that belongs to the face along `axis`.
  const vert = (s: number[], axis: number) => half.map((v, i) => s[i] * (i === axis ? v : v - bevel));
  const tri = (a: [number[], number], b: [number[], number], c: [number[], number]) => {
    const p = [a, b, c].map(([s, ax]) => vert(s, ax));
    const n = [a, b, c].map(([s, ax]) => [0, 1, 2].map((i) => (i === ax ? s[i] : 0)));
    const e1 = p[1].map((v, i) => v - p[0][i]), e2 = p[2].map((v, i) => v - p[0][i]);
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const out = cr[0] * p[0][0] + cr[1] * p[0][1] + cr[2] * p[0][2] > 0;
    for (const i of out ? [0, 1, 2] : [0, 2, 1]) { pos.push(...p[i]); nor.push(...n[i]); }
  };
  const S = [-1, 1];
  for (let ax = 0; ax < 3; ax++) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3;
    const s = (a: number, b: number, c: number) => { const r = [0, 0, 0]; r[ax] = a; r[u] = b; r[v] = c; return r; };
    for (const f of S) {
      tri([s(f, -1, -1), ax], [s(f, 1, -1), ax], [s(f, 1, 1), ax]);
      tri([s(f, -1, -1), ax], [s(f, 1, 1), ax], [s(f, -1, 1), ax]);
    }
    // Edges that run along `ax`, between faces u and v.
    for (const b of S) for (const c of S) {
      tri([s(-1, b, c), u], [s(1, b, c), u], [s(1, b, c), v]);
      tri([s(-1, b, c), u], [s(1, b, c), v], [s(-1, b, c), v]);
    }
  }
  for (const a of S) for (const b of S) for (const c of S) tri([[a, b, c], 0], [[a, b, c], 1], [[a, b, c], 2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}
