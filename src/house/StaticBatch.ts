import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { plankTexture, starWallpaper } from './textures';

export type Surface = 'matte' | 'satin' | 'metal' | 'plank' | 'paper' | 'glow';

function makeMaterials(): Record<Surface, THREE.Material> {
  const std = (p: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial({ vertexColors: true, ...p });
  return {
    matte: std({ roughness: 0.92 }),
    satin: std({ roughness: 0.48 }),
    metal: std({ roughness: 0.32, metalness: 0.55 }),
    plank: std({ roughness: 0.56, map: plankTexture() }),
    paper: std({ roughness: 0.95, map: starWallpaper() }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
}
let shared: Record<Surface, THREE.Material> | undefined;
export const surfaceMaterials = () => (shared ??= makeMaterials());

/** Collects coloured geometry and merges it into one mesh per surface type. */
export class StaticBatch {
  private parts = new Map<Surface, THREE.BufferGeometry[]>();

  /** Takes ownership of `geo`. Pass a colour, or give the geometry its own colour attribute. */
  add(geo: THREE.BufferGeometry, surface: Surface, color?: THREE.Color, matrix?: THREE.Matrix4, floorY?: number) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (matrix) g.applyMatrix4(matrix);
    const pos = g.getAttribute('position');
    if (color) {
      const col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        // Darken towards the floor so furniture feels grounded.
        const h = floorY === undefined ? 1 : Math.min(1, Math.max(0, (pos.getY(i) - floorY) / 0.55));
        const k = 0.66 + 0.34 * Math.sqrt(h);
        col[i * 3] = color.r * k;
        col[i * 3 + 1] = color.g * k;
        col[i * 3 + 2] = color.b * k;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    for (const name of Object.keys(g.attributes))
      if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name);
    const list = this.parts.get(surface) ?? [];
    list.push(g);
    this.parts.set(surface, list);
  }

  build(): THREE.Group {
    const group = new THREE.Group();
    for (const [surface, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), surfaceMaterials()[surface]);
      mesh.name = `static-${surface}`;
      mesh.castShadow = surface !== 'glow';
      mesh.receiveShadow = surface !== 'glow';
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      list.forEach((g) => g.dispose());
    }
    this.parts.clear();
    return group;
  }
}
