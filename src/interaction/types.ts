import type * as THREE from 'three';
import type { Door } from '../house/Door';

/** Anything the player can point at and press E on. */
export interface Interactable {
  /** Read every frame, so moving things can return a live vector. */
  pos: THREE.Vector3;
  /** Size of the target for aiming, in metres. */
  radius: number;
  /** How close the player must be. */
  reach?: number;
  /** Wins ties against things behind it, in radians of aim. */
  priority?: number;
  /** Text after the key hint, or null when it cannot be used right now. */
  prompt(): string | null;
  use?(): void;
  /** Doors are held and swung with the mouse instead of pressed. */
  door?: Door;
}
