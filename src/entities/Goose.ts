/**
 * Goose - The pursuing antagonist
 *
 * Manages the goose that chases Waddles with:
 * - Distance-based state machine (cruise, surge, retreat, catching)
 * - Base closing speed that increases over run duration
 * - Surge on player stumble, retreat on streaks/power-ups
 * - Visual placeholder (will be replaced with glTF model)
 */

import * as THREE from 'three';
import type { GooseStateData } from '../types';

// Goose positioning
const GOOSE_Y_POSITION = 0.6; // Slightly above ground
const GOOSE_BASE_Z_OFFSET = -5; // Base z position behind player (negative = behind)

// Distance settings
const INITIAL_DISTANCE = 50; // Starting distance behind player
const MIN_DISTANCE = 0; // When goose catches player
const MAX_DISTANCE = 100; // Maximum retreat distance

// Speed settings (units per second)
const BASE_CRUISE_SPEED = 0.5; // Base rate of getting closer
const SPEED_INCREASE_RATE = 0.01; // Speed increase per second of run
const SURGE_SPEED = 15; // How fast goose closes in on stumble
const RETREAT_SPEED = 8; // How fast goose falls back

// State durations (ms)
const SURGE_DURATION = 800;
const RETREAT_DURATION = 500;

// Surge amounts
const STUMBLE_SURGE_AMOUNT = 15; // Distance to close on stumble
const STREAK_RETREAT_AMOUNT = 2; // Small retreat on streak
const POWERUP_RETREAT_AMOUNT = 30; // Large retreat on Goose Repellent

// Visual settings
const GOOSE_BODY_COLOR = 0xffffff; // White
const GOOSE_BEAK_COLOR = 0xff6600; // Orange
const GOOSE_NECK_COLOR = 0x333333; // Dark gray/black neck

export class Goose {
  private mesh: THREE.Group;
  private state: GooseStateData;
  private stateTimer = 0;
  private surgeTarget = 0;
  private retreatTarget = 0;
  private visible = false;

  constructor() {
    this.state = {
      state: 'cruise',
      distance: INITIAL_DISTANCE,
      baseClosingSpeed: BASE_CRUISE_SPEED,
      currentSpeed: BASE_CRUISE_SPEED,
      honkVolume: 0,
    };

    this.mesh = this.createPlaceholderMesh();
    this.updateMeshPosition();
    this.mesh.visible = false; // Hidden until grace period ends
  }

