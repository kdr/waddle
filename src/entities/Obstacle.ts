/**
 * Obstacle - Hazard entities that the player must avoid
 *
 * Three types of obstacles:
 * - LOW: Must jump over (crates, logs, small barriers)
 * - HIGH: Must dive/slide under (overhead barriers, branches)
 * - FULL: Must lane change to avoid (trees, pillars, walls)
 *
 * Features:
 * - Poolable for performance
 * - Visual distinction by type
 * - AABB collision detection
 * - World scrolling toward player
 */

import * as THREE from 'three';
import type { Lane, AABB, VerticalState } from '../types';

// Obstacle types determine how to avoid them
export type ObstacleType = 'low' | 'high' | 'full';

// Visual settings per type
const OBSTACLE_CONFIGS: Record<ObstacleType, {
  width: number;
  height: number;
  depth: number;
  color: number;
  yOffset: number;
}> = {
  // Low obstacles - must jump over
  low: {
    width: 1.5,
    height: 0.8,
    depth: 0.8,
    color: 0x8b4513, // Brown (crate/log)
    yOffset: 0.4,    // Sits on ground
  },
  // High obstacles - must dive under
  high: {
    width: 1.8,
    height: 0.6,
    depth: 0.6,
    color: 0x228b22, // Green (branch/barrier)
    yOffset: 1.5,    // Elevated, player height
  },
  // Full obstacles - must change lanes
  full: {
    width: 1.2,
    height: 2.5,
    depth: 1.2,
    color: 0x696969, // Gray (pillar/tree)
    yOffset: 1.25,   // Centered from ground
  },
};

// Lane positions (same as Player/Coin)
const LANE_WIDTH = 2;
const LANE_POSITIONS: Record<Lane, number> = {
  0: -LANE_WIDTH,
  1: 0,
  2: LANE_WIDTH,
};

export class Obstacle {
  private mesh: THREE.Mesh;
  private obstacleType: ObstacleType;
  private lane: Lane;
  private zPosition: number;
  private active: boolean;
  private config: typeof OBSTACLE_CONFIGS[ObstacleType];

  constructor() {
    this.obstacleType = 'low';
    this.lane = 1;
    this.zPosition = 0;
    this.active = false;
    this.config = OBSTACLE_CONFIGS.low;

    this.mesh = this.createMesh();
    this.mesh.visible = false;
  }

