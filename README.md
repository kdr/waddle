# Duck Duck Run

A 3D voxel endless runner game built with Three.js for the web.

## Overview

Duck Duck Run is a browser-based endless runner where players control a duck navigating through procedurally generated terrain. Dodge obstacles, collect coins, grab power-ups, and avoid the pursuing goose.

## Tech Stack

- **Three.js** - 3D rendering
- **TypeScript** - Type-safe JavaScript
- **Vite** - Fast build tooling
- **Howler.js** - Audio management
- **Vitest** - Testing framework

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Open http://localhost:5173 in your browser.

### Build

```bash
npm run build
```

### Testing

```bash
npm test
```

## Project Structure

```
src/
  core/       # Game loop, state management
  entities/   # Player, obstacles, coins, power-ups, goose
  input/      # Input handling
  rendering/  # Scene management
  world/      # Ground, procedural sections
  audio/      # Sound effects and music
  types/      # TypeScript type definitions
```

## License

ISC
