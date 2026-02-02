/**
 * Section - Modular world segment for endless runner
 *
 * Section types:
 * - running: Three-lane forward running with obstacles/coins (default)
 * - water: Lane-based swimming with dive mechanics
 * - crossing: Grid-based movement (future)
 * - duckDuckGoose: Rhythm tap mechanic (future)
 *
 * Features:
 * - Poolable for performance
 * - Visual theming per section type
 * - Configurable length and difficulty
 */

import * as THREE from 'three';
import type { SectionType } from '../types';

// Section visual configs
const SECTION_CONFIGS: Record<SectionType, {
  groundColor: number;
  laneColor: number;
  ambientColor: number;
}> = {
  running: {
    groundColor: 0x4a7c59, // Park green
    laneColor: 0x8b7355,   // Dirt path
    ambientColor: 0x90ee90,
  },
  water: {
    groundColor: 0x1e90ff, // Water blue
    laneColor: 0x4169e1,   // Darker blue lanes
    ambientColor: 0x87ceeb,
  },
  crossing: {
    groundColor: 0x696969, // Asphalt gray
    laneColor: 0xffffff,   // White lane markers
    ambientColor: 0xd3d3d3,
  },
  duckDuckGoose: {
    groundColor: 0xffd700, // Golden
    laneColor: 0xffec8b,   // Light gold
    ambientColor: 0xfffacd,
  },
};

// Lane configuration
const LANE_WIDTH = 2;
const TRACK_WIDTH = LANE_WIDTH * 3;

export class Section {
  private mesh: THREE.Group;
  private groundMesh: THREE.Mesh;
  private laneMeshes: THREE.Mesh[];
  private sectionType: SectionType;
  private zPosition: number;
  private length: number;
  private active: boolean;

  constructor() {
    this.sectionType = 'running';
    this.zPosition = 0;
    this.length = 50; // Default section length
    this.active = false;
    this.laneMeshes = [];

    this.mesh = new THREE.Group();
    this.groundMesh = this.createGroundMesh();
    this.mesh.add(this.groundMesh);

    // Create lane dividers
    this.createLaneDividers();

    this.mesh.visible = false;
  }

  /**
   * Create the ground plane mesh
   */
  private createGroundMesh(): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(TRACK_WIDTH + 4, this.length);
    const material = new THREE.MeshStandardMaterial({
      color: SECTION_CONFIGS.running.groundColor,
      roughness: 0.9,
      metalness: 0.1,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;

    return mesh;
  }

  /**
   * Create lane divider lines
   */
  private createLaneDividers(): void {
    const dividerGeometry = new THREE.PlaneGeometry(0.1, this.length);
    const dividerMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.3,
    });

    // Two dividers between three lanes
    for (let i = 0; i < 2; i++) {
      const divider = new THREE.Mesh(dividerGeometry, dividerMaterial.clone());
      divider.rotation.x = -Math.PI / 2;
      divider.position.x = (i === 0 ? -1 : 1) * LANE_WIDTH;
      divider.position.y = 0.01; // Slightly above ground
      this.mesh.add(divider);
      this.laneMeshes.push(divider);
    }
  }

  /**
   * Update mesh appearance for section type
   */
  private updateMeshForType(): void {
    const config = SECTION_CONFIGS[this.sectionType];
    const groundMaterial = this.groundMesh.material as THREE.MeshStandardMaterial;
    groundMaterial.color.setHex(config.groundColor);

    // Update lane dividers
    for (const lane of this.laneMeshes) {
      const laneMaterial = lane.material as THREE.MeshBasicMaterial;
      laneMaterial.color.setHex(config.laneColor);
    }
  }

  /**
   * Get the Three.js group
   */
  getMesh(): THREE.Group {
    return this.mesh;
  }

  /**
   * Check if section is active
   */
  isActive(): boolean {
    return this.active;
  }

  /**
   * Get section type
   */
  getType(): SectionType {
    return this.sectionType;
  }

  /**
   * Get z position (front edge of section)
   */
  getZPosition(): number {
    return this.zPosition;
  }

  /**
   * Get section length
   */
  getLength(): number {
    return this.length;
  }

  /**
   * Get z position of back edge
   */
  getBackZ(): number {
    return this.zPosition + this.length;
  }

  /**
   * Spawn section at specific position
   */
  spawn(type: SectionType, zPosition: number, length: number): void {
    this.sectionType = type;
    this.zPosition = zPosition;
    this.length = length;
    this.active = true;
    this.mesh.visible = true;

    // Update geometry scale for length
    this.groundMesh.scale.y = length / 50; // Base geometry is 50 units

    for (const lane of this.laneMeshes) {
      lane.scale.y = length / 50;
    }

    // Update appearance
    this.updateMeshForType();

    // Position at center of section
    this.mesh.position.set(0, 0, zPosition + length / 2);
  }

  /**
   * Deactivate and hide the section
   */
  deactivate(): void {
    this.active = false;
    this.mesh.visible = false;
  }

  /**
   * Update section each frame - scroll toward player
   */
  update(deltaTime: number, scrollSpeed: number): void {
    if (!this.active) return;

    const dt = deltaTime / 1000;

    // Move section toward player (world scrolling)
    this.zPosition += scrollSpeed * dt;
    this.mesh.position.z = this.zPosition + this.length / 2;

    // Deactivate if completely behind player
    if (this.zPosition > 10) {
      this.deactivate();
    }
  }

  /**
   * Check if player is within this section
   */
  containsZ(z: number): boolean {
    return z >= this.zPosition && z <= this.getBackZ();
  }

  /**
   * Reset for pooling
   */
  reset(): void {
    this.deactivate();
    this.mesh.scale.set(1, 1, 1);
  }
}

