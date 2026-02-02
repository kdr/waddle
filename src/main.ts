/**
 * Duck Duck Run - Main Entry Point
 *
 * Initializes and coordinates all game systems:
 * - GameLoop for frame updates
 * - StateManager for game state
 * - InputManager for player input
 * - SceneManager for Three.js rendering
 * - Player entity
 * - Goose entity (pursuer)
 * - CoinManager for collectibles
 * - Ground/world
 */

import { getGameLoop } from './core/GameLoop';
import { getStateManager } from './core/StateManager';
import { getInputManager } from './input/InputManager';
import { getSceneManager } from './rendering/SceneManager';
import { getAudioManager } from './audio/AudioManager';
import { Player } from './entities/Player';
import { Goose } from './entities/Goose';
import { CoinManager } from './entities/Coin';
import { ObstacleManager } from './entities/Obstacle';
import { PowerUpManager, POWERUP_DURATIONS } from './entities/PowerUp';
import { Ground } from './world/Ground';
import { SectionManager } from './world/Section';
import type { GameState, InputAction, PowerUpType, SectionType } from './types';

// DOM Elements
const gameContainer = document.getElementById('game-container')!;
const loadingElement = document.getElementById('loading')!;
const titleScreen = document.getElementById('title-screen')!;
const hudElement = document.getElementById('hud')!;
const scoreElement = document.getElementById('score')!;
const distanceElement = document.getElementById('distance')!;

// Game systems
const gameLoop = getGameLoop();
const stateManager = getStateManager();
const inputManager = getInputManager();
const sceneManager = getSceneManager();
const audioManager = getAudioManager();

// Game entities
let player: Player;
let goose: Goose;
let coinManager: CoinManager;
let obstacleManager: ObstacleManager;
let powerUpManager: PowerUpManager;
let sectionManager: SectionManager;
let ground: Ground;

// Active power-up state
let activePowerUp: PowerUpType | null = null;
let powerUpTimeRemaining: number = 0;

// Current section tracking
let currentSectionType: SectionType = 'running';

// Game constants
const BASE_SCROLL_SPEED = 10; // Units per second

/**
 * Initialize the game
 */
async function init(): Promise<void> {
  console.log('Duck Duck Run - Initializing...');

  // Initialize scene manager with the game container
  sceneManager.initialize(gameContainer);

  // Initialize input manager
  inputManager.initialize(gameContainer);

  // Create game entities
  player = new Player();
  goose = new Goose();
  ground = new Ground();

  // Create coin manager with scene for pooling
  coinManager = new CoinManager(sceneManager.getScene(), 30);

  // Create obstacle manager with scene for pooling
  obstacleManager = new ObstacleManager(sceneManager.getScene(), 20);

  // Create power-up manager with scene for pooling
  powerUpManager = new PowerUpManager(sceneManager.getScene(), 10);

  // Create section manager for world generation
  sectionManager = new SectionManager(sceneManager.getScene(), 5);

  // Add entities to scene
  sceneManager.add(player.getMesh());
  sceneManager.add(goose.getMesh());
  sceneManager.add(ground.getMesh());

  // Subscribe to state changes for UI updates
  stateManager.subscribe(handleStateChange);

  // Register game loop callbacks
  gameLoop.addCallback(update);
  gameLoop.addCallback(render);

  // Simulate asset loading (in real implementation, load glTF models here)
  await simulateAssetLoading();

  // Transition to title screen
  stateManager.finishLoading();

  // Start the game loop
  gameLoop.start();

  console.log('Duck Duck Run - Ready!');
}

/**
 * Simulate asset loading delay
 */
async function simulateAssetLoading(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 500));
}

/**
 * Calculate current scroll speed based on run duration
 */
function getScrollSpeed(runDuration: number): number {
  // Gradually increase speed over time
  const speedMultiplier = 1 + (runDuration / 1000) * 0.01; // +1% per second
  return BASE_SCROLL_SPEED * speedMultiplier;
}

/**
 * Main update function - called each frame
 */
