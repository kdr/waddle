/**
 * Core game types for Duck Duck Run
 */

// Game Phase FSM states
export type GamePhase = 'loading' | 'title' | 'playing' | 'paused' | 'duckDuckGoose' | 'gameOver';

// Input action types
export type InputAction = 'LANE_LEFT' | 'LANE_RIGHT' | 'JUMP' | 'DIVE' | 'TAP' | 'START';

// Lane positions
export type Lane = 0 | 1 | 2;

// Vertical movement states
export type VerticalState = 'grounded' | 'jumping' | 'falling' | 'diving' | 'submerged';

// Player animation states
export type PlayerAnimation = 'waddle' | 'jump' | 'dive' | 'stumble' | 'idle' | 'flail' | 'swim' | 'submerge';

// Goose AI states
export type GooseState = 'cruise' | 'surge' | 'retreat' | 'catching';

// Power-up types
export type PowerUpType = 'breadTrail' | 'featherFloat' | 'ducklingSquad' | 'goldenEgg' | 'gooseRepellent';

// Environment themes
export type Environment = 'park' | 'farm' | 'city' | 'wetlands';

// Section types for world generation
export type SectionType = 'running' | 'crossing' | 'water' | 'duckDuckGoose';

// Collision types
export type CollisionType = 'coin' | 'obstacle' | 'powerUp' | 'secretEgg';

// Sound IDs
export type SoundId =
  | 'jump' | 'quack' | 'splash' | 'collect' | 'powerUp'
  | 'honk' | 'footstep' | 'ddgChant' | 'gameOver'
  | 'musicPark' | 'musicFarm' | 'musicCity' | 'musicWetlands';

// Entity types for object pooling
export type EntityType = 'section' | 'coin' | 'obstacle' | 'powerUp' | 'duckling';

/**
 * Core game state
 */
export interface GameState {
  phase: GamePhase;
  score: number;
  distance: number;
  coins: number;
  streak: number;
  multiplier: 1 | 2 | 3 | 5;
  gooseDistance: number;
  activePowerUp: PowerUpType | null;
  powerUpTimeRemaining: number;
  runDuration: number;
}

/**
 * Player state
 */
export interface PlayerState {
  lane: Lane;
  targetLane: Lane;
  verticalState: VerticalState;
  verticalVelocity: number;
  animation: PlayerAnimation;
  isInvulnerable: boolean;
  shieldCount: number;
}

/**
 * Goose state data
 */
export interface GooseStateData {
  state: GooseState;
  distance: number;
  baseClosingSpeed: number;
  currentSpeed: number;
  honkVolume: number;
}

/**
 * Swipe detection configuration
 */
export interface SwipeConfig {
  threshold: number;
  restraint: number;
  allowedTime: number;
}

/**
 * Scene configuration
 */
export interface SceneConfig {
  antialias: boolean;
  shadowMapEnabled: boolean;
  pixelRatio: number;
}

/**
 * Entity pool configuration
 */
export interface PoolConfig {
  sections: number;
  coins: number;
  obstacles: number;
  powerUps: number;
  ducklings: number;
}

/**
 * Spatial audio parameters
 */
export interface SpatialParams {
  x: number;
  y: number;
  z: number;
  panningModel: 'HRTF' | 'equalpower';
}

/**
 * AABB for collision detection
 */
export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

/**
 * Collision result
 */
export interface Collision {
  type: CollisionType;
  entityId: string;
  position: { x: number; y: number; z: number };
}

/**
 * State change callback type
 */
export type StateCallback = (state: GameState) => void;
