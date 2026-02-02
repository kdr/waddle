/**
 * Coin - Collectible entity
 *
 * Represents a coin that the player can collect for points.
 * Features:
 * - Rotating animation
 * - Glow/pulse effect for visibility
 * - Lane-based positioning
 * - Poolable for performance
 */

import * as THREE from 'three';
import type { Lane, AABB } from '../types';

// Visual settings
const COIN_RADIUS = 0.25;
const COIN_THICKNESS = 0.08;
const COIN_COLOR = 0xffd700; // Gold
const COIN_EMISSIVE = 0xffaa00;
const COIN_Y_POSITION = 0.8; // Float slightly above ground

// Animation settings
const ROTATION_SPEED = 2; // Radians per second
const PULSE_SPEED = 3;
const PULSE_AMOUNT = 0.15;

// Lane positions (same as Player)
const LANE_WIDTH = 2;
const LANE_POSITIONS: Record<Lane, number> = {
  0: -LANE_WIDTH,
  1: 0,
  2: LANE_WIDTH,
};

export class Coin {
  private mesh: THREE.Mesh;
  private lane: Lane;
  private zPosition: number;
  private active: boolean;
  private pulsePhase: number;
  private baseScale: number;

  constructor() {
    this.lane = 1;
    this.zPosition = 0;
    this.active = false;
    this.pulsePhase = Math.random() * Math.PI * 2; // Random start phase
    this.baseScale = 1;

    this.mesh = this.createMesh();
    this.mesh.visible = false;
  }