/**
 * SectionManager - Handles world section generation and recycling
 */
export class SectionManager {
  private sections: Section[];
  private nextSpawnZ: number;
  private sectionCount: number;
  private currentSectionType: SectionType;
  private sectionsSinceTypeChange: number;

  constructor(scene: THREE.Scene, poolSize: number = 5) {
    this.sections = [];
    this.nextSpawnZ = 10; // Start ahead of player
    this.sectionCount = 0;
    this.currentSectionType = 'running';
    this.sectionsSinceTypeChange = 0;

    // Pre-allocate section pool
    for (let i = 0; i < poolSize; i++) {
      const section = new Section();
      this.sections.push(section);
      scene.add(section.getMesh());
    }

    // Spawn initial sections
    this.spawnInitialSections();
  }

  /**
   * Get an inactive section from the pool
   */
  private acquireSection(): Section | null {
    for (const section of this.sections) {
      if (!section.isActive()) {
        return section;
      }
    }
    return null;
  }

  /**
   * Spawn initial sections to fill visible area
   */
  private spawnInitialSections(): void {
    // Spawn 3 initial running sections
    for (let i = 0; i < 3; i++) {
      this.spawnNextSection();
    }
  }

  /**
   * Get next section type based on pacing rules
   */
  private getNextSectionType(): SectionType {
    this.sectionsSinceTypeChange++;

    // Every 3-5 sections, consider changing type
    if (this.sectionsSinceTypeChange >= 3 + Math.floor(Math.random() * 3)) {
      this.sectionsSinceTypeChange = 0;

      // Weight towards running, occasionally water
      const roll = Math.random();
      if (roll < 0.7) {
        this.currentSectionType = 'running';
      } else if (roll < 0.95) {
        this.currentSectionType = 'water';
      } else {
        // Rare: keep current or switch
        this.currentSectionType = this.currentSectionType === 'running' ? 'water' : 'running';
      }
    }

    return this.currentSectionType;
  }

  /**
   * Get section length based on difficulty
   */
  private getSectionLength(runDuration: number): number {
    // Base length 40-60, increases slightly with difficulty
    const baseLength = 40 + Math.random() * 20;
    const difficultyBonus = Math.min(20, runDuration / 10000 * 10);
    return baseLength + difficultyBonus;
  }

  /**
   * Spawn the next section
   */
  spawnNextSection(runDuration: number = 0): Section | null {
    const section = this.acquireSection();
    if (!section) {
      console.warn('No available sections in pool');
      return null;
    }

    const type = this.getNextSectionType();
    const length = this.getSectionLength(runDuration);

    section.spawn(type, this.nextSpawnZ, length);
    this.nextSpawnZ -= length;
    this.sectionCount++;

    return section;
  }

  /**
   * Update all sections and spawn new ones as needed
   */
  update(deltaTime: number, scrollSpeed: number, runDuration: number): void {
    // Update existing sections
    for (const section of this.sections) {
      section.update(deltaTime, scrollSpeed);
    }

    // Spawn new sections as needed to keep visible area filled
    // Check if we need more sections ahead
    const furthestZ = this.getFurthestActiveZ();
    if (furthestZ > -100) {
      this.spawnNextSection(runDuration);
    }
  }

  /**
   * Get the furthest (most negative) z position of active sections
   */
  private getFurthestActiveZ(): number {
    let furthest = 0;
    for (const section of this.sections) {
      if (section.isActive()) {
        const backZ = section.getZPosition();
        if (backZ < furthest) {
          furthest = backZ;
        }
      }
    }
    return furthest;
  }

  /**
   * Get the section at a given z position
   */
  getSectionAt(z: number): Section | null {
    for (const section of this.sections) {
      if (section.isActive() && section.containsZ(z)) {
        return section;
      }
    }
    return null;
  }

  /**
   * Get current section type at player position
   */
  getCurrentSectionType(): SectionType {
    // Player is at z=0, find section containing that
    const section = this.getSectionAt(0);
    return section?.getType() ?? 'running';
  }

  /**
   * Get active section count
   */
  getActiveCount(): number {
    return this.sections.filter(s => s.isActive()).length;
  }

  /**
   * Reset all sections
   */
  reset(): void {
    for (const section of this.sections) {
      section.reset();
    }
    this.nextSpawnZ = 10;
    this.sectionCount = 0;
    this.currentSectionType = 'running';
    this.sectionsSinceTypeChange = 0;

    // Respawn initial sections
    this.spawnInitialSections();
  }
}
