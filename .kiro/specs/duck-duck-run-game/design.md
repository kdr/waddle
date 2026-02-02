# Technical Design Document: Duck Duck Run

## Overview

**Purpose**: Duck Duck Run delivers an engaging, accessible endless runner experience to casual browser gamers seeking pick-up-and-play sessions. The game combines the tension of a visible pursuer (the goose) with varied gameplay sections and a signature "Duck Duck Goose" rhythm mechanic.

**Users**: Casual browser gamers (ages 10–35), voxel art enthusiasts, and families will use this for quick gaming sessions (60–180 seconds per run) directly in the browser without installation.

**Impact**: This is a greenfield project creating a complete browser-based 3D game using Three.js, Vite, and TypeScript.

### Goals
- Deliver responsive 60 FPS gameplay on mid-range devices with <5MB initial load
- Create memorable, shareable moments through the Duck Duck Goose mechanic
- Support seamless play across desktop and mobile browsers
- Enable instant restarts with persistent progression

### Non-Goals
- Multiplayer functionality (potential future consideration)
- Native mobile app distribution
- Backend services beyond Daily Pond leaderboard seed
- Procedural content generation (hand-authored prefabs only)

## Architecture

### Architecture Pattern & Boundary Map

```mermaid
graph TB
    subgraph Browser
        Main[Main Entry] --> GameLoop[Game Loop]
        GameLoop --> StateManager[State Manager]
        GameLoop --> SceneManager[Scene Manager]
        GameLoop --> InputManager[Input Manager]
        GameLoop --> AudioManager[Audio Manager]

        StateManager --> GameState[Game State]
        StateManager --> ProgressionState[Progression State]

        SceneManager --> ThreeScene[Three.js Scene]
        SceneManager --> EntityPool[Entity Pool]
        SceneManager --> SectionLoader[Section Loader]

        ThreeScene --> Player[Player Controller]
        ThreeScene --> Goose[Goose Controller]
        ThreeScene --> WorldScroller[World Scroller]

        EntityPool --> Coins[Coin Pool]
        EntityPool --> Obstacles[Obstacle Pool]
        EntityPool --> PowerUps[PowerUp Pool]
        EntityPool --> Sections[Section Pool]

        InputManager --> SwipeDetector[Swipe Detector]
        InputManager --> KeyboardHandler[Keyboard Handler]

        AudioManager --> Howler[Howler.js]
        Howler --> SpatialAudio[Spatial Audio]
    end

    subgraph Assets
        GLTFAssets[glTF Models]
        AudioAssets[Audio Files]
        PrefabJSON[Section Prefabs]
    end

    subgraph Storage
        LocalStorage[localStorage]
        DailyAPI[Daily Pond API]
    end

    SectionLoader --> PrefabJSON
    SectionLoader --> GLTFAssets
    AudioManager --> AudioAssets
    ProgressionState --> LocalStorage
    StateManager --> DailyAPI
```

**Architecture Integration**:
- **Selected Pattern**: Game Loop + Manager architecture with FSM for game phases. Managers handle discrete concerns (input, audio, scene, state) while the central loop coordinates updates.
- **Domain Boundaries**: Clear separation between rendering (SceneManager), game logic (StateManager), input (InputManager), and audio (AudioManager).
- **New Components Rationale**: Each manager encapsulates a distinct responsibility; EntityPool prevents GC; Controllers handle entity-specific behavior.
- **Steering Compliance**: Not applicable (greenfield project, no existing steering context).

### Technology Stack

| Layer | Choice / Version | Role in Feature | Notes |
|-------|------------------|-----------------|-------|
| Frontend | TypeScript 5.x | Game logic, type safety | Strict mode enabled |
| Rendering | Three.js r160+ | 3D graphics, WebGL | ES modules only |
| Audio | Howler.js 2.x | SFX, music, spatial audio | Includes spatial plugin |
| Build | Vite 5.x | Bundling, dev server, HMR | Fast iteration |
| Deployment | Static hosting | Vercel/Netlify/Cloudflare | CDN distribution |
| Storage | localStorage | Progression, high scores | JSON serialized |
| Assets | glTF/GLB | 3D models, animations | Exported from MagicaVoxel via V-Optimizer |

