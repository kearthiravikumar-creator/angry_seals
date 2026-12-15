// ─────────────────────────────────────────────
//  SaveSystem — localStorage persistence
//  All game state that must survive a page
//  refresh flows through this module.
// ─────────────────────────────────────────────

import { SAVE_KEY } from '../config/GameConfig';
import type { SaveData, AppearanceConfig } from '../types/GameTypes';

const CURRENT_VERSION = 1;

function defaultAppearance(): AppearanceConfig {
  return { baseColor: 0x888888, accessories: [] };
}

function defaultSave(): SaveData {
  return {
    version: CURRENT_VERSION,
    campaign: {
      levelsCompleted: {},
      totalStars: 0,
      unlockedLevels: [1], // Level 1 always unlocked
    },
    customization: {
      speedy:   defaultAppearance(),
      standard: defaultAppearance(),
      chunky:   defaultAppearance(),
      unlockedAccessories: [],
    },
    achievements: {
      unlocked: [],
    },
    settings: {
      musicVolume: 0.7,
      sfxVolume:   1.0,
      fullscreen:  false,
    },
  };
}

export class SaveSystem {
  private data: SaveData;

  constructor() {
    this.data = this.load();
  }

  // ── Load ────────────────────────────────────
  private load(): SaveData {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();

      const parsed = JSON.parse(raw) as SaveData;

      // Version mismatch → reset rather than corrupt
      if (parsed.version !== CURRENT_VERSION) {
        console.warn('[SaveSystem] Save version mismatch — resetting to defaults.');
        return defaultSave();
      }

      return parsed;
    } catch (e) {
      console.warn('[SaveSystem] Failed to parse save data — resetting.', e);
      return defaultSave();
    }
  }

  // ── Save ────────────────────────────────────
  save(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch (e) {
      console.error('[SaveSystem] Could not write to localStorage.', e);
    }
  }

  // ── Reset ───────────────────────────────────
  reset(): void {
    this.data = defaultSave();
    this.save();
  }

  // ── Accessors ───────────────────────────────
  getData(): SaveData {
    return this.data;
  }

  getSettings() {
    return this.data.settings;
  }

  getCampaign() {
    return this.data.campaign;
  }

  getCustomization() {
    return this.data.customization;
  }

  getAchievements() {
    return this.data.achievements;
  }

  // ── Campaign helpers ────────────────────────
  isLevelUnlocked(levelId: number): boolean {
    return this.data.campaign.unlockedLevels.includes(levelId);
  }

  getLevelStars(levelId: number): number {
    return this.data.campaign.levelsCompleted[levelId]?.stars ?? 0;
  }

  completeLevel(levelId: number, stars: number, score: number): void {
    const existing = this.data.campaign.levelsCompleted[levelId];
    const prevStars = existing?.stars ?? 0;

    // Never reduce stars on replay
    const newStars = Math.max(prevStars, Math.min(3, stars));
    const prevScore = existing?.bestScore ?? 0;

    this.data.campaign.levelsCompleted[levelId] = {
      stars:     newStars,
      bestScore: Math.max(prevScore, score),
      completed: true,
    };

    // Recalculate total stars
    this.data.campaign.totalStars = Object.values(this.data.campaign.levelsCompleted)
      .reduce((sum, l) => sum + l.stars, 0);

    // Unlock next level
    const nextLevel = levelId + 1;
    if (nextLevel <= 18 && !this.data.campaign.unlockedLevels.includes(nextLevel)) {
      this.data.campaign.unlockedLevels.push(nextLevel);
    }

    this.save();
  }

  // ── Achievement helpers ─────────────────────
  hasAchievement(id: string): boolean {
    return this.data.achievements.unlocked.includes(id);
  }

  unlockAchievement(id: string): boolean {
    if (this.hasAchievement(id)) return false;
    this.data.achievements.unlocked.push(id);
    this.save();
    return true; // true = newly unlocked
  }

  // ── Settings helpers ────────────────────────
  updateSettings(partial: Partial<SaveData['settings']>): void {
    Object.assign(this.data.settings, partial);
    this.save();
  }

  // ── Accessory helpers ───────────────────────
  unlockAccessory(id: string): void {
    if (!this.data.customization.unlockedAccessories.includes(id)) {
      this.data.customization.unlockedAccessories.push(id);
      this.save();
    }
  }

  saveAppearance(sealId: 'speedy' | 'standard' | 'chunky', appearance: AppearanceConfig): void {
    this.data.customization[sealId] = appearance;
    this.save();
  }
}

// Singleton — one instance shared across all Phaser scenes via the registry
let _instance: SaveSystem | null = null;

export function getSaveSystem(): SaveSystem {
  if (!_instance) _instance = new SaveSystem();
  return _instance;
}