  /**
   * Create a simple placeholder mesh for the goose
   */
  private createPlaceholderMesh(): THREE.Group {
    const group = new THREE.Group();

    // Body - white ellipsoid
    const bodyGeometry = new THREE.SphereGeometry(0.5, 16, 16);
    bodyGeometry.scale(1.2, 0.8, 1.5);
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: GOOSE_BODY_COLOR });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.position.y = 0;
    body.castShadow = true;
    group.add(body);

    // Neck - dark elongated cylinder angled forward
    const neckGeometry = new THREE.CylinderGeometry(0.12, 0.15, 0.8, 8);
    const neckMaterial = new THREE.MeshStandardMaterial({ color: GOOSE_NECK_COLOR });
    const neck = new THREE.Mesh(neckGeometry, neckMaterial);
    neck.position.set(0, 0.3, 0.5);
    neck.rotation.x = -Math.PI / 4; // Angle forward aggressively
    neck.castShadow = true;
    group.add(neck);

    // Head - small white sphere
    const headGeometry = new THREE.SphereGeometry(0.18, 12, 12);
    const headMaterial = new THREE.MeshStandardMaterial({ color: GOOSE_BODY_COLOR });
    const head = new THREE.Mesh(headGeometry, headMaterial);
    head.position.set(0, 0.65, 0.85);
    head.castShadow = true;
    group.add(head);

    // Beak - orange cone pointing forward
    const beakGeometry = new THREE.ConeGeometry(0.08, 0.25, 8);
    const beakMaterial = new THREE.MeshStandardMaterial({ color: GOOSE_BEAK_COLOR });
    const beak = new THREE.Mesh(beakGeometry, beakMaterial);
    beak.position.set(0, 0.62, 1.05);
    beak.rotation.x = Math.PI / 2;
    group.add(beak);

    // Eyes - small black spheres (angry looking)
    const eyeGeometry = new THREE.SphereGeometry(0.04, 8, 8);
    const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0x000000 });

    const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    leftEye.position.set(-0.08, 0.72, 0.9);
    group.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    rightEye.position.set(0.08, 0.72, 0.9);
    group.add(rightEye);

    // Wings - half spread for menacing look
    const wingGeometry = new THREE.BoxGeometry(0.8, 0.1, 0.4);
    const wingMaterial = new THREE.MeshStandardMaterial({ color: GOOSE_BODY_COLOR });

    const leftWing = new THREE.Mesh(wingGeometry, wingMaterial);
    leftWing.position.set(-0.5, 0.1, -0.1);
    leftWing.rotation.z = Math.PI / 6; // Angle outward
    leftWing.castShadow = true;
    group.add(leftWing);

    const rightWing = new THREE.Mesh(wingGeometry, wingMaterial);
    rightWing.position.set(0.5, 0.1, -0.1);
    rightWing.rotation.z = -Math.PI / 6;
    rightWing.castShadow = true;
    group.add(rightWing);

    return group;
  }

  /**
   * Get the Three.js mesh
   */
  getMesh(): THREE.Group {
    return this.mesh;
  }

  /**
   * Get current goose state
   */
  getState(): Readonly<GooseStateData> {
    return this.state;
  }

  /**
   * Show the goose (called after grace period)
   */
  show(): void {
    this.visible = true;
    this.mesh.visible = true;
  }

  /**
   * Check if goose is visible
   */
  isVisible(): boolean {
    return this.visible;
  }

  /**
   * Update goose each frame
   */
  update(deltaTime: number, runDuration: number): void {
    if (!this.visible) return;

    const dt = deltaTime / 1000; // Convert to seconds

    // Update base closing speed over time
    this.state.baseClosingSpeed = BASE_CRUISE_SPEED + (runDuration / 1000) * SPEED_INCREASE_RATE;

    // Update state machine
    this.updateStateMachine(deltaTime);

    // Apply movement based on state
    this.applyMovement(dt);

    // Update visual position
    this.updateMeshPosition();

    // Update honk volume based on proximity
    this.updateHonkVolume();

    // Check for catch
    if (this.state.distance <= MIN_DISTANCE) {
      this.state.state = 'catching';
    }
  }

  /**
   * Update the state machine
   */
  private updateStateMachine(deltaTime: number): void {
    switch (this.state.state) {
      case 'surge':
        this.stateTimer += deltaTime;
        if (this.stateTimer >= SURGE_DURATION || this.state.distance <= this.surgeTarget) {
          this.state.state = 'cruise';
          this.stateTimer = 0;
        }
        break;

      case 'retreat':
        this.stateTimer += deltaTime;
        if (this.stateTimer >= RETREAT_DURATION || this.state.distance >= this.retreatTarget) {
          this.state.state = 'cruise';
          this.stateTimer = 0;
        }
        break;

      case 'catching':
        // Stay in catching state until reset
        break;

      case 'cruise':
      default:
        // Normal cruising - just slowly close in
        break;
    }
  }

  /**
   * Apply movement based on current state
   */
  private applyMovement(dt: number): void {
    switch (this.state.state) {
      case 'surge':
        // Rapidly close distance
        this.state.currentSpeed = SURGE_SPEED;
        this.state.distance = Math.max(MIN_DISTANCE, this.state.distance - SURGE_SPEED * dt);
        break;

      case 'retreat':
        // Fall back
        this.state.currentSpeed = -RETREAT_SPEED;
        this.state.distance = Math.min(MAX_DISTANCE, this.state.distance + RETREAT_SPEED * dt);
        break;

      case 'cruise':
        // Slowly close in
        this.state.currentSpeed = this.state.baseClosingSpeed;
        this.state.distance = Math.max(MIN_DISTANCE, this.state.distance - this.state.baseClosingSpeed * dt);
        break;

      case 'catching':
        // No movement - goose has caught player
        this.state.currentSpeed = 0;
        break;
    }
  }

  /**
   * Update mesh position based on distance
   */
  private updateMeshPosition(): void {
    // Position goose behind player
    // Distance maps to z position (higher distance = further behind)
    const zPos = GOOSE_BASE_Z_OFFSET - (this.state.distance * 0.1);
    this.mesh.position.set(0, GOOSE_Y_POSITION, zPos);

    // Scale based on distance for depth perception
    const scale = Math.max(0.3, 1 - (this.state.distance * 0.01));
    this.mesh.scale.setScalar(scale);
  }

  /**
   * Update honk volume based on distance (0-1)
   */
  private updateHonkVolume(): void {
    // Closer = louder
    // At distance 50, volume is 0.2
    // At distance 10, volume is 0.8
    // At distance 0, volume is 1.0
    this.state.honkVolume = Math.min(1, Math.max(0, 1 - (this.state.distance / 60)));
  }

  /**
   * Trigger surge toward player (called on stumble)
   */
  surge(): void {
    if (this.state.state === 'catching') return;

    this.state.state = 'surge';
    this.stateTimer = 0;
    this.surgeTarget = Math.max(MIN_DISTANCE, this.state.distance - STUMBLE_SURGE_AMOUNT);
  }

  /**
   * Trigger retreat (called on streak or power-up)
   */
  retreat(amount: number): void {
    if (this.state.state === 'catching') return;

    this.state.state = 'retreat';
    this.stateTimer = 0;
    this.retreatTarget = Math.min(MAX_DISTANCE, this.state.distance + amount);
  }

  /**
   * Retreat a small amount for coin streak
   */
  retreatForStreak(): void {
    this.retreat(STREAK_RETREAT_AMOUNT);
  }

  /**
   * Retreat a large amount for Goose Repellent power-up
   */
  retreatForPowerUp(): void {
    this.retreat(POWERUP_RETREAT_AMOUNT);
  }

  /**
   * Check if goose has caught the player
   */
  hasCaughtPlayer(): boolean {
    return this.state.state === 'catching' || this.state.distance <= MIN_DISTANCE;
  }

  /**
   * Reset goose to initial state
   */
  reset(): void {
    this.state = {
      state: 'cruise',
      distance: INITIAL_DISTANCE,
      baseClosingSpeed: BASE_CRUISE_SPEED,
      currentSpeed: BASE_CRUISE_SPEED,
      honkVolume: 0,
    };
    this.stateTimer = 0;
    this.visible = false;
    this.mesh.visible = false;
    this.updateMeshPosition();
  }

  /**
   * Get distance for UI/state display
   */
  getDistance(): number {
    return this.state.distance;
  }
}
