/**
 * PowerUp - Collectible power-up entities
 *
 * Five power-up types:
 * - breadTrail: Magnetizes coins within 2 lanes for 8 seconds
 * - featherFloat: One free collision save (float instead of stumble)
 * - ducklingSquad: 3 ducklings follow and auto-collect coins for 12 seconds
 * - goldenEgg: Double coin value for 10 seconds
 * - gooseRepellent: Push goose far back instantly
 *
 * Features:
 * - Glowing voxel appearance
 * - Distinct colors per type
 * - Poolable for performance
 * - AABB collision detection
 */

import * as THREE from 'three';
import type { Lane, AABB, PowerUpType } from '../types';

// Visual settings per power-up type
const POWERUP_CONFIGS: Record<PowerUpType, {
  color: number;
  emissive: number;
  size: number;
  shape: 'box' | 'sphere' | 'diamond';
}> = {
  breadTrail: {
    color: 0xdeb887,    // Burlywood (bread color)
    emissive: 0xffd700,
    size: 0.5,
    shape: 'box',
  },
  featherFloat: {
    color: 0xffffff,    // White feather
    emissive: 0x87ceeb,
    size: 0.4,
    shape: 'diamond',
  },
  ducklingSquad: {
    color: 0xffff00,    // Yellow ducklings
    emissive: 0xffa500,
    size: 0.5,
    shape: 'sphere',
  },
  goldenEgg: {
    color: 0xffd700,    // Gold
    emissive: 0xffaa00,
    size: 0.45,
    shape: 'sphere',
  },
  gooseRepellent: {
    color: 0x00ff00,    // Green (repellent spray)
    emissive: 0x32cd32,
    size: 0.5,
    shape: 'box',
  },
};

// Duration in milliseconds for timed power-ups
export const POWERUP_DURATIONS: Record<PowerUpType, number> = {
  breadTrail: 8000,
  featherFloat: 0,     // Instant effect, lasts until used
  ducklingSquad: 12000,
  goldenEgg: 10000,
  gooseRepellent: 0,   // Instant effect
};

// Lane positions (same as Player/Coin/Obstacle)
const LANE_WIDTH = 2;
const LANE_POSITIONS: Record<Lane, number> = {
  0: -LANE_WIDTH,
  1: 0,
  2: LANE_WIDTH,
};

const Y_POSITION = 1.0; // Float above ground

// Animation settings
const ROTATION_SPEED = 1.5;
const PULSE_SPEED = 2;
const PULSE_AMOUNT = 0.2;
const FLOAT_SPEED = 2;
const FLOAT_AMOUNT = 0.15;

export class PowerUp {
  private mesh: THREE.Mesh;
  private powerUpType: PowerUpType;
  private lane: Lane;
  private zPosition: number;
  private active: boolean;
  private pulsePhase: number;
  private floatPhase: number;
  private baseY: number;

  constructor() {
    this.powerUpType = 'breadTrail';
    this.lane = 1;
    this.zPosition = 0;
    this.active = false;
    this.pulsePhase = Math.random() * Math.PI * 2;
    this.floatPhase = Math.random() * Math.PI * 2;
    this.baseY = Y_POSITION;

    this.mesh = this.createMesh();
    this.mesh.visible = false;
  }

