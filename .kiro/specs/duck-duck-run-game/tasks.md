# Implementation Plan

## Task 1. Project Setup and Core Infrastructure

- [ ] 1.1 Initialize project with Vite, TypeScript, and Three.js
  - Create Vite project with TypeScript template
  - Configure TypeScript strict mode and path aliases
  - Install Three.js r160+ and type definitions
  - Install Howler.js 2.x with spatial plugin
  - Set up ESLint and Prettier for code quality
  - Configure build output for static deployment
  - _Requirements: 18.1, 18.2, 18.4_

- [ ] 1.2 (P) Implement GameLoop with requestAnimationFrame
  - Create central game loop that coordinates all manager updates
  - Calculate consistent deltaTime with frame capping at 100ms max
  - Implement update order: Input → State → Scene → Audio
  - Add Page Visibility API integration to pause on tab blur
  - Provide start, stop, pause, and resume controls
  - _Requirements: 1.6, 18.7_

- [ ] 1.3 (P) Implement StateManager with game phase FSM
  - Create game phase state machine with Loading, Title, Playing, Paused, DuckDuckGoose, and GameOver phases
  - Aggregate game state including score, distance, coins, streak, multiplier, and goose distance
  - Implement state change event subscription for UI updates
  - Handle phase transitions with validation
  - _Requirements: 1.4, 1.5, 10.5_

## Task 2. Input System

- [ ] 2.1 Implement InputManager with unified input handling
  - Create PointerEvent-based swipe detection with configurable threshold, restraint, and timing
  - Map keyboard arrow keys and spacebar to actions
  - Implement 200ms input buffer to prevent dropped actions during animations
  - Normalize all inputs to unified action enum: LANE_LEFT, LANE_RIGHT, JUMP, DIVE, TAP, START
  - Apply CSS touch-action: pan-y to prevent unwanted browser gestures
  - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.7, 2.8_

## Task 3. Rendering Foundation

- [ ] 3.1 Implement SceneManager with Three.js setup
  - Create and configure WebGLRenderer with antialiasing and shadow map options
  - Set up PerspectiveCamera with appropriate FOV and aspect ratio
  - Configure scene with ambient and directional lighting
  - Implement camera positioning to follow player with trailing offset
  - Add resize handler to adjust camera and renderer on viewport changes
  - _Requirements: 1.2, 15.1, 15.6, 15.7, 20.1, 20.2_

- [ ] 3.2 (P) Create AssetLoader for glTF models
  - Implement GLTFLoader wrapper for loading voxel models
  - Add asset caching to prevent duplicate loads
  - Create placeholder geometry for missing assets
  - Support loading progress tracking for initial load screen
  - _Requirements: 1.1, 18.2, 18.3_

- [ ] 3.3 Implement EntityPool for object pooling
  - Create generic entity pool with acquire and release operations
  - Pre-allocate pools for sections, coins, obstacles, power-ups, and ducklings
  - Track active count and pool size for debugging
  - Implement releaseAll for game reset
  - _Requirements: 18.5, 18.6_

## Task 4. Player Character

- [ ] 4.1 Implement PlayerController with movement and state
  - Create three-lane position system with smooth interpolation between lanes
  - Implement jump mechanics with vertical velocity and gravity
  - Add dive state for sliding under barriers
  - Track vertical state: grounded, jumping, falling, diving
  - Handle shield count for Feather Float and Duckling Squad power-ups
  - Implement stumble state with invulnerability window
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

- [ ] 4.2 (P) Load and configure Waddles character model
  - Load Waddles glTF model with animations
  - Set up AnimationMixer for animation playback
  - Configure waddle run cycle, jump, dive, stumble, idle, and flail animations
  - Apply rim lighting or outline for visibility against backgrounds
  - _Requirements: 15.4, 16.1, 16.2, 16.3, 16.4_

## Task 5. Goose Pursuer