## System Flows

### Core Game Loop Flow

```mermaid
sequenceDiagram
    participant RAF as requestAnimationFrame
    participant GL as GameLoop
    participant SM as StateManager
    participant IM as InputManager
    participant SC as SceneManager
    participant AM as AudioManager

    RAF->>GL: tick(deltaTime)
    GL->>IM: pollInput()
    IM-->>GL: InputAction[]
    GL->>SM: update(deltaTime, actions)
    SM->>SM: updateGameState()
    SM->>SM: updateGooseDistance()
    SM->>SM: checkCollisions()
    SM-->>GL: StateUpdate
    GL->>SC: render(state)
    SC->>SC: updateWorldPosition()
    SC->>SC: recycleSections()
    SC->>SC: spawnEntities()
    GL->>AM: updateAudio(state)
    AM->>AM: updateSpatialPosition(goose)
```

**Key Decisions**:
- Input polled and buffered before state update ensures responsive controls
- State update completes before render to ensure visual consistency
- Audio updated last as it's non-blocking

### Game Phase State Machine

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Title: assetsLoaded
    Title --> Playing: startInput
    Playing --> Paused: tabBlur
    Paused --> Playing: tabFocus
    Playing --> DuckDuckGoose: ddgSectionEntered
    DuckDuckGoose --> Playing: ddgComplete
    Playing --> GameOver: gooseCatch OR obstacleHit
    GameOver --> Playing: restartInput
    GameOver --> Title: menuInput
```

### Collision Detection Flow

```mermaid
flowchart TD
    A[Frame Update] --> B{Player Lane Changed?}
    B -->|Yes| C[Update Player AABB]
    B -->|No| C
    C --> D[Get Active Entities in Lane]
    D --> E{For Each Entity}
    E --> F{AABB Intersects?}
    F -->|No| E
    F -->|Yes| G{Entity Type?}
    G -->|Coin| H[Collect Coin]
    G -->|PowerUp| I[Apply PowerUp]
    G -->|Obstacle| J{Has Shield?}
    J -->|Yes| K[Consume Shield]
    J -->|No| L[Trigger Stumble]
    L --> M{Goose Too Close?}
    M -->|Yes| N[Game Over]
    M -->|No| O[Surge Goose Forward]
    H --> E
    I --> E
    K --> E
    O --> E
    N --> P[End Frame]
