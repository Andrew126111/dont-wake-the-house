import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { litMaterial, type LightSet } from './lights';
import { carpetTexture, plankTexture, tileTexture, wallpaper, type Wallpaper } from './textures';

export type Surface = 'matte' | 'satin' | 'metal' | 'plank' | 'tile' | 'carpet' | 'paper' | 'glow';
export type SurfaceSet = Record<Surface, THREE.Material>;

/** One set per room. They share compiled shaders and textures; only the light uniforms differ. */
export function makeSurfaces(lights: LightSet, paper: Wallpaper): SurfaceSet {
  const std = (p: THREE.MeshStandardMaterialParameters) => litMaterial({ vertexColors: true, ...p }, lights, true);
  return {
    matte: std({ roughness: 0.92 }),
    satin: std({ roughness: 0.48 }),
    metal: std({ roughness: 0.32, metalness: 0.55 }),
    plank: std({ roughness: 0.56, map: plankTexture() }),
    tile: std({ roughness: 0.3, map: tileTexture() }),
    carpet: std({ roughness: 1, map: carpetTexture() }),
    paper: std({ roughness: 0.95, map: wallpaper(paper) }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
}

const KEEP = ['position', 'normal', 'uv', 'color', 'vis'];

/** Collects coloured geometry and merges it into one mesh per surface type. */
export class StaticBatch {
  private parts = new Map<Surface, THREE.BufferGeometry[]>();

  /** Takes ownership of `geo`. Pass a colour, or give the geometry its own colour attribute. */
  add(geo: THREE.BufferGeometry, surface: Surface, color?: THREE.Color, matrix?: THREE.Matrix4, floorY?: number) {
    const g = geo.index ? geo.toNonIndexed() : geo;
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
    if (!g.getAttribute('vis')) g.setAttribute('vis', new THREE.BufferAttribute(new Uint8Array(pos.count * 4).fill(255), 4, true));
    for (const name of Object.keys(g.attributes)) if (!KEEP.includes(name)) g.deleteAttribute(name);
    const list = this.parts.get(surface) ?? [];
    list.push(g);
    this.parts.set(surface, list);
  }

  build(materials: SurfaceSet, isStatic = true): THREE.Group {
    const group = new THREE.Group();
    for (const [surface, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), materials[surface]);
      mesh.name = surface;
      mesh.castShadow = surface !== 'glow';
      mesh.receiveShadow = surface !== 'glow';
      if (isStatic) mesh.matrixAutoUpdate = false;
      group.add(mesh);
      list.forEach((g) => g.dispose());
    }
    this.parts.clear();
    return group;
  }
}