- [ ] 5.1 Implement GooseController with pursuit mechanics
  - Create distance-based state machine: cruise, surge, retreat, catching
  - Calculate base closing speed that increases over run duration
  - Implement surge behavior triggered on player stumble
  - Add retreat behavior for coin streaks and power-up collection
  - Detect when goose reaches player and trigger catch state
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.7, 19.3_

- [ ] 5.2 (P) Load and configure goose character model
  - Load goose glTF model with animations
  - Configure menacing but comical pursuit animation with extended neck and half-spread wings
  - Add comedic grab animation for catching Waddles
  - Position goose behind player based on distance state
  - _Requirements: 3.8, 16.5, 16.6_

## Task 6. Audio System

- [ ] 6.1 Implement AudioManager with Howler.js
  - Create Howler.js wrapper with game-specific sound API
  - Handle Web Audio context unlock on first user gesture
  - Implement play, stop, and volume controls
  - Add master volume and mute toggle
  - _Requirements: 17.1, 17.2, 17.3, 17.4_

- [ ] 6.2 Add spatial audio for goose honking
  - Configure listener position updates each frame
  - Implement HRTF panning model for goose honk sounds
  - Scale honk volume based on goose proximity
  - Update spatial position as goose distance changes
  - _Requirements: 3.6, 17.5_

- [ ] 6.3 (P) Implement game sound effects
  - Add quack sound on jump
  - Add splash sound on water dive
  - Add coin collection sounds with ascending pitch for streaks
  - Add power-up collection sound
  - Add game over sound
  - Add footstep sounds synchronized with waddle animation
  - _Requirements: 17.2, 17.3, 17.4, 17.6_

## Task 7. World and Section System

- [ ] 7.1 Implement SectionLoader for prefab management
  - Create JSON prefab parser for section definitions
  - Implement section instantiation from EntityPool
  - Place entities according to prefab coordinates and lane assignments
  - Track active sections for recycling
  - _Requirements: 4.1, 4.7_

- [ ] 7.2 Implement WorldScroller for endless runner mechanics
  - Create world movement system where environment scrolls toward fixed player
  - Manage section spawning ahead of camera
  - Implement section recycling when behind camera frustum
  - Handle scroll speed that increases over run duration
  - _Requirements: 4.1, 4.6, 19.1_

- [ ] 7.3 Create section prefabs for Running section type
  - Define three-lane running section prefab structure
  - Place obstacles requiring lane changes, jumps, or dives
  - Distribute coins in patterns that guide safe paths
  - Configure difficulty levels for progressive section complexity
  - _Requirements: 4.2, 4.3, 4.8, 7.2, 9.1, 9.2, 9.4_

- [ ] 7.4 (P) Create section prefabs for Crossing section type
  - Define grid-based crossing section with movement through hazards
  - Configure moving obstacles with readable timing patterns
  - Place coins along safe crossing paths
  - _Requirements: 4.2, 4.4, 9.5_

- [ ] 7.5 (P) Create section prefabs for Water section type
  - Define lane-based swimming section with dive mechanics
  - Configure sinking logs, currents, and surface obstacles
  - Support submerge action for underwater shortcuts
  - Place coins along swimming lanes
  - _Requirements: 4.2, 4.5, 9.6_

## Task 8. Collision System

- [ ] 8.1 Implement CollisionSystem with AABB detection
  - Create AABB-based intersection tests for all collidable entities
  - Implement lane-based coarse culling before detailed AABB checks
  - Register and unregister entities as they spawn and despawn
  - Return collision type and entity information for response handling
  - _Requirements: 7.3, 9.3_

- [ ] 8.2 Implement collision responses in StateManager
  - Handle coin collection: add to score, visual and audio feedback
  - Handle obstacle collision: trigger stumble, surge goose forward
  - Handle power-up collection: activate effect, replace existing
  - Handle secret egg collection: mark as permanently collected
  - Check if goose catches player after stumble
  - _Requirements: 7.3, 7.7, 8.7, 9.3, 9.7, 14.3_