```

## Requirements Traceability

| Requirement | Summary | Components | Interfaces | Flows |
|-------------|---------|------------|------------|-------|
| 1.1–1.6 | Game initialization and start | Main, AssetLoader, GameLoop | GameState | Loading→Title→Playing |
| 2.1–2.8 | Player movement and controls | PlayerController, InputManager | InputAction, PlayerState | Input polling |
| 3.1–3.8 | Goose pursuer mechanics | GooseController, AudioManager | GooseState, SpatialAudio | Goose distance updates |
| 4.1–4.8 | Section-based world | SectionLoader, WorldScroller, SectionPool | SectionPrefab, SectionConfig | Section recycling |
| 5.1–5.7 | Duck Duck Goose mechanic | DDGController, InputManager | DDGState, RhythmPrompt | DDG state flow |
| 6.1–6.8 | Environment themes | EnvironmentManager, AssetLoader | EnvironmentConfig | Asset streaming |
| 7.1–7.8 | Coin collection and streaks | CoinController, ScoreManager | CoinState, StreakState | Collision detection |
| 8.1–8.8 | Power-up system | PowerUpController, EffectsManager | PowerUpType, ActiveEffect | PowerUp application |
| 9.1–9.7 | Obstacles and hazards | ObstacleController, CollisionSystem | ObstacleConfig | Collision detection |
| 10.1–10.6 | Scoring and game over | ScoreManager, UIManager | ScoreState, GameOverData | GameOver flow |
| 11.1–11.7 | Progression system | ProgressionManager, MissionManager | ProgressionState, Mission | Persistence |
| 12.1–12.7 | Cosmetic system | CosmeticManager, InventoryManager | Cosmetic, Inventory | Cosmetic equip |
| 13.1–13.6 | Daily Pond challenge | DailyPondManager | DailySeed, LeaderboardEntry | Daily API flow |
| 14.1–14.5 | Secret eggs | SecretEggManager | SecretEgg, CollectionProgress | Collision detection |
| 15.1–15.8 | Visual rendering | SceneManager, MaterialManager | RenderConfig | Render loop |
| 16.1–16.6 | Character animation | AnimationController | AnimationClip, AnimationState | Animation updates |
| 17.1–17.7 | Audio design | AudioManager, Howler | SoundConfig, SpatialParams | Audio updates |
| 18.1–18.7 | Performance | EntityPool, SceneManager | PoolConfig | Object recycling |
| 19.1–19.4 | Difficulty scaling | DifficultyManager | DifficultyParams | State updates |
| 20.1–20.5 | Responsive design | UIManager, ResizeHandler | ViewportConfig | Resize events |

## Components and Interfaces

| Component | Domain | Intent | Req Coverage | Key Dependencies | Contracts |
|-----------|--------|--------|--------------|------------------|-----------|
| GameLoop | Core | Central update/render coordinator | 1.1–1.6, 18.7 | All Managers (P0) | - |
| StateManager | Core | Game state and phase management | All | GameLoop (P0) | State |
| InputManager | Input | Unified input from touch/keyboard | 2.1–2.8 | GameLoop (P0) | Service |
| SceneManager | Rendering | Three.js scene and entity management | 15.1–15.8 | Three.js (P0), EntityPool (P0) | Service |
| AudioManager | Audio | Sound playback and spatial audio | 17.1–17.7 | Howler.js (P0) | Service |
| PlayerController | Entity | Waddles movement and state | 2.1–2.8, 16.1–16.6 | SceneManager (P0), AnimationController (P1) | State |
| GooseController | Entity | Goose pursuit AI and state | 3.1–3.8 | SceneManager (P0), AudioManager (P1) | State |
| EntityPool | Performance | Object pooling for all entities | 18.5–18.6 | SceneManager (P0) | Service |
| SectionLoader | World | Prefab loading and instantiation | 4.1–4.8 | AssetLoader (P0), EntityPool (P0) | Service |
| CollisionSystem | Physics | AABB collision detection | 7.3, 8.2–8.6, 9.3 | StateManager (P0) | Service |
| ProgressionManager | Meta | Persistence and unlocks | 11.1–11.7 | localStorage (P0) | State |
| UIManager | UI | HUD, menus, overlays | 10.1–10.6, 20.1–20.5 | DOM (P0) | - |

### Core Layer

#### GameLoop

| Field | Detail |
|-------|--------|
| Intent | Coordinates frame updates across all managers in correct order |
| Requirements | 1.1, 1.6, 18.7 |

**Responsibilities & Constraints**
- Maintains consistent deltaTime calculation with frame capping
- Orchestrates update order: Input → State → Scene → Audio
- Pauses on tab blur (Page Visibility API)

**Dependencies**
- Outbound: StateManager, SceneManager, InputManager, AudioManager — update coordination (P0)
- External: requestAnimationFrame — frame scheduling (P0)

**Contracts**: Service [x]

##### Service Interface
```typescript
interface GameLoopService {
  start(): void;
  stop(): void;
  pause(): void;
  resume(): void;
  isRunning(): boolean;
}

