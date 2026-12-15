// ─────────────────────────────────────────────
//  BootScene — preloads all assets, then
//  transitions to the main menu.
//  In Phase 2 there are no real assets yet,
//  so this just shows a loading bar and moves on.
// ─────────────────────────────────────────────

import Phaser from 'phaser';
import { SCENES, GAME_WIDTH, GAME_HEIGHT } from '../config/GameConfig';
import { getSaveSystem } from '../systems/SaveSystem';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENES.BOOT });
  }

  preload(): void {
    // ── Loading bar ───────────────────────────
    const barBg = this.add.rectangle(
      GAME_WIDTH / 2, GAME_HEIGHT / 2,
      600, 24,
      0x333355
    );
    barBg; // suppress unused warning

    const bar = this.add.rectangle(
      GAME_WIDTH / 2 - 298, GAME_HEIGHT / 2,
      4, 20,
      0x5bc8f5
    ).setOrigin(0, 0.5);

    const label = this.add.text(
      GAME_WIDTH / 2, GAME_HEIGHT / 2 + 30,
      'LOADING...',
      { fontFamily: 'monospace', fontSize: '14px', color: '#5bc8f5' }
    ).setOrigin(0.5);
    label;

    this.load.on('progress', (value: number) => {
      bar.width = 596 * value;
    });

    // ── Title text while loading ──────────────
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 60, 'ANGRY SEALS', {
      fontFamily: 'monospace',
      fontSize: '48px',
      color: '#ffffff',
      stroke: '#000033',
      strokeThickness: 6,
    }).setOrigin(0.5);

    // Phase 2: no real assets to load yet.
    // Future phases will add:
    //   this.load.image(...)
    //   this.load.spritesheet(...)
    //   this.load.audio(...)
  }

  create(): void {
    // Initialise save system (creates default save if none exists)
    getSaveSystem();

    // Store save system in Phaser registry so all scenes can reach it
    this.registry.set('saveSystem', getSaveSystem());

    this.time.delayedCall(300, () => {
      this.scene.start(SCENES.MAIN_MENU);
    });
  }
}