function update(deltaTime: number): void {
  // Poll input actions
  const actions = inputManager.pollActions();

  // Get current state
  const state = stateManager.getState();

  // Handle input based on game phase
  handleInput(actions, state);

  // Update game state
  stateManager.update(deltaTime, actions);

  // Update entities if playing
  if (state.phase === 'playing' || state.phase === 'duckDuckGoose') {
    const scrollSpeed = getScrollSpeed(state.runDuration);

    // Update sections (world generation)
    sectionManager.update(deltaTime, scrollSpeed, state.runDuration);
    currentSectionType = sectionManager.getCurrentSectionType();

    // Sync player water section state
    player.setInWaterSection(currentSectionType === 'water');

    // Update player
    player.update(deltaTime);

    // Update coins and check collisions
    coinManager.update(deltaTime, scrollSpeed, state.distance);
    const playerState = player.getState();
    const collectedCoins = coinManager.checkCollisions(player.getAABB(), playerState.lane);

    // Handle coin collection
    for (const _coin of collectedCoins) {
      // Apply golden egg double value if active
      const coinValue = activePowerUp === 'goldenEgg' ? 2 : 1;
      stateManager.collectCoin(coinValue);
      audioManager.play('collect');

      // Check for streak milestones to push goose back
      const newState = stateManager.getState();
      if (newState.multiplier > 1 && newState.streak % 10 === 0) {
        goose.retreatForStreak();
      }
    }

    // Update obstacles and check collisions
    obstacleManager.update(deltaTime, scrollSpeed, state.runDuration);
    const obstacleCollisions = obstacleManager.checkCollisions(
      player.getAABB(),
      playerState.lane,
      playerState.verticalState
    );

    // Handle obstacle collisions
    if (obstacleCollisions.length > 0) {
      // Check if featherFloat power-up is active (free collision save)
      if (activePowerUp === 'featherFloat') {
        // Float instead of stumble - consume the power-up
        activePowerUp = null;
        powerUpTimeRemaining = 0;
      } else if (player.consumeShield()) {
        // Shield absorbed the hit, no stumble
      } else {
        // Trigger stumble and surge goose
        player.triggerStumble();
        goose.surge();
        stateManager.breakStreak();

        // Check if goose is too close - game over
        if (goose.getDistance() < 3) {
          stateManager.transition('gameOver');
        }
      }
    }

    // Update power-ups and check collisions
    powerUpManager.update(deltaTime, scrollSpeed, state.runDuration);
    const collectedPowerUp = powerUpManager.checkCollisions(player.getAABB(), playerState.lane);

    // Handle power-up collection
    if (collectedPowerUp) {
      applyPowerUp(collectedPowerUp.getType());
      audioManager.play('powerUp');
    }

    // Update active power-up timer
    if (activePowerUp && powerUpTimeRemaining > 0) {
      powerUpTimeRemaining -= deltaTime;
      if (powerUpTimeRemaining <= 0) {
        activePowerUp = null;
        powerUpTimeRemaining = 0;
      }
    }

    // Show goose after grace period and start honking
    if (stateManager.isGooseActive() && !goose.isVisible()) {
      goose.show();
      audioManager.startGooseHonking();
    }

    // Update goose
    if (goose.isVisible()) {
      goose.update(deltaTime, state.runDuration);

      // Sync goose distance with state manager
      stateManager.modifyGooseDistance(goose.getDistance() - state.gooseDistance);

      // Update audio manager with goose distance for spatial honking
      audioManager.updateGooseDistance(goose.getDistance());

      // Check if goose caught player
      if (goose.hasCaughtPlayer()) {
        audioManager.stopGooseHonking();
        audioManager.play('gameOver');
        stateManager.transition('gameOver');
      }
    }
  }
}

/**
 * Handle input actions based on current game phase
 */
function handleInput(actions: InputAction[], state: GameState): void {
  for (const action of actions) {
    switch (state.phase) {
      case 'title':
        if (action === 'START' || action === 'TAP') {
          stateManager.transition('playing');
        }
        break;

      case 'playing':
        // Apply movement actions to player
        if (['LANE_LEFT', 'LANE_RIGHT', 'JUMP', 'DIVE'].includes(action)) {
          player.applyAction(action);
          // Play sound for jump action
          if (action === 'JUMP') {
            audioManager.play('jump');
          }
          // Play splash sound for dive in water section
          if (action === 'DIVE' && currentSectionType === 'water') {
            audioManager.play('splash');
          }
        }
        break;

      case 'gameOver':
        if (action === 'START' || action === 'TAP') {
          resetGame();
          stateManager.transition('playing');
        }
        break;
    }
  }
}

/**
 * Reset all game entities for a new run
 */
function resetGame(): void {
  player.reset();
  goose.reset();
  coinManager.reset();
  obstacleManager.reset();
  powerUpManager.reset();
  sectionManager.reset();
  audioManager.reset();
  activePowerUp = null;
  powerUpTimeRemaining = 0;
  currentSectionType = 'running';
}

/**
 * Apply collected power-up effect
 */