type FrameCallback = (deltaTime: number) => void;
```
- Preconditions: Managers must be initialized before start()
- Postconditions: Each frame updates all managers in sequence
- Invariants: deltaTime capped at 100ms to prevent physics explosion on tab return

#### StateManager

| Field | Detail |
|-------|--------|
| Intent | Manages game phase FSM and aggregates game state |
| Requirements | All (central state coordination) |

**Responsibilities & Constraints**
- Owns GamePhase state machine (Loading, Title, Playing, Paused, DuckDuckGoose, GameOver)
- Aggregates state from sub-managers (score, goose distance, active effects)
- Emits state change events for UI updates

**Dependencies**
- Inbound: GameLoop — update trigger (P0)
- Outbound: ScoreManager, GooseController, PowerUpController — state queries (P0)
- External: localStorage — persistence (P1)

**Contracts**: State [x]

##### State Management
```typescript
type GamePhase = 'loading' | 'title' | 'playing' | 'paused' | 'duckDuckGoose' | 'gameOver';

interface GameState {
  phase: GamePhase;
  score: number;
  distance: number;
  coins: number;
  streak: number;
  multiplier: 1 | 2 | 3 | 5;
  gooseDistance: number;
  activePowerUp: PowerUpType | null;
  powerUpTimeRemaining: number;
}

interface StateManagerService {
  getState(): Readonly<GameState>;
  transition(to: GamePhase): void;
  update(deltaTime: number, actions: InputAction[]): void;
  subscribe(callback: (state: GameState) => void): () => void;
}
```
- Persistence: GamePhase not persisted; score/progression persisted on game over
- Concurrency: Single-threaded; no concurrency concerns

### Input Layer

#### InputManager

| Field | Detail |
|-------|--------|
| Intent | Normalizes touch/keyboard input into unified action stream |
| Requirements | 2.2–2.8 |

**Responsibilities & Constraints**
- Detects swipe gestures using PointerEvents
- Maps keyboard keys to actions
- Buffers inputs for 200ms to prevent dropped actions
- Applies CSS touch-action: pan-y to prevent browser gestures

**Dependencies**
- Inbound: GameLoop — polling (P0)
- External: PointerEvents, KeyboardEvents — input sources (P0)

**Contracts**: Service [x]

##### Service Interface
```typescript
type InputAction = 'LANE_LEFT' | 'LANE_RIGHT' | 'JUMP' | 'DIVE' | 'TAP' | 'START';

interface SwipeConfig {
  threshold: number;      // minimum distance (px) for valid swipe
  restraint: number;      // max perpendicular distance
  allowedTime: number;    // max swipe duration (ms)
}

interface InputManagerService {
  initialize(canvas: HTMLCanvasElement): void;
  pollActions(): InputAction[];
  setEnabled(enabled: boolean): void;
  getConfig(): SwipeConfig;
  setConfig(config: Partial<SwipeConfig>): void;
}
```
- Preconditions: Canvas element must be attached to DOM
- Postconditions: Actions returned once then cleared from buffer
- Invariants: Buffer cleared after 200ms regardless of polling

### Rendering Layer

#### SceneManager

| Field | Detail |
|-------|--------|
| Intent | Manages Three.js scene, camera, renderer, and entity lifecycle |
| Requirements | 15.1–15.8, 18.5–18.6 |

**Responsibilities & Constraints**
- Owns Three.js Scene, PerspectiveCamera, WebGLRenderer
- Camera follows player with trailing offset
- Coordinates entity pooling with EntityPool
- Enforces <100 draw calls via material sharing

**Dependencies**
- Inbound: GameLoop — render trigger (P0)
- Outbound: EntityPool — entity lifecycle (P0)
- External: Three.js — rendering (P0)

**Contracts**: Service [x]

##### Service Interface
```typescript
interface SceneConfig {
  antialias: boolean;
  shadowMapEnabled: boolean;
  pixelRatio: number;
}

interface SceneManagerService {
  initialize(container: HTMLElement, config: SceneConfig): void;
  resize(): void;
  render(): void;
  addEntity(entity: Entity3D): void;
  removeEntity(entity: Entity3D): void;
  getCamera(): THREE.PerspectiveCamera;
  getScene(): THREE.Scene;
}