  /**
   * Create the obstacle mesh
   */
  private createMesh(): THREE.Mesh {
    // Use box geometry for all obstacle types
    const geometry = new THREE.BoxGeometry(1, 1, 1);

    const material = new THREE.MeshStandardMaterial({
      color: OBSTACLE_CONFIGS.low.color,
      roughness: 0.8,
      metalness: 0.1,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    return mesh;
  }

  /**
   * Update mesh to match obstacle type
   */
  private updateMeshForType(): void {
    const config = OBSTACLE_CONFIGS[this.obstacleType];
    this.config = config;

    // Update scale
    this.mesh.scale.set(config.width, config.height, config.depth);

    // Update material color
    const material = this.mesh.material as THREE.MeshStandardMaterial;
    material.color.setHex(config.color);
  }

  /**
   * Get the Three.js mesh
   */
  getMesh(): THREE.Mesh {
    return this.mesh;
  }

  /**
   * Check if obstacle is active
   */
  isActive(): boolean {
    return this.active;
  }

  /**
   * Get the lane this obstacle is in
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
   * Get obstacle type
   */
  getType(): ObstacleType {
    return this.obstacleType;
  }

  /**
   * Spawn obstacle at specific position
   */
  spawn(type: ObstacleType, lane: Lane, zPosition: number): void {
    this.obstacleType = type;
    this.lane = lane;
    this.zPosition = zPosition;
    this.active = true;
    this.mesh.visible = true;

    // Update mesh appearance
    this.updateMeshForType();

    // Set position
    this.mesh.position.set(
      LANE_POSITIONS[lane],
      this.config.yOffset,
      zPosition
    );
  }

  /**
   * Deactivate and hide the obstacle
   */
  deactivate(): void {
    this.active = false;
    this.mesh.visible = false;
  }

  /**
   * Update obstacle each frame - scroll toward player
   */
  update(deltaTime: number, scrollSpeed: number): void {
    if (!this.active) return;

    const dt = deltaTime / 1000;

    // Move obstacle toward player (world scrolling)
    this.zPosition += scrollSpeed * dt;
    this.mesh.position.z = this.zPosition;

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
    const halfW = this.config.width / 2;
    const halfH = this.config.height / 2;
    const halfD = this.config.depth / 2;

    return {
      minX: pos.x - halfW,
      maxX: pos.x + halfW,
      minY: pos.y - halfH,
      maxY: pos.y + halfH,
      minZ: pos.z - halfD,
      maxZ: pos.z + halfD,
    };
  }

  /**
   * Check if player can avoid this obstacle with their current state
   */
  canAvoid(playerVerticalState: VerticalState): boolean {
    switch (this.obstacleType) {
      case 'low':
        // Low obstacles can be jumped over
        return playerVerticalState === 'jumping' || playerVerticalState === 'falling';
      case 'high':
        // High obstacles can be dove under (or submerged in water)
        return playerVerticalState === 'diving' || playerVerticalState === 'submerged';
      case 'full':
        // Full obstacles require lane change - collision means failure
        return false;
    }
  }

  /**
   * Reset for pooling
   */
  reset(): void {
    this.deactivate();
    this.mesh.scale.set(1, 1, 1);
  }
}

/**
 * ObstacleManager - Handles obstacle spawning and pooling
 */
export class ObstacleManager {
  private obstacles: Obstacle[];
  private spawnTimer: number;
  private spawnInterval: number;
  private nextSpawnZ: number;
  private difficulty: number; // 0-1, increases over time

  constructor(scene: THREE.Scene, poolSize: number = 20) {
    this.obstacles = [];
    this.spawnTimer = 0;
    this.spawnInterval = 2000; // ms between obstacle spawns
    this.nextSpawnZ = -30;
    this.difficulty = 0;

    // Pre-allocate obstacle pool
    for (let i = 0; i < poolSize; i++) {
      const obstacle = new Obstacle();
      this.obstacles.push(obstacle);
      scene.add(obstacle.getMesh());
    }
  }

  /**
   * Get an inactive obstacle from the pool
   */
  private acquireObstacle(): Obstacle | null {
    for (const obstacle of this.obstacles) {
      if (!obstacle.isActive()) {
        return obstacle;
      }
    }
    return null;
  }

  /**
   * Spawn an obstacle
   */
  spawnObstacle(type: ObstacleType, lane: Lane, zPosition: number): Obstacle | null {
    const obstacle = this.acquireObstacle();
    if (obstacle) {
      obstacle.spawn(type, lane, zPosition);
    }
    return obstacle;
  }

  /**
   * Spawn a pattern of obstacles based on current difficulty
   */
  spawnPattern(startZ: number): void {
    // Choose pattern based on difficulty
    const patterns = this.getPatterns();
    const pattern = patterns[Math.floor(Math.random() * patterns.length)];

    switch (pattern) {
      case 'single_low': {
        // Single low obstacle in random lane
        const lane = Math.floor(Math.random() * 3) as Lane;
        this.spawnObstacle('low', lane, startZ);
        break;
      }
      case 'single_high': {
        // Single high obstacle in random lane
        const lane = Math.floor(Math.random() * 3) as Lane;
        this.spawnObstacle('high', lane, startZ);
        break;
      }
      case 'single_full': {
        // Single full obstacle in random lane
        const lane = Math.floor(Math.random() * 3) as Lane;
        this.spawnObstacle('full', lane, startZ);
        break;
      }
      case 'double_low': {
        // Two low obstacles, leaving one lane free
        const freeLane = Math.floor(Math.random() * 3) as Lane;
        for (let i = 0; i < 3; i++) {
          if (i !== freeLane) {
            this.spawnObstacle('low', i as Lane, startZ);
          }
        }
        break;
      }
      case 'double_high': {
        // Two high obstacles, leaving one lane free
        const freeLane = Math.floor(Math.random() * 3) as Lane;
        for (let i = 0; i < 3; i++) {
          if (i !== freeLane) {
            this.spawnObstacle('high', i as Lane, startZ);
          }
        }
        break;
      }
      case 'sequence_low_high': {
        // Low then high in same lane - must jump then dive
        const lane = Math.floor(Math.random() * 3) as Lane;
        this.spawnObstacle('low', lane, startZ);
        this.spawnObstacle('high', lane, startZ - 5);
        break;
      }
      case 'full_pair': {
        // Two full obstacles blocking two lanes
        const freeLane = Math.floor(Math.random() * 3) as Lane;
        for (let i = 0; i < 3; i++) {
          if (i !== freeLane) {
            this.spawnObstacle('full', i as Lane, startZ);
          }
        }
        break;
      }
      case 'mixed': {
        // Mixed types across lanes
        const types: ObstacleType[] = ['low', 'high', 'full'];
        const shuffled = types.sort(() => Math.random() - 0.5);
        const numObstacles = 1 + Math.floor(Math.random() * 2);
        for (let i = 0; i < numObstacles; i++) {
          this.spawnObstacle(shuffled[i], i as Lane, startZ);
        }
        break;
      }
    }
  }

  /**
   * Get available patterns based on difficulty
   */
  private getPatterns(): string[] {
    const basicPatterns = ['single_low', 'single_high', 'single_full'];

    if (this.difficulty < 0.3) {
      return basicPatterns;
    }

    const mediumPatterns = [...basicPatterns, 'double_low', 'double_high'];

    if (this.difficulty < 0.6) {
      return mediumPatterns;
    }

    return [...mediumPatterns, 'sequence_low_high', 'full_pair', 'mixed'];
  }

  /**
   * Update all obstacles and spawn new ones
   */
  update(deltaTime: number, scrollSpeed: number, runDuration: number): void {
    // Update difficulty based on run duration (0-1 over 120 seconds)
    this.difficulty = Math.min(1, runDuration / 120000);

    // Update existing obstacles
    for (const obstacle of this.obstacles) {
      obstacle.update(deltaTime, scrollSpeed);
    }

    // Spawn new patterns periodically
    this.spawnTimer += deltaTime;
    if (this.spawnTimer >= this.spawnInterval) {
      this.spawnTimer = 0;
      this.spawnPattern(this.nextSpawnZ);

      // Random spacing between patterns
      this.nextSpawnZ -= 20 + Math.random() * 15;

      // Gradually decrease spawn interval (more obstacles over time)
      // Start at 2000ms, decrease to minimum 800ms
      const minInterval = 800;
      const intervalReduction = this.difficulty * 1200;
      this.spawnInterval = Math.max(minInterval, 2000 - intervalReduction);
    }
  }

  /**
   * Check collisions with player
   * Returns array of obstacles that collided
   */
  checkCollisions(
    playerAABB: AABB,
    playerLane: Lane,
    playerVerticalState: VerticalState
  ): Obstacle[] {
    const collisions: Obstacle[] = [];

    for (const obstacle of this.obstacles) {
      if (!obstacle.isActive()) continue;

      // Quick lane check first
      if (obstacle.getLane() !== playerLane) continue;

      // AABB intersection check
      const obstacleAABB = obstacle.getAABB();
      if (this.aabbIntersects(playerAABB, obstacleAABB)) {
        // Check if player is avoiding correctly
        if (!obstacle.canAvoid(playerVerticalState)) {
          collisions.push(obstacle);
          obstacle.deactivate(); // Remove after collision
        }
      }
    }

    return collisions;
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
   * Get active obstacle count
   */
  getActiveCount(): number {
    return this.obstacles.filter(o => o.isActive()).length;
  }

  /**
   * Reset all obstacles
   */
  reset(): void {
    for (const obstacle of this.obstacles) {
      obstacle.reset();
    }
    this.spawnTimer = 0;
    this.spawnInterval = 2000;
    this.nextSpawnZ = -30;
    this.difficulty = 0;
  }
}
