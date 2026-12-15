// ─────────────────────────────────────────────
//  BaseScene — shared utilities for all
//  non-menu scenes (back button, panel, etc.)
// ─────────────────────────────────────────────

import Phaser from 'phaser';
import { SCENES, GAME_WIDTH, GAME_HEIGHT } from '../config/GameConfig';
import { getSaveSystem } from '../systems/SaveSystem';
import type { SaveSystem } from '../systems/SaveSystem';

export class BaseScene extends Phaser.Scene {
  protected save!: SaveSystem;

  create(): void {
    this.save = getSaveSystem();
  }

  // ── Standard header bar ──────────────────────
  protected addHeader(title: string, accentColor = 0x5bc8f5): void {
    // Dark bar
    this.add.rectangle(GAME_WIDTH / 2, 36, GAME_WIDTH, 72, 0x0a0a1a);
    // Accent underline
    this.add.rectangle(GAME_WIDTH / 2, 72, GAME_WIDTH, 3, accentColor);

    // Title
    this.add.text(GAME_WIDTH / 2, 36, title, {
      fontFamily: 'monospace',
      fontSize: '28px',
      color: '#ffffff',
      stroke: '#000033',
      strokeThickness: 4,
    }).setOrigin(0.5);
  }

  // ── Back button (top-left) ───────────────────
  protected addBackButton(targetScene: string = SCENES.MAIN_MENU): void {
    const btn = this.add.text(20, 36, '◀ BACK', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#5bc8f5',
      stroke: '#000033',
      strokeThickness: 3,
    }).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });

    btn.on('pointerover', () => btn.setColor('#ffffff'));
    btn.on('pointerout',  () => btn.setColor('#5bc8f5'));
    btn.on('pointerdown', () => {
      this.cameras.main.flash(100, 0, 0, 0, false);
      this.time.delayedCall(80, () => this.scene.start(targetScene));
    });
  }

  // ── Solid background ─────────────────────────
  protected addBackground(color = 0x0d0d2a): void {
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, color);
  }

  // ── Centered "coming soon" placeholder ───────
  protected addComingSoon(featureName: string, accentColor = 0x5bc8f5): void {
    const panelY = GAME_HEIGHT / 2 + 30;
    // Panel
    this.add.rectangle(GAME_WIDTH / 2, panelY, 700, 300, 0x111130)
      .setStrokeStyle(2, accentColor);

    this.add.text(GAME_WIDTH / 2, panelY - 60, '🚧', {
      fontSize: '48px',
    }).setOrigin(0.5);

    this.add.text(GAME_WIDTH / 2, panelY + 10, `${featureName}\ncoming in a future phase!`, {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#aaaacc',
      align: 'center',
    }).setOrigin(0.5);
  }
}