interface Entity3D {
  id: string;
  mesh: THREE.Object3D;
  update(deltaTime: number): void;
  reset(): void;
}
```

#### EntityPool

| Field | Detail |
|-------|--------|
| Intent | Pre-allocates and recycles game entities to prevent GC |
| Requirements | 18.5, 18.6 |

**Responsibilities & Constraints**
- Maintains typed pools: SectionPool, CoinPool, ObstaclePool, PowerUpPool, DucklingPool
- Pre-allocates on game start based on PoolConfig
- Returns entities to pool when off-screen

**Dependencies**
- Inbound: SceneManager, SectionLoader — entity requests (P0)
- External: None

**Contracts**: Service [x]

##### Service Interface
```typescript
interface PoolConfig {
  sections: number;       // e.g., 5
  coins: number;          // e.g., 50
  obstacles: number;      // e.g., 30
  powerUps: number;       // e.g., 10
  ducklings: number;      // e.g., 6
}

interface EntityPool<T extends Entity3D> {
  acquire(): T | null;
  release(entity: T): void;
  getActiveCount(): number;
  getPoolSize(): number;
  preAllocate(count: number, factory: () => T): void;
}

interface EntityPoolManagerService {
  getPool<T extends Entity3D>(type: EntityType): EntityPool<T>;
  releaseAll(): void;
  getStats(): PoolStats;
}

type EntityType = 'section' | 'coin' | 'obstacle' | 'powerUp' | 'duckling';
```

### Audio Layer

#### AudioManager

| Field | Detail |
|-------|--------|
| Intent | Manages all game audio with spatial positioning |
| Requirements | 17.1–17.7 |

**Responsibilities & Constraints**
- Wraps Howler.js with game-specific API
- Updates listener position each frame
- Goose honk volume/position tied to goose distance
- Handles Web Audio context unlock on first user gesture

**Dependencies**
- Inbound: GameLoop — audio updates (P0)
- Outbound: GooseController — position data (P1)
- External: Howler.js — audio playback (P0)

**Contracts**: Service [x]

##### Service Interface
```typescript
type SoundId =
  | 'jump' | 'quack' | 'splash' | 'collect' | 'powerUp'
  | 'honk' | 'footstep' | 'ddgChant' | 'gameOver'
  | 'musicPark' | 'musicFarm' | 'musicCity' | 'musicWetlands';

interface SpatialParams {
  x: number;
  y: number;
  z: number;
  panningModel: 'HRTF' | 'equalpower';
}

interface AudioManagerService {
  initialize(): Promise<void>;
  unlock(): void;  // call on first user gesture
  play(id: SoundId, options?: { loop?: boolean; volume?: number }): number;
  stop(playId: number): void;
  setListenerPosition(x: number, y: number, z: number): void;
  setSoundPosition(playId: number, params: SpatialParams): void;
  setMasterVolume(volume: number): void;
  isMuted(): boolean;
  setMuted(muted: boolean): void;
}
```

### Entity Layer

#### PlayerController

| Field | Detail |
|-------|--------|
| Intent | Manages Waddles' state, movement, and animations |
| Requirements | 2.1–2.8, 16.1–16.4 |

**Responsibilities & Constraints**
- Three-lane position (0, 1, 2) with smooth interpolation
- Jump/dive state machine with gravity
- Animation state: waddle, jump, dive, stumble, idle
- Fixed world position (origin); visual offset only

**Dependencies**
- Inbound: StateManager — action application (P0)
- Outbound: SceneManager — mesh updates (P0)
- Outbound: AnimationController — animation triggers (P1)

**Contracts**: State [x]

##### State Management
```typescript
type Lane = 0 | 1 | 2;
type VerticalState = 'grounded' | 'jumping' | 'falling' | 'diving';
type PlayerAnimation = 'waddle' | 'jump' | 'dive' | 'stumble' | 'idle' | 'flail';