## Task 9. Coin and Scoring System

- [ ] 9.1 Implement coin spawning and collection
  - Spawn environment-themed coins from prefab definitions
  - Create coin entities with glow or pulse effect for visibility
  - Handle collection with visual feedback and audio
  - Return coins to pool after collection or moving off-screen
  - _Requirements: 7.1, 7.3, 15.5_

- [ ] 9.2 Implement streak multiplier system
  - Track consecutive coin collections without misses
  - Activate x2 multiplier at 10 coins, x3 at 25, x5 at 50
  - Reset streak on coin miss or obstacle hit
  - Push goose back slightly on active streaks
  - _Requirements: 7.4, 7.5, 7.6, 7.7, 3.4_

- [ ] 9.3 Implement ScoreManager for real-time scoring
  - Calculate score from distance traveled and coins collected
  - Apply streak multiplier to coin values
  - Display current score on HUD
  - Track high score for comparison
  - _Requirements: 10.1, 10.2, 10.6_

## Task 10. Power-Up System

- [ ] 10.1 Implement power-up spawning and framework
  - Spawn power-ups as glowing voxel objects from prefab definitions
  - Display active power-up status and duration on HUD
  - Handle power-up replacement when new one is collected while active
  - Return power-ups to pool after collection or expiration
  - _Requirements: 8.1, 8.7, 8.8_

- [ ] 10.2 (P) Implement Bread Trail magnet effect
  - Magnetize coins within 2 lanes toward player for 8 seconds
  - Animate coins moving toward player when in magnet range
  - Auto-collect magnetized coins on contact
  - _Requirements: 8.2_

- [ ] 10.3 (P) Implement Feather Float shield
  - Grant one free collision save
  - Play float animation instead of stumble on hit
  - Consume shield and continue run without goose surge
  - _Requirements: 8.3_

- [ ] 10.4 (P) Implement Duckling Squad companions
  - Spawn three ducklings that follow player
  - Each duckling absorbs one obstacle hit
  - Visual feedback when duckling is consumed
  - _Requirements: 8.4_

- [ ] 10.5 (P) Implement Golden Egg coin multiplier
  - Double all coin values for 10 seconds
  - Visual indicator of active golden effect
  - Stack with streak multiplier
  - _Requirements: 8.5_

- [ ] 10.6 (P) Implement Goose Repellent retreat
  - Push goose far back instantly on collection
  - Visual feedback of goose retreating
  - One-time instant effect
  - _Requirements: 8.6, 3.5_

## Task 11. Duck Duck Goose Mechanic

- [ ] 11.1 Implement Duck Duck Goose section and rhythm system
  - Create special section type with row of sitting ducks on sideline
  - Display "duck" prompt as player passes each sitting duck
  - Detect tap input timing for each duck prompt
  - Display "GOOSE!" prompt for final duck with swipe up action
  - _Requirements: 5.1, 5.2, 5.3_

- [ ] 11.2 Implement Duck Duck Goose success and failure handling
  - Detect perfect timing on GOOSE swipe up
  - On success: launch player forward with speed burst, push goose far back, scatter bonus coins
  - On mistime or early swipe: let opportunity pass without penalty
  - Transition back to regular gameplay after sequence
  - _Requirements: 5.4, 5.5, 5.6_

- [ ] 11.3 (P) Add Duck Duck Goose audio
  - Play sideline ducks chanting sound during sequence
  - Provide audio feedback for successful timing
  - Integrate with spatial audio system
  - _Requirements: 5.7, 17.7_

## Task 12. UI System

- [ ] 12.1 Implement UIManager with HUD elements
  - Create score display that updates in real-time
  - Add distance counter
  - Display coin count
  - Show active power-up with remaining duration
  - Show streak multiplier indicator
  - _Requirements: 8.8, 10.1_

