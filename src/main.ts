// ─────────────────────────────────────────────
//  main.ts — Phaser game initialisation
//  This file sets up the Phaser 3 game instance
//  and registers every scene.
// ─────────────────────────────────────────────

import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './config/GameConfig';

// Scenes
import { BootScene }              from './scenes/BootScene';
import { MainMenuScene }          from './scenes/MainMenuScene';
import { SealLabScene }           from './scenes/SealLabScene';
import { MissionControlScene }    from './scenes/MissionControlScene';
import { LevelSelectScene }       from './scenes/LevelSelectScene';
import { GameScene }              from './scenes/GameScene';
import { SealSalonScene }         from './scenes/SealSalonScene';
import { SealsOfApprovalScene }   from './scenes/SealsOfApprovalScene';
import { ScienceScene }           from './scenes/ScienceScene';
import { HowToPlayScene }         from './scenes/HowToPlayScene';
import { SettingsScene }          from './scenes/SettingsScene';
import { PhysicsTestScene }       from './scenes/PhysicsTestScene';

// ── Game configuration ───────────────────────
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,         // WebGL if available, Canvas fallback
  width:  GAME_WIDTH,
  height: GAME_HEIGHT,
  parent: 'game-container',
  backgroundColor: '#05051a',
  scale: {
    mode:         Phaser.Scale.FIT,         // Scale to fit the browser window
    autoCenter:   Phaser.Scale.CENTER_BOTH, // Always centered
    width:        GAME_WIDTH,
    height:       GAME_HEIGHT,
  },
  scene: [
    BootScene,
    MainMenuScene,
    SealLabScene,
    MissionControlScene,
    LevelSelectScene,
    GameScene,
    SealSalonScene,
    SealsOfApprovalScene,
    ScienceScene,
    HowToPlayScene,
    SettingsScene,
    PhysicsTestScene,
  ],
};

// ── Launch ───────────────────────────────────
new Phaser.Game(config);