interface PlayerState {
  lane: Lane;
  targetLane: Lane;
  verticalState: VerticalState;
  verticalVelocity: number;
  animation: PlayerAnimation;
  isInvulnerable: boolean;
  shieldCount: number;  // from Duckling Squad / Feather Float
}

interface PlayerControllerService {
  getState(): Readonly<PlayerState>;
  applyAction(action: InputAction): void;
  update(deltaTime: number): void;
  triggerStumble(): void;
  addShield(count: number): void;
  consumeShield(): boolean;
  reset(): void;
}
```

#### GooseController

| Field | Detail |
|-------|--------|
| Intent | Manages goose pursuit AI and audio feedback |
| Requirements | 3.1–3.8, 16.5–16.6 |

**Responsibilities & Constraints**
- Distance state machine: cruise, surge, retreat
- Base closing speed increases over run duration
- Surge on player stumble; retreat on power-up/streaks
- Audio volume scales with proximity

**Dependencies**
- Inbound: StateManager — event notifications (P0)
- Outbound: AudioManager — spatial honking (P1)
- Outbound: SceneManager — mesh position (P0)

**Contracts**: State [x]

##### State Management
```typescript
type GooseState = 'cruise' | 'surge' | 'retreat' | 'catching';

interface GooseStateData {
  state: GooseState;
  distance: number;        // units behind player (0 = caught)
  baseClosingSpeed: number;
  currentSpeed: number;
  honkVolume: number;      // 0–1 based on proximity
}

interface GooseControllerService {
  getState(): Readonly<GooseStateData>;
  update(deltaTime: number, runDuration: number): void;
  surge(): void;           // on player stumble
  retreat(amount: number): void;  // on streak/power-up
  reset(): void;
}
```

### World Layer

#### SectionLoader

| Field | Detail |
|-------|--------|
| Intent | Loads and instantiates section prefabs |
| Requirements | 4.1–4.8 |

**Responsibilities & Constraints**
- Parses JSON prefab definitions
- Instantiates entities from EntityPool
- Places entities according to prefab coordinates
- Respects section type sequencing rules

**Dependencies**
- Inbound: WorldScroller — section requests (P0)
- Outbound: EntityPool — entity acquisition (P0)
- Outbound: AssetLoader — glTF models (P0)

**Contracts**: Service [x]

##### Service Interface
```typescript
type SectionType = 'running' | 'crossing' | 'water' | 'duckDuckGoose';

interface SectionPrefab {
  id: string;
  type: SectionType;
  length: number;           // world units
  difficulty: number;       // 1–10
  entities: EntityPlacement[];
}

interface EntityPlacement {
  type: 'coin' | 'obstacle' | 'powerUp' | 'secretEgg';
  assetId: string;
  position: { x: number; y: number; z: number };
  lane?: Lane;
}

interface SectionLoaderService {
  loadPrefabs(environment: Environment): Promise<void>;
  instantiateSection(prefab: SectionPrefab, zOffset: number): Section;
  releaseSection(section: Section): void;
  getPrefabsByType(type: SectionType): SectionPrefab[];
}
```

### Collision Layer

#### CollisionSystem

| Field | Detail |
|-------|--------|
| Intent | Detects and reports entity collisions |
| Requirements | 7.3, 8.2–8.6, 9.3–9.7 |

**Responsibilities & Constraints**
- AABB intersection tests only
- Lane-based coarse culling before AABB
- Reports collision type and entities involved
- Does not handle collision response (delegated to StateManager)

**Dependencies**
- Inbound: GameLoop — collision check trigger (P0)
- Outbound: StateManager — collision events (P0)

**Contracts**: Service [x]

##### Service Interface
```typescript
interface AABB {
  minX: number; maxX: number;
  minY: number; maxY: number;
  minZ: number; maxZ: number;
}

type CollisionType = 'coin' | 'obstacle' | 'powerUp' | 'secretEgg';

interface Collision {
  type: CollisionType;
  entityId: string;
  position: { x: number; y: number; z: number };
}