- [ ] 12.2 Implement title screen
  - Display game name "Duck Duck Run" with start prompt
  - Show Waddles with idle animations (preening, bobbing, looking around)
  - Handle start input to begin run
  - Display high score
  - _Requirements: 1.3, 1.4, 16.4_

- [ ] 12.3 Implement game over screen
  - Display final score, high score, and coins collected
  - Show Waddles' comedic defeat animation
  - Add restart prompt and handle restart input
  - Add menu button to return to title
  - _Requirements: 10.2, 10.3, 10.4, 10.5_

- [ ] 12.4 (P) Implement responsive UI scaling
  - Scale UI elements for different screen sizes
  - Support mobile portrait and desktop landscape orientations
  - Adjust touch target sizes for mobile
  - _Requirements: 20.3, 20.4_

## Task 13. Environment Themes

- [ ] 13.1 Create Park environment assets and configuration
  - Configure Park color palette and visual theme
  - Define Park-specific obstacles: dogs, park rangers, sprinklers, picnic blankets
  - Set bread crumbs as Park coin type
  - Configure acoustic guitar background music
  - _Requirements: 6.1, 6.2, 6.6, 17.1_

- [ ] 13.2 (P) Create Farm environment assets and configuration
  - Configure Farm color palette and visual theme
  - Define Farm-specific obstacles: tractors, fences, hay bales, mud puddles
  - Set corn kernels as Farm coin type
  - Configure banjo/fiddle background music
  - _Requirements: 6.1, 6.3, 6.6, 17.1_

- [ ] 13.3 (P) Create City environment assets and configuration
  - Configure City color palette and visual theme
  - Define City-specific obstacles: traffic, pedestrians, construction, sewer grates
  - Set pretzel bits as City coin type
  - Configure jazzy background music
  - _Requirements: 6.1, 6.4, 6.6, 17.1_

- [ ] 13.4 (P) Create Wetlands environment assets and configuration
  - Configure Wetlands color palette and visual theme
  - Define Wetlands-specific obstacles: herons, snapping turtles, strong currents, sinking logs
  - Set minnows as Wetlands coin type
  - Configure ambient background music with soft percussion
  - _Requirements: 6.1, 6.5, 6.6, 17.1_

- [ ] 13.5 Implement environment selection and unlock system
  - Keep player within one environment per run
  - Unlock environments via lifetime distance milestones
  - Load environment-specific assets on run start
  - _Requirements: 6.7, 6.8, 11.2_

## Task 14. Progression System

- [ ] 14.1 Implement ProgressionManager with localStorage persistence
  - Track lifetime distance across all runs
  - Store total coins, XP, level, and high score
  - Save and load progression state with version migration
  - Handle localStorage quota errors gracefully
  - _Requirements: 7.8, 10.6, 11.1, 11.7_

- [ ] 14.2 Implement mission system
  - Maintain three active missions at any time
  - Track progress for collect, distance, and action mission types
  - Grant bonus coins and XP on mission completion
  - Rotate in new mission when one is completed
  - Unlock cosmetics and titles when XP fills level bar
  - _Requirements: 11.3, 11.4, 11.5, 11.6_

- [ ] 14.3 (P) Implement Secret Egg collection tracking
  - Place Secret Eggs in hard-to-reach spots per prefab definitions
  - Mark eggs as permanently collected on contact
  - Track collection progress per environment
  - Unlock special Waddles skin when all eggs in environment collected
  - Display collection progress in menu
  - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5_

## Task 15. Cosmetic System

- [ ] 15.1 Implement CosmeticManager and inventory
  - Define Waddles skins, hats, accessories, trail effects, and duckling styles
  - Store unlocked cosmetics in progression state
  - Handle cosmetic purchase with coin deduction
  - No gameplay advantage from any cosmetic
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.7_

- [ ] 15.2 (P) Apply equipped cosmetics to player model
  - Load and attach equipped skin to Waddles model
  - Attach equipped hat and accessories
  - Render trail effects behind player
  - Apply duckling style to Duckling Squad power-up
  - _Requirements: 12.6_

