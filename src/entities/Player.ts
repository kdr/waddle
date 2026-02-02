/**
 * Player - Waddles character controller
 *
 * Manages the player duck character with:
 * - Three-lane positioning
 * - Jump and dive mechanics
 * - Visual placeholder (will be replaced with glTF model)
 */

import * as THREE from 'three';
import type { Lane, PlayerState, InputAction } from '../types';

// Lane positions in world space
const LANE_WIDTH = 2;
const LANE_POSITIONS: Record<Lane, number> = {
  0: -LANE_WIDTH,
  1: 0,
  2: LANE_WIDTH,
};

// Movement settings
const LANE_SWITCH_SPEED = 10; // Units per second for smooth lane transition
const JUMP_VELOCITY = 12;
const GRAVITY = -30;
const GROUND_Y = 0.5; // Half the character height
const DIVE_DURATION = 500; // ms
const SUBMERGE_DURATION = 800; // ms - longer than dive for water sections
const WATER_Y = 0.2; // Lower position when submerged

// Placeholder colors
const DUCK_BODY_COLOR = 0xffdd00;
const DUCK_BEAK_COLOR = 0xff8800;

export class Player {
  private mesh: THREE.Group;
  private state: PlayerState;
  private diveTimer = 0;
  private submergeTimer = 0;
  private inWaterSection = false;

  constructor() {
    this.state = {
      lane: 1,
      targetLane: 1,
      verticalState: 'grounded',
      verticalVelocity: 0,
      animation: 'idle',
      isInvulnerable: false,
      shieldCount: 0,
    };

    this.mesh = this.createPlaceholderMesh();
    this.mesh.position.set(LANE_POSITIONS[1], GROUND_Y, 0);
  }