interface CollisionSystemService {
  registerEntity(id: string, type: CollisionType, aabb: AABB, lane: Lane): void;
  unregisterEntity(id: string): void;
  updateEntityAABB(id: string, aabb: AABB): void;
  checkPlayerCollisions(playerAABB: AABB, playerLane: Lane): Collision[];
}
```

### Progression Layer

#### ProgressionManager

| Field | Detail |
|-------|--------|
| Intent | Manages persistent progress, unlocks, and missions |
| Requirements | 11.1–11.7, 14.1–14.5 |

**Responsibilities & Constraints**
- Persists to localStorage as JSON
- Tracks lifetime distance, coins, XP, level
- Manages mission state and rotation
- Tracks Secret Egg collection per environment

**Dependencies**
- Inbound: StateManager — run completion events (P0)
- External: localStorage — persistence (P0)

**Contracts**: State [x]

##### State Management
```typescript
interface Mission {
  id: string;
  type: 'collect' | 'distance' | 'action';
  target: number;
  progress: number;
  coinReward: number;
  xpReward: number;
}

interface ProgressionState {
  lifetimeDistance: number;
  totalCoins: number;
  xp: number;
  level: number;
  highScore: number;
  unlockedEnvironments: Environment[];
  activeMissions: [Mission, Mission, Mission];
  completedMissionIds: string[];
  secretEggsCollected: Record<Environment, string[]>;
  unlockedCosmetics: string[];
  equippedCosmetics: EquippedCosmetics;
}

interface EquippedCosmetics {
  skin: string | null;
  hat: string | null;
  trail: string | null;
  ducklingStyle: string | null;
}

