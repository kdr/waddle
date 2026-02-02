# Research & Design Decisions

## Summary
- **Feature**: `duck-duck-run-game`
- **Discovery Scope**: New Feature (Greenfield)
- **Key Findings**:
  - Object pooling is essential for endless runners to prevent GC spikes; pool sections, coins, obstacles, and power-ups
  - Voxel models from MagicaVoxel should be exported to glTF/GLB with mesh optimization (rectangle decomposition can reduce vertices by 99%)
  - Howler.js is the recommended audio library with built-in spatial audio plugin for 3D positioning
  - Simple state management preferred over full ECS for this scope; ECS adds complexity without proportional benefit for single-player endless runner

## Research Log

### Three.js Endless Runner Architecture
- **Context**: Determining optimal architecture for browser-based endless runner with Three.js
- **Sources Consulted**:
  - [Envato Tuts+ Three.js Endless Runner Tutorial](https://code.tutsplus.com/creating-a-simple-3d-endless-runner-game-using-three-js--cms-29157t)
  - [Object Pooling in Three.js (Hashnode)](https://kingdavvid.hashnode.dev/introduction-to-object-pooling-in-threejs)
  - [GitHub: gnurtuv/web-runner-game](https://github.com/gnurtuv/web-runner-game)
  - [GitHub: juwalbose/ThreeJSEndlessRunner3D](https://github.com/juwalbose/ThreeJSEndlessRunner3D)
- **Findings**:
  - Fixed player with world moving toward camera is the standard pattern
  - Object pooling for ground segments recycles when z exceeds camera threshold
  - AABB collision detection sufficient for lane-based runners (no physics engine needed)
  - Pre-create pool on start with `createPool` methods; return to pool via `returnToPool` when off-screen
- **Implications**: Design uses fixed-player world-scrolling pattern with comprehensive object pooling

### Voxel Rendering and glTF Pipeline
- **Context**: Optimizing voxel asset workflow from MagicaVoxel to Three.js
- **Sources Consulted**:
  - [Rendering .vox Files (coding.kiwi)](https://blog.coding.kiwi/rendering-vox-files/)
  - [MagicaVoxel to Three.js Howto (Lucio Paiva)](https://luciopaiva.com/magicavoxel-threejs-howto/)
  - [V-Optimizer for Voxel Mesh Optimization](https://vailor1.itch.io/v-optimizer)
  - [Smooth Voxels Three.js Resources](https://threejsresources.com/tool/smooth-voxels)
- **Findings**:
  - glTF/GLB format reduces load times by ~50% compared to OBJ/FBX
  - Rectangle decomposition can reduce triangle count by 99.6% for simple surfaces
  - MagicaVoxel auto-merges same-colored voxels; varied colors prevent mesh simplification
  - V-Optimizer exports optimized glTF from .vox files with multiple meshing algorithms
  - Bake shadows in Blender for soft shadows without real-time cost
- **Implications**: Asset pipeline: MagicaVoxel → V-Optimizer → glTF/GLB with baked AO

### Web Audio for Spatial Sound
- **Context**: Implementing spatial audio for goose pursuit and environmental sounds
- **Sources Consulted**:
  - [Howler.js Official Site](https://howlerjs.com/)
  - [Howler.js GitHub 3D Example](https://github.com/goldfire/howler.js/tree/master/examples/3d)
  - [Web Audio Library Comparison (UI Module)](https://uimodule.com/introduction-to-frontend-web-audio-tools-howler-js-and-tone-js/)
- **Findings**:
  - Howler.js: 7KB gzipped, Web Audio with HTML5 fallback, built-in spatial plugin
  - Spatial plugin uses HRTF or equalpower panning models
  - Listener position in 3D space; sounds positioned relative to listener
  - Used by Google, Disney, Mozilla, Lego
  - Tone.js better for synthesis/sequencing, overkill for game SFX
- **Implications**: Howler.js with spatial plugin for all game audio; goose z-position drives volume

### State Management Approach
- **Context**: Evaluating ECS vs simpler state management for game state
- **Sources Consulted**:
  - [Web Game Dev: ECS Architecture](https://www.webgamedev.com/code-architecture/ecs)
  - [Miski ECS (TypeScript)](https://phughesmcr.github.io/Miski/)
  - [Ape-ECS GitHub](https://github.com/fritzy/ape-ecs)
- **Findings**:
  - ECS provides composition over inheritance, separates data from logic
  - Benefits: efficient queries, serialization, code reuse across projects
  - Drawbacks: additional abstraction layer, learning curve, overkill for simple games
  - Single-player endless runner has predictable entity types (player, goose, obstacles, coins)
- **Implications**: Use simple class-based state management; ECS unnecessary for this scope

### Input Handling for Mobile/Desktop
- **Context**: Unified input system for swipe gestures and keyboard
- **Sources Consulted**:
  - [MDN: Touch Events](https://developer.mozilla.org/en-US/docs/Web/API/Touch_events)
  - [Tocca.js (1KB gesture library)](https://gianlucaguarini.com/Tocca.js/)
  - [ZingTouch for game gestures](https://zingchart.github.io/zingtouch/)
- **Findings**:
  - Pointer Events preferred over Touch Events for unified mouse/touch handling
  - CSS `touch-action: pan-y` prevents unwanted browser gestures while allowing vertical scroll
  - Threshold + restraint pattern prevents accidental diagonal swipes
  - 200ms input buffer prevents dropped inputs during animations
- **Implications**: Custom InputManager with PointerEvents; normalize to action enum (LANE_LEFT, LANE_RIGHT, JUMP, DIVE)

### Three.js Version and Module System
- **Context**: Confirming Three.js version requirements and import patterns
- **Sources Consulted**:
  - [Three.js Migration Guide (GitHub Wiki)](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
  - [Three.js Releases](https://github.com/mrdoob/three.js/releases)
- **Findings**:
  - r160+ removed build/three.js; ES modules only
  - GLTFLoader and addons in examples/jsm directory only
  - KHR_materials_pbrSpecularGlossiness removed; use metal/rough workflow
  - AnimationMixer pattern: load GLTF → create mixer → clip actions
- **Implications**: Target Three.js r160+; use ES modules; metal/rough materials only

## Architecture Pattern Evaluation

| Option | Description | Strengths | Risks / Limitations | Notes |
|--------|-------------|-----------|---------------------|-------|
| Game Loop + Managers | Central loop with specialized managers (Scene, Input, Audio, State) | Simple, predictable, easy debugging | Less flexible for complex entity behaviors | Recommended for this scope |
| Entity Component System | Entities as IDs, components as data, systems as logic | Highly composable, cache-friendly queries | Overkill for fixed entity types, learning curve | Better for MMO/sandbox games |
| Finite State Machine | States for game phases (menu, playing, paused, gameover) | Clear phase transitions, easy to reason about | Can combine with managers | Use FSM for game phase, managers for subsystems |

**Selected Pattern**: Game Loop + Manager pattern with FSM for game phases. This provides clear boundaries, simple debugging, and appropriate complexity for single-player endless runner.

## Design Decisions

### Decision: Object Pooling Strategy
- **Context**: Prevent GC pauses during gameplay that cause frame drops
- **Alternatives Considered**:
  1. Create/destroy objects dynamically — simple but causes GC spikes
  2. Pre-allocate fixed pools per type — predictable memory, no runtime allocation
  3. Dynamic pool sizing — complexity without clear benefit for predictable game
- **Selected Approach**: Pre-allocated fixed pools for each poolable type (sections, coins, obstacles, power-ups, ducklings)
- **Rationale**: Endless runners have predictable maximum on-screen objects; fixed pools prevent all runtime allocation
- **Trade-offs**: Higher initial memory usage, but eliminates frame drops from GC
- **Follow-up**: Profile pool sizes during development; adjust based on actual section density

### Decision: World Scrolling vs Player Movement
- **Context**: How to create endless runner illusion
- **Alternatives Considered**:
  1. Move player forward, reposition world chunks — mathematically complex, floating point issues at distance
  2. Fixed player, world moves toward camera — simple math, no precision issues
- **Selected Approach**: Fixed player at origin; world moves toward camera
- **Rationale**: Industry standard for endless runners; avoids floating point precision issues at long distances
- **Trade-offs**: Camera follows player but player position is constant
- **Follow-up**: None; this is well-established pattern

### Decision: Audio Library Selection
- **Context**: Need spatial audio for goose pursuit mechanic
- **Alternatives Considered**:
  1. Raw Web Audio API — maximum control, significant boilerplate
  2. Howler.js — lightweight, spatial plugin, HTML5 fallback
  3. Tone.js — powerful synthesis, but overkill for SFX-focused game
- **Selected Approach**: Howler.js with spatial plugin
- **Rationale**: 7KB gzipped, built-in spatial audio, proven in major games, HTML5 fallback for compatibility
- **Trade-offs**: Less control than raw API, but simpler integration
- **Follow-up**: Test spatial audio on mobile Safari

### Decision: Collision Detection Approach
- **Context**: Detect player-obstacle and player-collectible collisions
- **Alternatives Considered**:
  1. Physics engine (Cannon.js, Rapier) — full physics simulation
  2. Three.js Raycaster — precise but expensive per-frame
  3. AABB (Axis-Aligned Bounding Box) — simple box intersection tests
- **Selected Approach**: AABB collision detection with lane-based optimization
- **Rationale**: Lane-based runner only needs lateral and vertical checks; AABB is sufficient and fast
- **Trade-offs**: Less precise than mesh-based detection, but imperceptible in fast-paced runner
- **Follow-up**: Use lane index + vertical state for coarse check before AABB for optimization

### Decision: Section Prefab Format
- **Context**: How to define hand-authored section content
- **Alternatives Considered**:
  1. JSON scene graphs — lightweight, easy to edit
  2. glTF scenes — binary efficient but harder to edit
  3. Code-based prefabs — type-safe but less flexible for content creators
- **Selected Approach**: JSON prefab definitions referencing asset IDs; assets as glTF/GLB
- **Rationale**: JSON for placement/spawning logic; glTF for 3D geometry. Separation allows independent iteration
- **Trade-offs**: Two file types to maintain; but clear separation of concerns
- **Follow-up**: Define JSON schema for prefab validation

## Risks & Mitigations
- **Mobile Safari Audio Autoplay** — Audio context requires user gesture; start with muted, unmute on first tap
- **Low-End Device Performance** — Quality toggle for shadows, post-processing; asset LOD per environment
- **glTF Loading Latency** — Stream assets per environment; preload next environment during gameplay
- **Input Responsiveness** — 200ms buffer, but test on high-latency mobile connections

## References
- [Three.js Documentation](https://threejs.org/docs/) — Core API reference
- [Howler.js Documentation](https://howlerjs.com/) — Audio API and spatial plugin
- [MDN Touch Events](https://developer.mozilla.org/en-US/docs/Web/API/Touch_events) — Input handling reference
- [Three.js Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide) — Version compatibility
- [MagicaVoxel](https://ephtracy.github.io/) — Voxel art creation tool
- [V-Optimizer](https://vailor1.itch.io/v-optimizer) — Voxel to glTF optimization
