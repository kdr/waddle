/**
 * AudioManager - Game audio and spatial sound management
 *
 * Uses Howler.js for:
 * - Sound effects (jump, collect, stumble, etc.)
 * - Goose honking with spatial audio (volume scales with distance)
 * - Background music per environment
 *
 * Features:
 * - Lazy loading of audio assets
 * - Spatial audio for goose proximity
 * - Volume controls
 * - Mute toggle
 */

import { Howl, Howler } from 'howler';
import type { SoundId } from '../types';

// Sound configuration
interface SoundConfig {
  src: string[];
  volume: number;
  loop?: boolean;
  spatial?: boolean;
}

// Sound definitions - using placeholder paths for now
const SOUND_CONFIGS: Partial<Record<SoundId, SoundConfig>> = {
  // SFX
  jump: { src: ['/audio/sfx/jump.mp3'], volume: 0.6 },
  quack: { src: ['/audio/sfx/quack.mp3'], volume: 0.5 },
  splash: { src: ['/audio/sfx/splash.mp3'], volume: 0.7 },
  collect: { src: ['/audio/sfx/collect.mp3'], volume: 0.4 },
  powerUp: { src: ['/audio/sfx/powerup.mp3'], volume: 0.7 },
  honk: { src: ['/audio/sfx/honk.mp3'], volume: 0.8, spatial: true },
  footstep: { src: ['/audio/sfx/footstep.mp3'], volume: 0.2 },
  gameOver: { src: ['/audio/sfx/gameover.mp3'], volume: 0.8 },

  // Music - one per environment
  musicPark: { src: ['/audio/music/park.mp3'], volume: 0.3, loop: true },
  musicFarm: { src: ['/audio/music/farm.mp3'], volume: 0.3, loop: true },
  musicCity: { src: ['/audio/music/city.mp3'], volume: 0.3, loop: true },
  musicWetlands: { src: ['/audio/music/wetlands.mp3'], volume: 0.3, loop: true },
};

export class AudioManager {
  private sounds: Map<SoundId, Howl> = new Map();
  private currentMusic: SoundId | null = null;
  private muted: boolean = false;
  private masterVolume: number = 1.0;
  private sfxVolume: number = 1.0;
  private musicVolume: number = 0.5;

  // Goose honk state
  private honkInterval: number | null = null;
  private gooseDistance: number = 100;

  constructor() {
    // Check for user's stored preferences
    this.loadPreferences();
  }

  /**
   * Load user preferences from localStorage
   */
  private loadPreferences(): void {
    const stored = localStorage.getItem('duckDuckRun_audioPrefs');
    if (stored) {
      try {
        const prefs = JSON.parse(stored);
        this.muted = prefs.muted ?? false;
        this.masterVolume = prefs.masterVolume ?? 1.0;
        this.sfxVolume = prefs.sfxVolume ?? 1.0;
        this.musicVolume = prefs.musicVolume ?? 0.5;
      } catch {
        // Ignore parse errors
      }
    }

    // Apply mute state
    Howler.mute(this.muted);
  }

  /**
   * Save preferences to localStorage
   */
  private savePreferences(): void {
    localStorage.setItem('duckDuckRun_audioPrefs', JSON.stringify({
      muted: this.muted,
      masterVolume: this.masterVolume,
      sfxVolume: this.sfxVolume,
      musicVolume: this.musicVolume,
    }));
  }

  /**
   * Get or create a Howl instance for a sound
   */
  private getSound(id: SoundId): Howl | null {
    // Return cached sound if exists
    if (this.sounds.has(id)) {
      return this.sounds.get(id)!;
    }

    // Get config
    const config = SOUND_CONFIGS[id];
    if (!config) {
      console.warn(`No sound config for: ${id}`);
      return null;
    }

    // Create new Howl instance
    const howl = new Howl({
      src: config.src,
      volume: config.volume * this.masterVolume * (config.loop ? this.musicVolume : this.sfxVolume),
      loop: config.loop ?? false,
      preload: true,
      onloaderror: (_id, error) => {
        console.warn(`Failed to load sound ${id}:`, error);
      },
    });

    this.sounds.set(id, howl);
    return howl;
  }

