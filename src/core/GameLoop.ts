/**
 * GameLoop - Central game loop coordinator
 *
 * Responsibilities:
 * - Maintains consistent deltaTime calculation with frame capping
 * - Orchestrates update order: Input → State → Scene → Audio
 * - Pauses on tab blur (Page Visibility API)
 */

export type FrameCallback = (deltaTime: number) => void;

export interface GameLoopService {
  start(): void;
  stop(): void;
  pause(): void;
  resume(): void;
  isRunning(): boolean;
}

const MAX_DELTA_TIME = 100; // Cap deltaTime at 100ms to prevent physics explosion

export class GameLoop implements GameLoopService {
  private running = false;
  private paused = false;
  private lastTime = 0;
  private animationFrameId: number | null = null;
  private callbacks: FrameCallback[] = [];

  constructor() {
    // Bind visibility change handler
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
  }

  /**
   * Register a callback to be called each frame
   */
  addCallback(callback: FrameCallback): void {
    this.callbacks.push(callback);
  }

  /**
   * Remove a registered callback
   */
  removeCallback(callback: FrameCallback): void {
    const index = this.callbacks.indexOf(callback);
    if (index !== -1) {
      this.callbacks.splice(index, 1);
    }
  }

  /**
   * Start the game loop
   */
  start(): void {
    if (this.running) return;

    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();

    // Add visibility change listener
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.tick(this.lastTime);
  }

  /**
   * Stop the game loop completely
   */
  stop(): void {
    this.running = false;
    this.paused = false;

    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }

  /**
   * Pause the game loop (keeps RAF running but skips updates)
   */
  pause(): void {
    this.paused = true;
  }

  /**
   * Resume from pause
   */
  resume(): void {
    if (!this.paused) return;

    this.paused = false;
    // Reset lastTime to prevent huge deltaTime spike
    this.lastTime = performance.now();
  }

  /**
   * Check if the loop is actively running (not stopped)
   */
  isRunning(): boolean {
    return this.running;
  }

  /**
   * Check if the loop is paused
   */
  isPaused(): boolean {
    return this.paused;
  }

  /**
   * Main tick function - called each animation frame
   */
  private tick = (currentTime: number): void => {
    if (!this.running) return;

    // Schedule next frame first
    this.animationFrameId = requestAnimationFrame(this.tick);

    // Skip updates if paused
    if (this.paused) {
      this.lastTime = currentTime;
      return;
    }

    // Calculate deltaTime in milliseconds, capped to prevent physics issues
    let deltaTime = currentTime - this.lastTime;
    deltaTime = Math.min(deltaTime, MAX_DELTA_TIME);
    this.lastTime = currentTime;

    // Execute all registered callbacks with deltaTime
    for (const callback of this.callbacks) {
      callback(deltaTime);
    }
  };

  /**
   * Handle tab visibility changes
   */
  private handleVisibilityChange(): void {
    if (document.hidden) {
      this.pause();
    } else {
      this.resume();
    }
  }
}

// Singleton instance for global access
let gameLoopInstance: GameLoop | null = null;

export function getGameLoop(): GameLoop {
  if (!gameLoopInstance) {
    gameLoopInstance = new GameLoop();
  }
  return gameLoopInstance;
}