interface ProgressionManagerService {
  getState(): Readonly<ProgressionState>;
  recordRunEnd(score: number, distance: number, coins: number): void;
  updateMissionProgress(type: string, amount: number): void;
  collectSecretEgg(environment: Environment, eggId: string): void;
  purchaseCosmetic(id: string, cost: number): boolean;
  equipCosmetic(type: keyof EquippedCosmetics, id: string): void;
  save(): void;
  load(): void;
}
```

## Data Models

### Domain Model

```mermaid
erDiagram
    GameSession ||--o{ Section : contains
    GameSession ||--|| Player : has
    GameSession ||--|| Goose : has
    GameSession ||--o{ Coin : spawns
    GameSession ||--o{ Obstacle : spawns
    GameSession ||--o{ PowerUp : spawns

    Section ||--o{ EntityPlacement : defines

    Player ||--o| ActivePowerUp : may_have
    Player ||--o{ Duckling : may_have

    Progression ||--o{ Mission : tracks
    Progression ||--o{ Cosmetic : owns
    Progression ||--o{ SecretEgg : collected
```

**Aggregates**:
- `GameSession`: Root for in-run state (ephemeral)
- `Progression`: Root for persistent state (localStorage)

**Invariants**:
- Player always in lane 0, 1, or 2
- Goose distance >= 0 (0 = caught)
- Multiplier in {1, 2, 3, 5}
- Active missions always exactly 3

### Physical Data Model (localStorage)

```typescript
// Key: 'duckDuckRun_progression'
interface PersistedProgression {
  version: 1;
  lifetimeDistance: number;
  totalCoins: number;
  xp: number;
  level: number;
  highScore: number;
  unlockedEnvironments: string[];
  activeMissions: Mission[];
  completedMissionIds: string[];
  secretEggs: Record<string, string[]>;
  cosmetics: {
    unlocked: string[];
    equipped: EquippedCosmetics;
  };
  lastPlayedTimestamp: number;
}
```

### Section Prefab Schema

```typescript
// Stored as JSON files in /assets/prefabs/{environment}/
interface SectionPrefabFile {
  id: string;
  type: SectionType;
  length: number;
  difficulty: number;
  minRunDistance: number;  // minimum distance before this prefab can appear
  entities: Array<{
    type: 'coin' | 'obstacle' | 'powerUp' | 'secretEgg';
    assetId: string;
    lane: 0 | 1 | 2;
    z: number;              // relative to section start
    y?: number;             // vertical offset (default 0)
    avoidance?: 'jump' | 'dive' | 'lane';  // for obstacles
  }>;
}
```

## Error Handling

### Error Categories and Responses

**Asset Loading Errors**:
- Missing glTF → Log error, substitute placeholder geometry
- Audio decode failure → Continue without sound, show muted indicator
- Prefab parse error → Skip prefab, use fallback section

**Runtime Errors**:
- WebGL context lost → Show "Graphics lost" message, attempt recovery on context restored
- localStorage quota → Warn user, continue without persistence
- Pool exhaustion → Recycle oldest active entity (should never happen with proper sizing)

**Network Errors** (Daily Pond only):
- Seed fetch failure → Use local date-based seed fallback
- Leaderboard submit failure → Cache locally, retry on next session

### Monitoring
- Log frame time spikes (>50ms) to console in dev mode
- Track pool exhaustion events
- Monitor WebGL warnings via renderer.info

## Testing Strategy

### Unit Tests
- InputManager: Swipe detection thresholds, action buffering
- CollisionSystem: AABB intersection edge cases
- GooseController: State transitions, speed calculations
- ProgressionManager: Mission progress, unlock conditions
- EntityPool: Acquire/release cycles, pool exhaustion

### Integration Tests
- GameLoop + StateManager: Phase transitions
- SectionLoader + EntityPool: Section instantiation and recycling
- AudioManager + GooseController: Spatial audio positioning
- ProgressionManager + localStorage: Save/load round-trip

### E2E/UI Tests
- Full run from title to game over
- Daily Pond seed determinism (same seed = same run)
- Responsive canvas resizing
- Mobile swipe controls
- Tab blur/focus pause/resume

### Performance Tests
- 60 FPS sustained over 180-second run (mid-range device)
- No GC pauses >16ms during gameplay
- Initial load <5 seconds on throttled network
- Draw calls <100 per frame

## Performance & Scalability

### Target Metrics
| Metric | Target | Measurement |
|--------|--------|-------------|
| Frame Rate | 60 FPS (30 min) | requestAnimationFrame timing |
| Draw Calls | <100/frame | renderer.info.render.calls |
| Initial Load | <5MB, <3s | Network waterfall |
| Memory | <200MB peak | Performance.memory |
| GC Pauses | <16ms | Performance observer |

### Optimization Techniques
- Object pooling for all spawned entities
- Merged geometry for static section elements
- Shared materials with texture atlases
- Frustum culling (Three.js default)
- LOD not required (voxel assets small)
- Shadow maps only on player/goose

### Quality Toggle
For low-end devices:
- Disable shadows
- Disable post-processing (bloom)
- Reduce particle counts
- Lower render resolution (0.75x)

## Supporting References

### Environment Configuration Schema
```typescript
type Environment = 'park' | 'farm' | 'city' | 'wetlands';

interface EnvironmentConfig {
  id: Environment;
  displayName: string;
  unlockDistance: number;
  coinAssetId: string;       // bread, corn, pretzel, minnow
  musicTrackId: SoundId;
  colorPalette: {
    ground: string;
    accent: string;
    sky: string;
  };
  obstacles: string[];       // asset IDs
  prefabDirectory: string;
}
```

### Power-Up Configuration
```typescript
type PowerUpType = 'breadTrail' | 'featherFloat' | 'ducklingSquad' | 'goldenEgg' | 'gooseRepellent';

interface PowerUpConfig {
  type: PowerUpType;
  assetId: string;
  duration: number;        // seconds (0 for instant)
  effect: PowerUpEffect;
}

type PowerUpEffect =
  | { type: 'magnet'; range: number }
  | { type: 'shield'; hits: number }
  | { type: 'coinMultiplier'; factor: number }
  | { type: 'gooseRetreat'; distance: number };
```