  /**
   * Create a simple placeholder mesh for Waddles
   */
  private createPlaceholderMesh(): THREE.Group {
    const group = new THREE.Group();

    // Body - yellow sphere
    const bodyGeometry = new THREE.SphereGeometry(0.4, 16, 16);
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: DUCK_BODY_COLOR });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.position.y = 0;
    body.castShadow = true;
    group.add(body);

    // Head - smaller yellow sphere
    const headGeometry = new THREE.SphereGeometry(0.25, 16, 16);
    const headMaterial = new THREE.MeshStandardMaterial({ color: DUCK_BODY_COLOR });
    const head = new THREE.Mesh(headGeometry, headMaterial);
    head.position.set(0, 0.45, 0.15);
    head.castShadow = true;
    group.add(head);

    // Beak - orange cone
    const beakGeometry = new THREE.ConeGeometry(0.1, 0.2, 8);
    const beakMaterial = new THREE.MeshStandardMaterial({ color: DUCK_BEAK_COLOR });
    const beak = new THREE.Mesh(beakGeometry, beakMaterial);
    beak.position.set(0, 0.45, 0.4);
    beak.rotation.x = Math.PI / 2;
    group.add(beak);

    // Eyes - small black spheres
    const eyeGeometry = new THREE.SphereGeometry(0.05, 8, 8);
    const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0x000000 });

    const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    leftEye.position.set(-0.1, 0.52, 0.3);
    group.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    rightEye.position.set(0.1, 0.52, 0.3);
    group.add(rightEye);

    return group;
  }

  /**
   * Get the Three.js mesh
   */
  getMesh(): THREE.Group {
    return this.mesh;
  }

  /**
   * Get current player state
   */
  getState(): Readonly<PlayerState> {
    return this.state;
  }

  /**
   * Apply an input action to the player
   */
  applyAction(action: InputAction): void {
    switch (action) {
      case 'LANE_LEFT':
        if (this.state.lane > 0) {
          this.state.targetLane = (this.state.lane - 1) as Lane;
        }
        break;

      case 'LANE_RIGHT':
        if (this.state.lane < 2) {
          this.state.targetLane = (this.state.lane + 1) as Lane;
        }
        break;

      case 'JUMP':
        if (this.state.verticalState === 'grounded') {
          this.state.verticalState = 'jumping';
          this.state.verticalVelocity = JUMP_VELOCITY;
          this.state.animation = 'jump';
        }
        break;

      case 'DIVE':
        if (this.state.verticalState === 'grounded' || this.state.verticalState === 'jumping') {
          if (this.inWaterSection) {
            // In water: submerge instead of dive
            this.state.verticalState = 'submerged';
            this.state.verticalVelocity = 0;
            this.state.animation = 'submerge';
            this.submergeTimer = 0;
          } else {
            // On land: normal dive
            this.state.verticalState = 'diving';
            this.state.verticalVelocity = 0;
            this.state.animation = 'dive';
            this.diveTimer = 0;
          }
        }
        break;
    }
  }

  /**
   * Update player each frame
   */
  update(deltaTime: number): void {
    const dt = deltaTime / 1000; // Convert to seconds

    // Update horizontal position (lane switching)
    this.updateLanePosition(dt);

    // Update vertical position (jump/dive)
    this.updateVerticalPosition(dt);

    // Update animation state
    this.updateAnimation();
  }

  /**
   * Smooth lane transition
   */
  private updateLanePosition(dt: number): void {
    const targetX = LANE_POSITIONS[this.state.targetLane];
    const currentX = this.mesh.position.x;
    const diff = targetX - currentX;

    if (Math.abs(diff) < 0.01) {
      this.mesh.position.x = targetX;
      this.state.lane = this.state.targetLane;
    } else {
      const moveAmount = Math.sign(diff) * LANE_SWITCH_SPEED * dt;
      if (Math.abs(moveAmount) > Math.abs(diff)) {
        this.mesh.position.x = targetX;
        this.state.lane = this.state.targetLane;
      } else {
        this.mesh.position.x += moveAmount;
      }
    }
  }

  /**
   * Handle vertical movement (jumping, falling, diving)
   */
  private updateVerticalPosition(dt: number): void {
    const deltaMs = dt * 1000;

    switch (this.state.verticalState) {
      case 'jumping':
      case 'falling':
        // Apply gravity
        this.state.verticalVelocity += GRAVITY * dt;
        this.mesh.position.y += this.state.verticalVelocity * dt;

        // Check for landing
        if (this.mesh.position.y <= GROUND_Y) {
          this.mesh.position.y = GROUND_Y;
          this.state.verticalState = 'grounded';
          this.state.verticalVelocity = 0;
          this.state.animation = 'waddle';
        } else if (this.state.verticalVelocity < 0 && this.state.verticalState === 'jumping') {
          this.state.verticalState = 'falling';
        }
        break;

      case 'diving':
        // Dive has a fixed duration
        this.diveTimer += deltaMs;

        // Scale down the mesh during dive
        this.mesh.scale.y = 0.5;
        this.mesh.position.y = GROUND_Y * 0.5;

        if (this.diveTimer >= DIVE_DURATION) {
          this.state.verticalState = 'grounded';
          this.mesh.scale.y = 1;
          this.mesh.position.y = GROUND_Y;
          this.state.animation = 'waddle';
        }
        break;

      case 'submerged':
        // Submerge in water - longer duration, lower position
        this.submergeTimer += deltaMs;

        // Lower into the water and scale down
        this.mesh.scale.y = 0.4;
        this.mesh.position.y = WATER_Y;

        // Visual effect: slight opacity change could be added here
        // For now, just lower position indicates underwater

        if (this.submergeTimer >= SUBMERGE_DURATION) {
          this.state.verticalState = 'grounded';
          this.mesh.scale.y = 1;
          this.mesh.position.y = GROUND_Y;
          this.state.animation = this.inWaterSection ? 'swim' : 'waddle';
        }
        break;

      case 'grounded':
        // Ensure on ground
        this.mesh.position.y = GROUND_Y;
        break;
    }
  }

  /**
   * Update animation based on state
   */
  private updateAnimation(): void {
    if (this.state.verticalState === 'grounded') {
      this.state.animation = this.inWaterSection ? 'swim' : 'waddle';
    }
    // Other animation states are set when the action is triggered
  }

  /**
   * Set whether player is in a water section
   */
  setInWaterSection(inWater: boolean): void {
    this.inWaterSection = inWater;
    // Update animation if grounded
    if (this.state.verticalState === 'grounded') {
      this.state.animation = inWater ? 'swim' : 'waddle';
    }
  }

  /**
   * Check if player is currently submerged
   */
  isSubmerged(): boolean {
    return this.state.verticalState === 'submerged';
  }

  /**
   * Trigger stumble (on obstacle hit)
   */
  triggerStumble(): void {
    this.state.animation = 'stumble';
    // Brief invulnerability
    this.state.isInvulnerable = true;
    setTimeout(() => {
      this.state.isInvulnerable = false;
      this.state.animation = 'waddle';
    }, 500);
  }

  /**
   * Add shield(s) from power-ups
   */
  addShield(count: number): void {
    this.state.shieldCount += count;
  }

  /**
   * Consume a shield if available
   */
  consumeShield(): boolean {
    if (this.state.shieldCount > 0) {
      this.state.shieldCount--;
      return true;
    }
    return false;
  }

  /**
   * Reset player to initial state
   */
  reset(): void {
    this.state = {
      lane: 1,
      targetLane: 1,
      verticalState: 'grounded',
      verticalVelocity: 0,
      animation: 'idle',
      isInvulnerable: false,
      shieldCount: 0,
    };

    this.mesh.position.set(LANE_POSITIONS[1], GROUND_Y, 0);
    this.mesh.scale.set(1, 1, 1);
    this.diveTimer = 0;
    this.submergeTimer = 0;
    this.inWaterSection = false;
  }

  /**
   * Get AABB for collision detection
   */
  getAABB() {
    const pos = this.mesh.position;
    const halfWidth = 0.3;
    const isLow = this.state.verticalState === 'diving' || this.state.verticalState === 'submerged';
    const halfHeight = isLow ? 0.2 : 0.4;
    const halfDepth = 0.3;

    return {
      minX: pos.x - halfWidth,
      maxX: pos.x + halfWidth,
      minY: pos.y - halfHeight,
      maxY: pos.y + halfHeight,
      minZ: pos.z - halfDepth,
      maxZ: pos.z + halfDepth,
    };
  }
}
