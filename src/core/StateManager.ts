/**
 * StateManager - Game state and phase management
 *
 * Responsibilities:
 * - Owns GamePhase state machine (Loading, Title, Playing, Paused, DuckDuckGoose, GameOver)
 * - Aggregates game state (score, distance, coins, streak, goose distance)
 * - Emits state change events for UI updates
 */

import type { GameState, GamePhase, InputAction, StateCallback, PowerUpType } from '../types';

const INITIAL_STATE: GameState = {
  phase: 'loading',
  score: 0,
  distance: 0,
  coins: 0,
  streak: 0,
  multiplier: 1,
  gooseDistance: 100, // Initial distance in world units
  activePowerUp: null,
  powerUpTimeRemaining: 0,
  runDuration: 0,
};

// Multiplier thresholds
const STREAK_THRESHOLDS = {
  x2: 10,
  x3: 25,
  x5: 50,
};

// Grace period before goose appears (in ms)
const GOOSE_GRACE_PERIOD = 3000;

export interface StateManagerService {
  getState(): Readonly<GameState>;
  transition(to: GamePhase): void;
  update(deltaTime: number, actions: InputAction[]): void;
  subscribe(callback: StateCallback): () => void;
}

export class StateManager implements StateManagerService {
  private state: GameState;
  private subscribers: Set<StateCallback> = new Set();
  private graceTimer = 0;
  private gooseActive = false;

  constructor() {
    this.state = { ...INITIAL_STATE };
  }

  /**
   * Get current game state (read-only)
   */
  getState(): Readonly<GameState> {
    return this.state;
  }

  /**
   * Transition to a new game phase
   */
  transition(to: GamePhase): void {
    const from = this.state.phase;

    // Validate transition
    if (!this.isValidTransition(from, to)) {
      console.warn(`Invalid state transition: ${from} -> ${to}`);
      return;
    }

    // Handle phase-specific logic
    if (to === 'playing' && from === 'title') {
      this.startRun();
    } else if (to === 'playing' && from === 'gameOver') {
      this.resetRun();
    } else if (to === 'gameOver') {
      this.endRun();
    }

    this.state = { ...this.state, phase: to };
    this.notifySubscribers();
  }

  /**
   * Update game state each frame
   */
  update(deltaTime: number, _actions: InputAction[]): void {
    if (this.state.phase !== 'playing' && this.state.phase !== 'duckDuckGoose') {
      return;
    }

    // Update run duration
    this.state.runDuration += deltaTime;

    // Handle grace period before goose appears
    if (!this.gooseActive) {
      this.graceTimer += deltaTime;
      if (this.graceTimer >= GOOSE_GRACE_PERIOD) {
        this.gooseActive = true;
      }
    }

    // Update distance based on time (will be refined with actual scroll speed)
    const distanceIncrement = deltaTime * 0.01; // ~10 units per second base speed
    this.state.distance += distanceIncrement;

    // Update score based on distance
    this.state.score = Math.floor(this.state.distance * 10);

    // Update power-up timer
    if (this.state.activePowerUp && this.state.powerUpTimeRemaining > 0) {
      this.state.powerUpTimeRemaining -= deltaTime;
      if (this.state.powerUpTimeRemaining <= 0) {
        this.clearPowerUp();
      }
    }

    this.notifySubscribers();
  }

  /**
   * Subscribe to state changes
   */
  subscribe(callback: StateCallback): () => void {
    this.subscribers.add(callback);
    return () => this.subscribers.delete(callback);
  }

  /**
   * Add coins and update streak multiplier
   */
  collectCoin(value: number = 1): void {
    this.state.streak += 1;
    this.updateMultiplier();

    const coinValue = value * this.state.multiplier;
    this.state.coins += coinValue;
    this.state.score += coinValue * 10;

    this.notifySubscribers();
  }

  /**
   * Reset streak on miss or obstacle hit
   */
  breakStreak(): void {
    this.state.streak = 0;
    this.state.multiplier = 1;
    this.notifySubscribers();
  }

