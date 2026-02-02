/**
 * InputManager - Unified input handling for touch and keyboard
 *
 * Responsibilities:
 * - Detects swipe gestures using PointerEvents
 * - Maps keyboard keys to actions
 * - Buffers inputs for 200ms to prevent dropped actions
 * - Normalizes all inputs to unified action enum
 */

import type { InputAction, SwipeConfig } from '../types';

const DEFAULT_SWIPE_CONFIG: SwipeConfig = {
  threshold: 50,      // Minimum swipe distance in pixels
  restraint: 100,     // Maximum perpendicular distance
  allowedTime: 300,   // Maximum time for swipe in ms
};

const INPUT_BUFFER_DURATION = 200; // ms

interface BufferedAction {
  action: InputAction;
  timestamp: number;
}

interface SwipeState {
  startX: number;
  startY: number;
  startTime: number;
  active: boolean;
}

export interface InputManagerService {
  initialize(element: HTMLElement): void;
  pollActions(): InputAction[];
  setEnabled(enabled: boolean): void;
  getConfig(): SwipeConfig;
  setConfig(config: Partial<SwipeConfig>): void;
}

export class InputManager implements InputManagerService {
  private config: SwipeConfig;
  private enabled = true;
  private element: HTMLElement | null = null;
  private actionBuffer: BufferedAction[] = [];
  private swipeState: SwipeState = {
    startX: 0,
    startY: 0,
    startTime: 0,
    active: false,
  };

  // Bound handlers for cleanup
  private boundHandlePointerDown: (e: PointerEvent) => void;
  private boundHandlePointerUp: (e: PointerEvent) => void;
  private boundHandleKeyDown: (e: KeyboardEvent) => void;

  constructor(config: Partial<SwipeConfig> = {}) {
    this.config = { ...DEFAULT_SWIPE_CONFIG, ...config };

    // Bind handlers
    this.boundHandlePointerDown = this.handlePointerDown.bind(this);
    this.boundHandlePointerUp = this.handlePointerUp.bind(this);
    this.boundHandleKeyDown = this.handleKeyDown.bind(this);
  }

  /**
   * Initialize input handlers on the given element
   */
  initialize(element: HTMLElement): void {
    this.element = element;

    // Add touch-action CSS to prevent browser gestures
    element.style.touchAction = 'pan-y';

    // Pointer events for swipe detection
    element.addEventListener('pointerdown', this.boundHandlePointerDown);
    element.addEventListener('pointerup', this.boundHandlePointerUp);
    element.addEventListener('pointercancel', this.boundHandlePointerUp);

    // Keyboard events on document
    document.addEventListener('keydown', this.boundHandleKeyDown);
  }

  /**
   * Clean up event listeners
   */
  destroy(): void {
    if (this.element) {
      this.element.removeEventListener('pointerdown', this.boundHandlePointerDown);
      this.element.removeEventListener('pointerup', this.boundHandlePointerUp);
      this.element.removeEventListener('pointercancel', this.boundHandlePointerUp);
    }
    document.removeEventListener('keydown', this.boundHandleKeyDown);
    this.element = null;
  }

  /**
   * Poll and clear all buffered actions
   */
  pollActions(): InputAction[] {
    const now = performance.now();

    // Filter out expired actions and extract action types
    const validActions = this.actionBuffer
      .filter(buffered => now - buffered.timestamp < INPUT_BUFFER_DURATION)
      .map(buffered => buffered.action);

    // Clear the buffer
    this.actionBuffer = [];

    return validActions;
  }

  /**
   * Enable or disable input processing
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.actionBuffer = [];
      this.swipeState.active = false;
    }
  }

  /**
   * Get current swipe configuration
   */
  getConfig(): SwipeConfig {
    return { ...this.config };
  }

  /**
   * Update swipe configuration
   */
  setConfig(config: Partial<SwipeConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Buffer an action with timestamp
   */
  private bufferAction(action: InputAction): void {
    this.actionBuffer.push({
      action,
      timestamp: performance.now(),
    });
  }

  /**
   * Handle pointer down - start swipe tracking
   */
  private handlePointerDown(e: PointerEvent): void {
    if (!this.enabled) return;

    this.swipeState = {
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      active: true,
    };
  }

  /**
   * Handle pointer up - detect swipe or tap
   */
  private handlePointerUp(e: PointerEvent): void {
    if (!this.enabled || !this.swipeState.active) return;

    const elapsed = performance.now() - this.swipeState.startTime;
    const distX = e.clientX - this.swipeState.startX;
    const distY = e.clientY - this.swipeState.startY;
    const absDistX = Math.abs(distX);
    const absDistY = Math.abs(distY);

    this.swipeState.active = false;

    // Check if this is a valid swipe within time limit
    if (elapsed <= this.config.allowedTime) {
      // Horizontal swipe
      if (absDistX >= this.config.threshold && absDistY <= this.config.restraint) {
        if (distX > 0) {
          this.bufferAction('LANE_RIGHT');
        } else {
          this.bufferAction('LANE_LEFT');
        }
        return;
      }

      // Vertical swipe
      if (absDistY >= this.config.threshold && absDistX <= this.config.restraint) {
        if (distY < 0) {
          this.bufferAction('JUMP');
        } else {
          this.bufferAction('DIVE');
        }
        return;
      }

      // Small movement = tap
      if (absDistX < this.config.threshold && absDistY < this.config.threshold) {
        this.bufferAction('TAP');
        this.bufferAction('START'); // TAP also triggers START for title screen
      }
    }
  }

  /**
   * Handle keyboard input
   */
  private handleKeyDown(e: KeyboardEvent): void {
    if (!this.enabled) return;

    // Prevent default for game keys
    const gameKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '];
    if (gameKeys.includes(e.key)) {
      e.preventDefault();
    }

    switch (e.key) {
      case 'ArrowLeft':
        this.bufferAction('LANE_LEFT');
        break;
      case 'ArrowRight':
        this.bufferAction('LANE_RIGHT');
        break;
      case 'ArrowUp':
      case ' ':
        this.bufferAction('JUMP');
        this.bufferAction('START'); // Also trigger START for title screen
        break;
      case 'ArrowDown':
        this.bufferAction('DIVE');
        break;
      case 'Enter':
        this.bufferAction('START');
        this.bufferAction('TAP');
        break;
      default:
        // Any other key can start the game from title
        this.bufferAction('START');
    }
  }
}

// Singleton instance
let inputManagerInstance: InputManager | null = null;

export function getInputManager(): InputManager {
  if (!inputManagerInstance) {
    inputManagerInstance = new InputManager();
  }
  return inputManagerInstance;
}