  /**
   * Create the power-up mesh
   */
  private createMesh(): THREE.Mesh {
    // Default geometry (will be updated per type)
    const geometry = new THREE.BoxGeometry(1, 1, 1);

    const material = new THREE.MeshStandardMaterial({
      color: POWERUP_CONFIGS.breadTrail.color,
      emissive: POWERUP_CONFIGS.breadTrail.emissive,
      emissiveIntensity: 0.5,
      metalness: 0.3,
      roughness: 0.4,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;

    return mesh;
  }

  /**
   * Update mesh geometry and material for power-up type
   */
  private updateMeshForType(): void {
    const config = POWERUP_CONFIGS[this.powerUpType];
    const material = this.mesh.material as THREE.MeshStandardMaterial;

    // Update material
    material.color.setHex(config.color);
    material.emissive.setHex(config.emissive);

    // Update geometry based on shape
    const oldGeometry = this.mesh.geometry;

    switch (config.shape) {
      case 'box':
        this.mesh.geometry = new THREE.BoxGeometry(
          config.size,
          config.size,
          config.size
        );
        break;
      case 'sphere':
        this.mesh.geometry = new THREE.SphereGeometry(config.size / 2, 16, 16);
        break;
      case 'diamond':
        this.mesh.geometry = new THREE.OctahedronGeometry(config.size / 2);
        break;
    }

    // Dispose old geometry
    oldGeometry.dispose();
  }

  /**
   * Get the Three.js mesh
   */
  getMesh(): THREE.Mesh {
    return this.mesh;
  }

  /**
   * Check if power-up is active
   */
  isActive(): boolean {
    return this.active;
  }

  /**
   * Get the lane this power-up is in
   */
  getLane(): Lane {
    return this.lane;
  }

  /**
   * Get z position
   */
  getZPosition(): number {
    return this.zPosition;
  }

  /**
   * Get power-up type
   */
  getType(): PowerUpType {
    return this.powerUpType;
  }

  /**
   * Get duration for this power-up type
   */
  getDuration(): number {
    return POWERUP_DURATIONS[this.powerUpType];
  }

  /**
   * Spawn power-up at specific position
   */
  spawn(type: PowerUpType, lane: Lane, zPosition: number): void {
    this.powerUpType = type;
    this.lane = lane;
    this.zPosition = zPosition;
    this.active = true;
    this.mesh.visible = true;

    // Update mesh appearance
    this.updateMeshForType();

    // Set position
    this.baseY = Y_POSITION;
    this.mesh.position.set(
      LANE_POSITIONS[lane],
      this.baseY,
      zPosition
    );

    // Random phases for animation
    this.pulsePhase = Math.random() * Math.PI * 2;
    this.floatPhase = Math.random() * Math.PI * 2;
  }

  /**
   * Deactivate and hide the power-up
   */
  deactivate(): void {
    this.active = false;
    this.mesh.visible = false;
  }

  /**
   * Update power-up animation each frame
   */
  update(deltaTime: number, scrollSpeed: number): void {
    if (!this.active) return;

    const dt = deltaTime / 1000;

    // Move toward player (world scrolling)
    this.zPosition += scrollSpeed * dt;
    this.mesh.position.z = this.zPosition;

    // Rotate
    this.mesh.rotation.y += ROTATION_SPEED * dt;

    // Pulse scale effect
    this.pulsePhase += PULSE_SPEED * dt;
    const pulse = 1 + Math.sin(this.pulsePhase) * PULSE_AMOUNT;
    this.mesh.scale.setScalar(pulse);

    // Float up and down
    this.floatPhase += FLOAT_SPEED * dt;
    this.mesh.position.y = this.baseY + Math.sin(this.floatPhase) * FLOAT_AMOUNT;

    // Deactivate if behind player
    if (this.zPosition > 5) {
      this.deactivate();
    }
  }

  /**
   * Get AABB for collision detection
   */
  getAABB(): AABB {
    const pos = this.mesh.position;
    const config = POWERUP_CONFIGS[this.powerUpType];
    const halfSize = config.size * 0.7; // Slightly larger hitbox

    return {
      minX: pos.x - halfSize,
      maxX: pos.x + halfSize,
      minY: pos.y - halfSize,
      maxY: pos.y + halfSize,
      minZ: pos.z - halfSize,
      maxZ: pos.z + halfSize,
    };
  }

  /**
   * Reset for pooling
   */
  reset(): void {
    this.deactivate();
    this.mesh.scale.setScalar(1);
    this.mesh.rotation.set(0, 0, 0);
  }
}

/**
 * PowerUpManager - Handles power-up spawning and pooling
 */
export class PowerUpManager {
  private powerUps: PowerUp[];
  private spawnTimer: number;
  private spawnInterval: number;
  private nextSpawnZ: number;

  constructor(scene: THREE.Scene, poolSize: number = 10) {
    this.powerUps = [];
    this.spawnTimer = 0;
    this.spawnInterval = 15000; // Power-ups spawn less frequently
    this.nextSpawnZ = -50;

    // Pre-allocate power-up pool
    for (let i = 0; i < poolSize; i++) {
      const powerUp = new PowerUp();
      this.powerUps.push(powerUp);
      scene.add(powerUp.getMesh());
    }
  }

  /**
   * Get an inactive power-up from the pool
   */
  private acquirePowerUp(): PowerUp | null {
    for (const powerUp of this.powerUps) {
      if (!powerUp.isActive()) {
        return powerUp;
      }
    }
    return null;
  }

  /**
   * Spawn a power-up
   */
  spawnPowerUp(type: PowerUpType, lane: Lane, zPosition: number): PowerUp | null {
    const powerUp = this.acquirePowerUp();
    if (powerUp) {
      powerUp.spawn(type, lane, zPosition);
    }
    return powerUp;
  }

  /**
   * Spawn a random power-up
   */
  spawnRandom(zPosition: number): PowerUp | null {
    const types: PowerUpType[] = [
      'breadTrail',
      'featherFloat',
      'ducklingSquad',
      'goldenEgg',
      'gooseRepellent',
    ];

    // Weight distribution (more common to rare)
    const weights = [0.25, 0.25, 0.2, 0.2, 0.1]; // gooseRepellent is rarest
    const random = Math.random();
    let cumulative = 0;
    let selectedType = types[0];

    for (let i = 0; i < types.length; i++) {
      cumulative += weights[i];
      if (random <= cumulative) {
        selectedType = types[i];
        break;
      }
    }

    // Random lane
    const lane = Math.floor(Math.random() * 3) as Lane;

    return this.spawnPowerUp(selectedType, lane, zPosition);
  }

  /**
   * Update all power-ups and spawn new ones
   */
  update(deltaTime: number, scrollSpeed: number, _runDuration: number): void {
    // Update existing power-ups
    for (const powerUp of this.powerUps) {
      powerUp.update(deltaTime, scrollSpeed);
    }

    // Spawn new power-ups periodically
    this.spawnTimer += deltaTime;
    if (this.spawnTimer >= this.spawnInterval) {
      this.spawnTimer = 0;
      this.spawnRandom(this.nextSpawnZ);

      // Random spacing between power-ups
      this.nextSpawnZ -= 40 + Math.random() * 30;

      // Slight variation in spawn interval
      this.spawnInterval = 12000 + Math.random() * 6000;
    }
  }

  /**
   * Check collisions with player
   * Returns collected power-up or null
   */
  checkCollisions(playerAABB: AABB, playerLane: Lane): PowerUp | null {
    for (const powerUp of this.powerUps) {
      if (!powerUp.isActive()) continue;

      // Quick lane check first
      if (powerUp.getLane() !== playerLane) continue;

      // AABB intersection check
      const powerUpAABB = powerUp.getAABB();
      if (this.aabbIntersects(playerAABB, powerUpAABB)) {
        powerUp.deactivate();
        return powerUp;
      }
    }

    return null;
  }

  /**
   * Check if two AABBs intersect
   */
  private aabbIntersects(a: AABB, b: AABB): boolean {
    return (
      a.minX <= b.maxX &&
      a.maxX >= b.minX &&
      a.minY <= b.maxY &&
      a.maxY >= b.minY &&
      a.minZ <= b.maxZ &&
      a.maxZ >= b.minZ
    );
  }

  /**
   * Get active power-up count
   */
  getActiveCount(): number {
    return this.powerUps.filter(p => p.isActive()).length;
  }

  /**
   * Reset all power-ups
   */
  reset(): void {
    for (const powerUp of this.powerUps) {
      powerUp.reset();
    }
    this.spawnTimer = 0;
    this.spawnInterval = 15000;
    this.nextSpawnZ = -50;
  }
}
