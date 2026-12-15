// ─────────────────────────────────────────────
//  Top-level game configuration
// ─────────────────────────────────────────────

// Base resolution — 1280×720 (16:9), scales to fit any browser window.
export const GAME_WIDTH  = 1280;
export const GAME_HEIGHT = 720;

export const SAVE_KEY = 'angry_seals_save_v1';

// Scene keys — single source of truth so typos are caught at compile time
export const SCENES = {
  BOOT:              'BootScene',
  MAIN_MENU:         'MainMenuScene',
  SEAL_LAB:          'SealLabScene',
  MISSION_CONTROL:   'MissionControlScene',
  LEVEL_SELECT:      'LevelSelectScene',
  GAME:              'GameScene',
  SEAL_SALON:        'SealSalonScene',
  SEALS_OF_APPROVAL: 'SealsOfApprovalScene',
  SCIENCE:           'ScienceScene',
  HOW_TO_PLAY:       'HowToPlayScene',
  SETTINGS:          'SettingsScene',
  PHYSICS_TEST:      'PhysicsTestScene',
} as const;

export type SceneKey = typeof SCENES[keyof typeof SCENES];
