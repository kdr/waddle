# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Duck Duck Run is a 3D voxel endless runner game built with Three.js for the browser. Players control a duck avoiding obstacles, collecting coins, and evading a pursuing goose.

## Commands

```bash
npm run dev        # Start dev server (http://localhost:3000)
npm run build      # TypeScript compile + Vite build
npm test           # Run tests once
npm run test:watch # Run tests in watch mode
```

## Architecture

### Manager Pattern with Game Loop
The game uses a central GameLoop that coordinates singleton managers each frame:
- **InputManager** → polls input, returns `InputAction[]`
- **StateManager** → updates game phase FSM and state
- **SceneManager** → renders Three.js scene
- **AudioManager** → handles Howler.js spatial audio

Update order per frame: Input → State → Entities → Render → Audio

### Entity System
Entities (Player, Goose, Coin, Obstacle, PowerUp) are managed through object pools to prevent GC during gameplay. Each entity manager owns its pool and handles spawning/recycling.

### Key Files
- `src/main.ts` - Entry point, initializes all systems
- `src/core/GameLoop.ts` - RAF-based loop with deltaTime capping at 100ms
- `src/core/StateManager.ts` - Game phase FSM (loading → title → playing → gameOver)
- `src/types/index.ts` - All TypeScript type definitions

### World Generation
`SectionManager` generates procedural world sections. Sections scroll toward the player; entities recycle when off-screen.

### Collision Detection
Lane-based AABB collision. Player fixed at origin; world moves toward player.

## Code Conventions

- Path alias: `@/*` maps to `src/*`
- Singletons via `getXxxManager()` factory functions
- deltaTime in milliseconds (capped at 100ms)
- Three lanes: 0 (left), 1 (center), 2 (right)

## Spec-Driven Development (Kiro)

This project uses Kiro-style specification workflow.

### Paths
- Steering: `.kiro/steering/`
- Specs: `.kiro/specs/`

### Workflow
1. `/kiro:spec-init "description"` - Initialize new spec
2. `/kiro:spec-requirements {feature}` - Generate requirements
3. `/kiro:spec-design {feature}` - Create technical design
4. `/kiro:spec-tasks {feature}` - Generate implementation tasks
5. `/kiro:spec-impl {feature}` - Implement tasks

Use `/kiro:spec-status {feature}` to check progress.