  /**
   * Play a sound effect
   */
  play(id: SoundId): void {
    const sound = this.getSound(id);
    if (sound) {
      sound.play();
    }
  }

  /**
   * Play music for current environment
   */
  playMusic(id: SoundId): void {
    // Stop current music if different
    if (this.currentMusic && this.currentMusic !== id) {
      this.stopMusic();
    }

    if (this.currentMusic === id) {
      return; // Already playing
    }

    const sound = this.getSound(id);
    if (sound) {
      sound.play();
      this.currentMusic = id;
    }
  }

  /**
   * Stop current music
   */
  stopMusic(): void {
    if (this.currentMusic) {
      const sound = this.sounds.get(this.currentMusic);
      if (sound) {
        sound.stop();
      }
      this.currentMusic = null;
    }
  }

  /**
   * Update goose distance for spatial honking
   * Distance: 0 = caught, 100 = starting distance
   */
  updateGooseDistance(distance: number): void {
    this.gooseDistance = distance;
  }

  /**
   * Start the goose honking loop
   * Honk frequency and volume increase as goose gets closer
   */
  startGooseHonking(): void {
    if (this.honkInterval !== null) {
      return; // Already running
    }

    this.honkInterval = window.setInterval(() => {
      this.playGooseHonk();
    }, this.getHonkInterval());
  }

  /**
   * Stop the goose honking loop
   */
  stopGooseHonking(): void {
    if (this.honkInterval !== null) {
      clearInterval(this.honkInterval);
      this.honkInterval = null;
    }
  }

  /**
   * Play a goose honk with volume based on distance
   */
  private playGooseHonk(): void {
    const sound = this.getSound('honk');
    if (!sound) return;

    // Calculate volume based on distance (0-100)
    // Closer = louder: at distance 0, volume = 1.0; at distance 100, volume = 0.1
    const normalizedDistance = Math.max(0, Math.min(100, this.gooseDistance));
    const volume = 0.1 + (1 - normalizedDistance / 100) * 0.9;

    // Set volume and play
    sound.volume(volume * this.masterVolume * this.sfxVolume);
    sound.play();

    // Update interval for next honk (closer = more frequent)
    if (this.honkInterval !== null) {
      clearInterval(this.honkInterval);
      this.honkInterval = window.setInterval(() => {
        this.playGooseHonk();
      }, this.getHonkInterval());
    }
  }

  /**
   * Get honk interval based on goose distance
   * Closer = more frequent honks
   */
  private getHonkInterval(): number {
    // At distance 100: honk every 3000ms
    // At distance 0: honk every 500ms
    const normalizedDistance = Math.max(0, Math.min(100, this.gooseDistance));
    return 500 + (normalizedDistance / 100) * 2500;
  }

  /**
   * Toggle mute
   */
  toggleMute(): boolean {
    this.muted = !this.muted;
    Howler.mute(this.muted);
    this.savePreferences();
    return this.muted;
  }

  /**
   * Check if muted
   */
  isMuted(): boolean {
    return this.muted;
  }

  /**
   * Set master volume (0-1)
   */
  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    Howler.volume(this.masterVolume);
    this.savePreferences();
  }

  /**
   * Set SFX volume (0-1)
   */
  setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    this.savePreferences();
  }

  /**
   * Set music volume (0-1)
   */
  setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));

    // Update current music volume
    if (this.currentMusic) {
      const sound = this.sounds.get(this.currentMusic);
      if (sound) {
        const config = SOUND_CONFIGS[this.currentMusic];
        sound.volume((config?.volume ?? 0.3) * this.masterVolume * this.musicVolume);
      }
    }

    this.savePreferences();
  }

  /**
   * Reset all audio state (for new game)
   */
  reset(): void {
    this.stopGooseHonking();
    this.stopMusic();
    this.gooseDistance = 100;
  }

  /**
   * Clean up all sounds
   */
  dispose(): void {
    this.reset();
    for (const sound of this.sounds.values()) {
      sound.unload();
    }
    this.sounds.clear();
  }
}

// Singleton instance
let audioManagerInstance: AudioManager | null = null;

export function getAudioManager(): AudioManager {
  if (!audioManagerInstance) {
    audioManagerInstance = new AudioManager();
  }
  return audioManagerInstance;
}
