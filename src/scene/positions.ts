import { Vector3 } from 'three';

export const PLATFORM_Y = 0.16;
export const PLAYER_POS = new Vector3(-2.4, PLATFORM_Y, 2.2);
export const ENEMY_POS = new Vector3(2.4, PLATFORM_Y, -2.2);
export const CENTER_POS = new Vector3(0, 0.01, 0);

/** Unit vector from the player platform to the enemy platform. */
export const BATTLE_DIR = ENEMY_POS.clone().sub(PLAYER_POS).setY(0).normalize();
/** Perpendicular to BATTLE_DIR, pointing toward the default camera side. */
export const BATTLE_RIGHT = new Vector3(-BATTLE_DIR.z, 0, BATTLE_DIR.x).multiplyScalar(-1);
