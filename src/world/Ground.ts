/**
 * Ground - Simple ground plane and lane visualization
 *
 * Creates the track that Waddles runs on with three lanes.
 * This is a placeholder that will be replaced with proper section-based world generation.
 */

import * as THREE from 'three';

// Ground settings
const GROUND_WIDTH = 8;
const GROUND_LENGTH = 100;
const GROUND_COLOR = 0x4a7c3f; // Park green
const LANE_LINE_COLOR = 0x2d5a27; // Darker green for lane hints

// Lane settings
const LANE_WIDTH = 2;
const NUM_LANES = 3;

export class Ground {
  private mesh: THREE.Group;

  constructor() {
    this.mesh = this.createGround();
  }

  /**
   * Create the ground mesh with lane hints
   */
  private createGround(): THREE.Group {
    const group = new THREE.Group();

    // Main ground plane
    const groundGeometry = new THREE.PlaneGeometry(GROUND_WIDTH, GROUND_LENGTH);
    const groundMaterial = new THREE.MeshStandardMaterial({
      color: GROUND_COLOR,
      roughness: 0.8,
      metalness: 0.1,
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.position.z = -GROUND_LENGTH / 2 + 10; // Extend forward from player
    ground.receiveShadow = true;
    group.add(ground);

    // Add subtle lane dividers
    const dividerMaterial = new THREE.MeshStandardMaterial({
      color: LANE_LINE_COLOR,
      roughness: 0.9,
    });

    for (let i = 0; i < NUM_LANES - 1; i++) {
      const dividerGeometry = new THREE.PlaneGeometry(0.1, GROUND_LENGTH);
      const divider = new THREE.Mesh(dividerGeometry, dividerMaterial);
      divider.rotation.x = -Math.PI / 2;
      divider.position.y = 0.01; // Slightly above ground
      divider.position.x = -LANE_WIDTH / 2 + (i * LANE_WIDTH) - LANE_WIDTH / 2 + LANE_WIDTH;
      divider.position.z = -GROUND_LENGTH / 2 + 10;
      group.add(divider);
    }

    // Add edge markers
    const edgeMaterial = new THREE.MeshStandardMaterial({
      color: 0x8b4513, // Brown for edges
      roughness: 0.9,
    });

    [-GROUND_WIDTH / 2, GROUND_WIDTH / 2].forEach(xPos => {
      const edgeGeometry = new THREE.BoxGeometry(0.3, 0.2, GROUND_LENGTH);
      const edge = new THREE.Mesh(edgeGeometry, edgeMaterial);
      edge.position.set(xPos, 0.1, -GROUND_LENGTH / 2 + 10);
      edge.castShadow = true;
      edge.receiveShadow = true;
      group.add(edge);
    });

    return group;
  }

  /**
   * Get the Three.js mesh
   */
  getMesh(): THREE.Group {
    return this.mesh;
  }

  /**
   * Update ground position to create infinite scrolling effect
   * In the full implementation, this will be handled by the WorldScroller
   */
  update(_scrollOffset: number): void {
    // For now, just keep ground static
    // Future: implement tile recycling for infinite ground
  }
}