## Task 16. Daily Pond Challenge

- [ ] 16.1 Implement Daily Pond seed and deterministic generation
  - Fetch daily seed from server or use local date-based fallback
  - Generate approximately 90 seconds of fixed run using deterministic PRNG
  - Ensure identical runs for all players with same seed
  - Reset with new seed when day changes
  - _Requirements: 13.1, 13.2, 13.3, 13.6_

- [ ] 16.2 Implement Daily Pond leaderboard
  - Submit score to global leaderboard on Daily Pond run end
  - Display leaderboard with distance and coin rankings
  - Cache score locally and retry if submission fails
  - _Requirements: 13.4, 13.5_

## Task 17. Difficulty Scaling

- [ ] 17.1 Implement DifficultyManager with smooth curves
  - Increase scroll speed along smooth curve over run duration
  - Increase obstacle density and pattern complexity gradually
  - Increase goose base closing speed progressively
  - Avoid discrete steps that create jarring difficulty jumps
  - _Requirements: 19.1, 19.2, 19.3, 19.4_

## Task 18. Visual Polish and Performance

- [ ] 18.1 Implement material sharing and draw call optimization
  - Create shared materials for voxel models
  - Merge static geometry within sections
  - Use texture atlases where applicable
  - Monitor draw calls and ensure under 100 per frame
  - _Requirements: 15.8_

- [ ] 18.2 (P) Implement lane and obstacle visual clarity
  - Make lane boundaries visually obvious without explicit markers
  - Ensure obstacles are instantly distinguishable from background
  - Apply distinct visual treatment to different obstacle types
  - _Requirements: 15.2, 15.3_

- [ ] 18.3 (P) Implement quality toggle for low-end devices
  - Detect low-end devices or provide manual toggle
  - Disable shadows on low quality
  - Disable post-processing effects
  - Reduce particle counts and render resolution
  - _Requirements: 18.1_

## Task 19. Cross-Browser and Mobile Compatibility

- [ ] 19.1 Test and fix cross-browser compatibility
  - Verify functionality in Chrome, Safari, Firefox, and Edge
  - Test on iOS Safari and Android Chrome
  - Handle browser-specific quirks in WebGL and audio
  - Ensure consistent input handling across browsers
  - _Requirements: 20.5_

## Task 20. Integration and End-to-End Testing

- [ ] 20.1 Integrate all systems for complete game flow
  - Wire GameLoop to all managers in correct update order
  - Connect collision events to score, power-up, and progression systems
  - Ensure phase transitions work correctly between all game states
  - Verify restart flow resets all state properly
  - _Requirements: All_

- [ ] 20.2 Write unit tests for core systems
  - Test InputManager swipe detection and action buffering
  - Test CollisionSystem AABB intersection and lane culling
  - Test GooseController state transitions and speed calculations
  - Test ProgressionManager mission progress and unlock logic
  - Test EntityPool acquire/release cycles
  - _Requirements: All_

- [ ] 20.3 Write integration tests for system interactions
  - Test GameLoop and StateManager phase transitions
  - Test SectionLoader and EntityPool section recycling
  - Test AudioManager and GooseController spatial audio
  - Test ProgressionManager and localStorage round-trip
  - _Requirements: All_

- [ ] 20.4* Write E2E tests for critical user flows
  - Test full run from title screen to game over
  - Test Daily Pond seed determinism
  - Test responsive canvas resizing
  - Test mobile swipe controls
  - Test tab blur/focus pause/resume
  - _Requirements: 1.1, 1.3, 1.4, 1.6, 10.5, 13.1, 20.1, 20.2_

- [ ] 20.5* Write performance tests
  - Verify 60 FPS sustained over 180-second run
  - Check for GC pauses over 16ms during gameplay
  - Measure initial load time on throttled network
  - Confirm draw calls remain under 100 per frame
  - _Requirements: 18.1, 18.4_
