// ─────────────────────────────────────────────
//  Shared TypeScript types for Angry Seals
// ─────────────────────────────────────────────

// ── Seals ──────────────────────────────────────
export type SealType = 'speedy' | 'standard' | 'chunky';

export interface SealConfig {
  id: SealType;
  name: string;
  mass: number; // kg
  color: number; // Phaser hex colour for placeholder
  bodyColor: number;
}

// ── Elastic types ──────────────────────────────
export type ElasticType = 'soft' | 'standard' | 'strong' | 'super';

export interface ElasticConfig {
  id: ElasticType;
  name: string;
  stiffness: number; // k in N/m
  color: number;
}

// ── Destinations ───────────────────────────────
export type Destination = 'earth' | 'moon' | 'jupiter';

export interface DestinationConfig {
  id: Destination;
  name: string;
  gravity: number; // m/s²
  bgColor: number;
  groundColor: number;
  levelRange: [number, number]; // inclusive level IDs
}

// ── Save data ──────────────────────────────────
export interface LevelSaveData {
  stars: number;      // 0–3
  bestScore: number;
  completed: boolean;
}

export interface AppearanceConfig {
  baseColor: number;
  accessories: string[]; // accessory IDs currently equipped
}

export interface SaveData {
  version: number;
  campaign: {
    levelsCompleted: Record<number, LevelSaveData>;
    totalStars: number;
    unlockedLevels: number[];
  };
  customization: {
    speedy: AppearanceConfig;
    standard: AppearanceConfig;
    chunky: AppearanceConfig;
    unlockedAccessories: string[];
  };
  achievements: {
    unlocked: string[];
  };
  settings: {
    musicVolume: number;  // 0–1
    sfxVolume: number;    // 0–1
    fullscreen: boolean;
  };
}

// ── Scene transition data ──────────────────────
export interface LevelLaunchData {
  levelId: number;
}

// ── Game events (Phaser EventEmitter keys) ─────
export const EVENTS = {
  ACHIEVEMENT_UNLOCKED: 'achievementUnlocked',
  LEVEL_COMPLETE: 'levelComplete',
  SAVE_REQUESTED: 'saveRequested',
} as const;