  /**
   * Create the coin mesh
   */
  private createMesh(): THREE.Mesh {
    const geometry = new THREE.CylinderGeometry(
      COIN_RADIUS,
      COIN_RADIUS,
      COIN_THICKNESS,
      16
    );

    const material = new THREE.MeshStandardMaterial({
      color: COIN_COLOR,
      emissive: COIN_EMISSIVE,
      emissiveIntensity: 0.3,
      metalness: 0.8,
      roughness: 0.2,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.z = Math.PI / 2; // Stand upright
    mesh.castShadow = true;

    return mesh;
  }

  /**
   * Get the Three.js mesh
   */
  getMesh(): THREE.Mesh {
    return this.mesh;
  }

  /**
   * Check if coin is active
   */
  isActive(): boolean {
    return this.active;
  }

  /**
   * Get the lane this coin is in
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
   * Spawn coin at specific position
   */
  spawn(lane: Lane, zPosition: number, yOffset: number = 0): void {
    this.lane = lane;
    this.zPosition = zPosition;
    this.active = true;
    this.mesh.visible = true;

    // Set position
    this.mesh.position.set(
      LANE_POSITIONS[lane],
      COIN_Y_POSITION + yOffset,
      zPosition
    );

    // Random rotation phase
    this.pulsePhase = Math.random() * Math.PI * 2;
  }

  /**
   * Deactivate and hide the coin
   */
  deactivate(): void {
    this.active = false;
    this.mesh.visible = false;
  }

  /**
   * Update coin animation each frame
   */
  update(deltaTime: number, scrollSpeed: number): void {
    if (!this.active) return;

    const dt = deltaTime / 1000;

    // Move coin toward player (world scrolling)
    this.zPosition += scrollSpeed * dt;
    this.mesh.position.z = this.zPosition;

    // Rotate around Y axis
    this.mesh.rotation.y += ROTATION_SPEED * dt;

    // Pulse scale effect
    this.pulsePhase += PULSE_SPEED * dt;
    const pulse = 1 + Math.sin(this.pulsePhase) * PULSE_AMOUNT;
    this.mesh.scale.setScalar(this.baseScale * pulse);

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
    const halfSize = COIN_RADIUS * 1.2; // Slightly larger for easier collection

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
    this.mesh.rotation.set(0, 0, Math.PI / 2);
    this.mesh.scale.setScalar(1);
  }
}

/**
 * CoinManager - Handles coin spawning and pooling
 */
export class CoinManager {
  private coins: Coin[];
  private spawnTimer: number;
  private spawnInterval: number;
  private nextSpawnZ: number;

  constructor(scene: THREE.Scene, poolSize: number = 30) {
    this.coins = [];
    this.spawnTimer = 0;
    this.spawnInterval = 500; // ms between spawns
    this.nextSpawnZ = -20;

    // Pre-allocate coin pool
    for (let i = 0; i < poolSize; i++) {
      const coin = new Coin();
      this.coins.push(coin);
      scene.add(coin.getMesh());
    }
  }

  /**
   * Get an inactive coin from the pool
   */
  private acquireCoin(): Coin | null {
    for (const coin of this.coins) {
      if (!coin.isActive()) {
        return coin;
      }
    }
    return null;
  }

  /**
   * Spawn a coin at the given lane and z position
   */
  spawnCoin(lane: Lane, zPosition: number, yOffset: number = 0): Coin | null {
    const coin = this.acquireCoin();
    if (coin) {
      coin.spawn(lane, zPosition, yOffset);
    }
    return coin;
  }

  /**
   * Spawn a pattern of coins
   */
  spawnPattern(startZ: number): void {
    // Simple patterns: line, arc, zigzag
    const patterns = ['line', 'arc', 'zigzag', 'jump'];
    const pattern = patterns[Math.floor(Math.random() * patterns.length)];

    switch (pattern) {
      case 'line': {
        // 3-5 coins in a line in one lane
        const lane = Math.floor(Math.random() * 3) as Lane;
        const count = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < count; i++) {
          this.spawnCoin(lane, startZ - i * 2);
        }
        break;
      }
      case 'arc': {
        // Coins in an arc across lanes
        this.spawnCoin(0, startZ);
        this.spawnCoin(1, startZ - 2);
        this.spawnCoin(2, startZ - 4);
        this.spawnCoin(1, startZ - 6);
        this.spawnCoin(0, startZ - 8);
        break;
      }
      case 'zigzag': {
        // Zigzag pattern
        this.spawnCoin(0, startZ);
        this.spawnCoin(1, startZ - 2);
        this.spawnCoin(2, startZ - 4);
        this.spawnCoin(1, startZ - 6);
        this.spawnCoin(0, startZ - 8);
        break;
      }
      case 'jump': {
        // Coins that require jumping (elevated)
        const lane = Math.floor(Math.random() * 3) as Lane;
        for (let i = 0; i < 3; i++) {
          this.spawnCoin(lane, startZ - i * 2, 1.5); // Elevated
        }
        break;
      }
    }
  }

  /**
   * Update all coins and spawn new ones
   */
  update(deltaTime: number, scrollSpeed: number, _distance: number): void {
    // Update existing coins
    for (const coin of this.coins) {
      coin.update(deltaTime, scrollSpeed);
    }

    // Spawn new patterns periodically
    this.spawnTimer += deltaTime;
    if (this.spawnTimer >= this.spawnInterval) {
      this.spawnTimer = 0;
      this.spawnPattern(this.nextSpawnZ);
      this.nextSpawnZ -= 15 + Math.random() * 10; // Random spacing

      // Gradually decrease spawn interval (more coins over time)
      this.spawnInterval = Math.max(300, this.spawnInterval - 5);
    }
  }

  /**
   * Check collision with player and return collected coins
   */
  checkCollisions(playerAABB: AABB, playerLane: Lane): Coin[] {
    const collected: Coin[] = [];

    for (const coin of this.coins) {
      if (!coin.isActive()) continue;

      // Quick lane check first
      if (coin.getLane() !== playerLane) continue;

      // AABB intersection check
      const coinAABB = coin.getAABB();
      if (this.aabbIntersects(playerAABB, coinAABB)) {
        collected.push(coin);
        coin.deactivate();
      }
    }

    return collected;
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
   * Get active coin count
   */
  getActiveCount(): number {
    return this.coins.filter(c => c.isActive()).length;
  }

  /**
   * Reset all coins
   */
  reset(): void {
    for (const coin of this.coins) {
      coin.reset();
    }
    this.spawnTimer = 0;
    this.spawnInterval = 500;
    this.nextSpawnZ = -20;
  }
}
