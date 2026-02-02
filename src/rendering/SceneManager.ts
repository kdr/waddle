/**
 * SceneManager - Three.js scene, camera, and renderer management
 *
 * Responsibilities:
 * - Owns Three.js Scene, PerspectiveCamera, WebGLRenderer
 * - Camera follows player with trailing offset
 * - Handles resize events
 * - Manages basic lighting setup
 */

import * as THREE from 'three';
import type { SceneConfig } from '../types';

const DEFAULT_CONFIG: SceneConfig = {
  antialias: true,
  shadowMapEnabled: true,
  pixelRatio: Math.min(window.devicePixelRatio, 2),
};

// Camera settings
const CAMERA_FOV = 60;
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 1000;
const CAMERA_POSITION = new THREE.Vector3(0, 5, 10);
const CAMERA_LOOK_AT = new THREE.Vector3(0, 0, -10);

// Lighting
const AMBIENT_LIGHT_COLOR = 0xffffff;
const AMBIENT_LIGHT_INTENSITY = 0.6;
const DIRECTIONAL_LIGHT_COLOR = 0xffffff;
const DIRECTIONAL_LIGHT_INTENSITY = 0.8;
const DIRECTIONAL_LIGHT_POSITION = new THREE.Vector3(10, 20, 10);

// Sky color
const SKY_COLOR = 0x87ceeb;

export interface SceneManagerService {
  initialize(container: HTMLElement, config?: Partial<SceneConfig>): void;
  resize(): void;
  render(): void;
  getCamera(): THREE.PerspectiveCamera;
  getScene(): THREE.Scene;
  getRenderer(): THREE.WebGLRenderer;
}

export class SceneManager implements SceneManagerService {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer | null = null;
  private container: HTMLElement | null = null;
  private config: SceneConfig;

  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(SKY_COLOR);

    this.camera = new THREE.PerspectiveCamera(
      CAMERA_FOV,
      1, // Will be updated on initialize
      CAMERA_NEAR,
      CAMERA_FAR
    );
    this.camera.position.copy(CAMERA_POSITION);
    this.camera.lookAt(CAMERA_LOOK_AT);

    this.config = { ...DEFAULT_CONFIG };

    // Setup lighting
    this.setupLighting();
  }

  /**
   * Initialize the renderer and attach to container
   */
  initialize(container: HTMLElement, config: Partial<SceneConfig> = {}): void {
    this.container = container;
    this.config = { ...this.config, ...config };

    // Create renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.config.antialias,
      powerPreference: 'high-performance',
    });

    this.renderer.setPixelRatio(this.config.pixelRatio);
    this.renderer.shadowMap.enabled = this.config.shadowMapEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Append to container
    container.appendChild(this.renderer.domElement);

    // Set initial size
    this.resize();

    // Listen for resize
    window.addEventListener('resize', this.handleResize);
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    window.removeEventListener('resize', this.handleResize);

    if (this.renderer) {
      this.renderer.dispose();
      if (this.container && this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
    }

    this.renderer = null;
    this.container = null;
  }

  /**
   * Handle window resize
   */
  resize(): void {
    if (!this.container || !this.renderer) return;

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
  }

  /**
   * Render the scene
   */
  render(): void {
    if (!this.renderer) return;
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Get the Three.js scene
   */
  getScene(): THREE.Scene {
    return this.scene;
  }

  /**
   * Get the camera
   */
  getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  /**
   * Get the renderer
   */
  getRenderer(): THREE.WebGLRenderer {
    if (!this.renderer) {
      throw new Error('SceneManager not initialized');
    }
    return this.renderer;
  }

  /**
   * Add an object to the scene
   */
  add(object: THREE.Object3D): void {
    this.scene.add(object);
  }

  /**
   * Remove an object from the scene
   */
  remove(object: THREE.Object3D): void {
    this.scene.remove(object);
  }

  /**
   * Set up scene lighting
   */
  private setupLighting(): void {
    // Ambient light for general illumination
    const ambientLight = new THREE.AmbientLight(
      AMBIENT_LIGHT_COLOR,
      AMBIENT_LIGHT_INTENSITY
    );
    this.scene.add(ambientLight);

    // Directional light for shadows and depth
    const directionalLight = new THREE.DirectionalLight(
      DIRECTIONAL_LIGHT_COLOR,
      DIRECTIONAL_LIGHT_INTENSITY
    );
    directionalLight.position.copy(DIRECTIONAL_LIGHT_POSITION);
    directionalLight.castShadow = true;

    // Shadow map settings
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    directionalLight.shadow.camera.near = 0.5;
    directionalLight.shadow.camera.far = 100;
    directionalLight.shadow.camera.left = -20;
    directionalLight.shadow.camera.right = 20;
    directionalLight.shadow.camera.top = 20;
    directionalLight.shadow.camera.bottom = -20;

    this.scene.add(directionalLight);
  }

  /**
   * Bound resize handler
   */
  private handleResize = (): void => {
    this.resize();
  };
}

// Singleton instance
let sceneManagerInstance: SceneManager | null = null;

export function getSceneManager(): SceneManager {
  if (!sceneManagerInstance) {
    sceneManagerInstance = new SceneManager();
  }
  return sceneManagerInstance;
}