function applyPowerUp(type: PowerUpType): void {
  // Replace any existing power-up
  activePowerUp = type;
  powerUpTimeRemaining = POWERUP_DURATIONS[type];

  switch (type) {
    case 'breadTrail':
      // Magnetize coins - handled in coin collection logic
      console.log('Power-up: Bread Trail - Coins magnetized!');
      break;

    case 'featherFloat':
      // Free collision save - handled in collision logic
      console.log('Power-up: Feather Float - One free save!');
      break;

    case 'ducklingSquad':
      // Auto-collect coins - handled in coin collection logic
      console.log('Power-up: Duckling Squad - Auto-collecting coins!');
      break;

    case 'goldenEgg':
      // Double coin value - handled in coin collection logic
      console.log('Power-up: Golden Egg - Double coins!');
      break;

    case 'gooseRepellent':
      // Push goose far back instantly
      goose.retreatForPowerUp();
      activePowerUp = null; // Instant effect, no duration
      powerUpTimeRemaining = 0;
      console.log('Power-up: Goose Repellent - Goose pushed back!');
      break;
  }
}

/**
 * Trigger goose surge when player stumbles
 * Called from collision system
 */
export function onPlayerStumble(): void {
  if (player.consumeShield()) {
    // Shield absorbed the hit
    return;
  }

  player.triggerStumble();
  goose.surge();
  stateManager.breakStreak();
}

/**
 * Trigger goose retreat on coin streak
 */
export function onCoinStreak(): void {
  goose.retreatForStreak();
}

/**
 * Trigger large goose retreat for Goose Repellent power-up
 */
export function onGooseRepellent(): void {
  goose.retreatForPowerUp();
}

/**
 * Render function - called each frame
 */
function render(_deltaTime: number): void {
  sceneManager.render();
}

/**
 * Handle state changes for UI updates
 */
function handleStateChange(state: GameState): void {
  // Update UI visibility based on phase
  loadingElement.classList.toggle('hidden', state.phase !== 'loading');
  titleScreen.classList.toggle('hidden', state.phase !== 'title');
  hudElement.style.display = state.phase === 'playing' || state.phase === 'duckDuckGoose' ? 'flex' : 'none';

  // Update HUD values
  if (state.phase === 'playing' || state.phase === 'duckDuckGoose') {
    // Show section type indicator for water sections
    const sectionIndicator = currentSectionType === 'water' ? ' 🌊' : '';
    scoreElement.textContent = `Score: ${state.score} (x${state.multiplier})${sectionIndicator}`;

    // Build distance/coins line with power-up status
    let statusText = `${Math.floor(state.distance)}m | Coins: ${state.coins}`;
    if (activePowerUp) {
      const powerUpNames: Record<PowerUpType, string> = {
        breadTrail: '🍞 Bread Trail',
        featherFloat: '🪶 Feather Float',
        ducklingSquad: '🐤 Duckling Squad',
        goldenEgg: '🥚 Golden Egg',
        gooseRepellent: '🦆 Goose Repellent',
      };
      const timeLeft = Math.ceil(powerUpTimeRemaining / 1000);
      statusText += ` | ${powerUpNames[activePowerUp]}`;
      if (timeLeft > 0) {
        statusText += ` (${timeLeft}s)`;
      }
    }
    distanceElement.textContent = statusText;
  }

  // Show game over UI
  if (state.phase === 'gameOver') {
    showGameOver(state);
  }

  // Reset title screen text when returning to title
  if (state.phase === 'title') {
    const title = titleScreen.querySelector('h1')!;
    const prompt = titleScreen.querySelector('p')!;
    title.textContent = 'Duck Duck Run';
    prompt.textContent = 'Tap or press any key to start';
  }
}

/**
 * Show game over screen
 */
function showGameOver(state: GameState): void {
  titleScreen.classList.remove('hidden');
  const title = titleScreen.querySelector('h1')!;
  const prompt = titleScreen.querySelector('p')!;

  // Get high score and check for new record
  const highScore = stateManager.getHighScore();
  const isNewHighScore = state.score >= highScore && state.score > 0;

  if (isNewHighScore) {
    title.textContent = 'NEW HIGH SCORE!';
  } else {
    title.textContent = 'Game Over!';
  }

  prompt.innerHTML = `
    Score: ${state.score}${isNewHighScore ? ' ⭐' : ''}<br>
    High Score: ${Math.max(state.score, highScore)}<br>
    Distance: ${Math.floor(state.distance)}m<br>
    Coins: ${state.coins}<br>
    <br>
    Tap or press any key to restart
  `;
}

// Start initialization when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