  /**
   * Apply power-up effect
   */
  applyPowerUp(type: PowerUpType, duration: number): void {
    this.state.activePowerUp = type;
    this.state.powerUpTimeRemaining = duration;
    this.notifySubscribers();
  }

  /**
   * Modify goose distance
   */
  modifyGooseDistance(amount: number): void {
    this.state.gooseDistance = Math.max(0, this.state.gooseDistance + amount);

    if (this.state.gooseDistance <= 0) {
      this.transition('gameOver');
    }

    this.notifySubscribers();
  }

  /**
   * Check if goose has appeared yet
   */
  isGooseActive(): boolean {
    return this.gooseActive;
  }

  /**
   * Transition to loading complete
   */
  finishLoading(): void {
    if (this.state.phase === 'loading') {
      this.transition('title');
    }
  }

  // Private methods

  private isValidTransition(from: GamePhase, to: GamePhase): boolean {
    const validTransitions: Record<GamePhase, GamePhase[]> = {
      loading: ['title'],
      title: ['playing'],
      playing: ['paused', 'duckDuckGoose', 'gameOver'],
      paused: ['playing'],
      duckDuckGoose: ['playing'],
      gameOver: ['playing', 'title'],
    };

    return validTransitions[from]?.includes(to) ?? false;
  }

  private startRun(): void {
    this.graceTimer = 0;
    this.gooseActive = false;
  }

  private resetRun(): void {
    this.state = {
      ...INITIAL_STATE,
      phase: 'playing',
    };
    this.graceTimer = 0;
    this.gooseActive = false;
  }

  private endRun(): void {
    // Save high score to localStorage
    const highScore = this.getHighScore();
    if (this.state.score > highScore) {
      localStorage.setItem('duckDuckRun_highScore', String(this.state.score));
    }

    // Save best distance
    const bestDistance = this.getBestDistance();
    const currentDistance = Math.floor(this.state.distance);
    if (currentDistance > bestDistance) {
      localStorage.setItem('duckDuckRun_bestDistance', String(currentDistance));
    }

    // Add coins to lifetime total
    const lifetimeCoins = this.getLifetimeCoins();
    localStorage.setItem('duckDuckRun_lifetimeCoins', String(lifetimeCoins + this.state.coins));

    // Increment total runs
    const totalRuns = this.getTotalRuns();
    localStorage.setItem('duckDuckRun_totalRuns', String(totalRuns + 1));
  }

  private updateMultiplier(): void {
    if (this.state.streak >= STREAK_THRESHOLDS.x5) {
      this.state.multiplier = 5;
    } else if (this.state.streak >= STREAK_THRESHOLDS.x3) {
      this.state.multiplier = 3;
    } else if (this.state.streak >= STREAK_THRESHOLDS.x2) {
      this.state.multiplier = 2;
    } else {
      this.state.multiplier = 1;
    }
  }

  private clearPowerUp(): void {
    this.state.activePowerUp = null;
    this.state.powerUpTimeRemaining = 0;
  }

  private notifySubscribers(): void {
    for (const callback of this.subscribers) {
      callback(this.state);
    }
  }

  /**
   * Get high score from localStorage
   */
  getHighScore(): number {
    const stored = localStorage.getItem('duckDuckRun_highScore');
    return stored ? parseInt(stored, 10) : 0;
  }

  /**
   * Get lifetime coins from localStorage
   */
  getLifetimeCoins(): number {
    const stored = localStorage.getItem('duckDuckRun_lifetimeCoins');
    return stored ? parseInt(stored, 10) : 0;
  }

  /**
   * Get total runs from localStorage
   */
  getTotalRuns(): number {
    const stored = localStorage.getItem('duckDuckRun_totalRuns');
    return stored ? parseInt(stored, 10) : 0;
  }

  /**
   * Get best distance from localStorage
   */
  getBestDistance(): number {
    const stored = localStorage.getItem('duckDuckRun_bestDistance');
    return stored ? parseInt(stored, 10) : 0;
  }
}

// Singleton instance
let stateManagerInstance: StateManager | null = null;

export function getStateManager(): StateManager {
  if (!stateManagerInstance) {
    stateManagerInstance = new StateManager();
  }
  return stateManagerInstance;
}
