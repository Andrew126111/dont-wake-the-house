import * as THREE from 'three';
import type { Collider } from './CollisionWorld';
import type { House } from './House';
import type { RoomDef } from './layout';
import { LightSet, litMaterial } from './lights';
import { makeSurfaces, StaticBatch, type SurfaceSet } from './StaticBatch';

/** Everything that belongs to one room while it is being built and afterwards. */
export class RoomContext {
  readonly group = new THREE.Group();
  readonly lights = new LightSet();
  readonly surfaces: SurfaceSet;
  readonly batch = new StaticBatch();
  /** Boxes that darken nearby walls and floor, and block lamp light. */
  readonly occluders: Collider[] = [];

  constructor(readonly def: RoomDef, readonly house: House) {
    this.surfaces = makeSurfaces(this.lights, def.paper);
    this.group.name = def.id;
  }

  /** Material for one-off meshes such as curtains. */
  material(params: THREE.MeshStandardMaterialParameters) {
    return litMaterial(params, this.lights, false);
  }
}
