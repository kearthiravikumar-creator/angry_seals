// ─────────────────────────────────────────────
//  MainMenuScene
//  Retro arcade main menu with animated title,
//  six navigation buttons, and a pixel-art
//  placeholder background.
// ─────────────────────────────────────────────

import Phaser from 'phaser';
import { SCENES, GAME_WIDTH, GAME_HEIGHT } from '../config/GameConfig';

// Menu button definition
interface MenuButton {
  label: string;
  scene: string;
  color: number;
}

const MENU_BUTTONS: MenuButton[] = [
  { label: '▶  PLAY',                       scene: SCENES.SEAL_LAB,          color: 0x5bc8f5 },
  { label: '⭐  SEALS OF APPROVAL',          scene: SCENES.SEALS_OF_APPROVAL,  color: 0xf5e05b },
  { label: '🔬  THE SCIENCE OF ANGRY SEALS', scene: SCENES.SCIENCE,            color: 0xa0f55b },
  { label: '❓  HOW TO PLAY',                scene: SCENES.HOW_TO_PLAY,        color: 0xc85bf5 },
  { label: '⚙  SETTINGS',                  scene: SCENES.SETTINGS,           color: 0x888888 },
];

export class MainMenuScene extends Phaser.Scene {
  private titleText!: Phaser.GameObjects.Text;
  private subtitleText!: Phaser.GameObjects.Text;
  private stars: Phaser.GameObjects.Arc[] = [];

  constructor() {
    super({ key: SCENES.MAIN_MENU });
  }

  create(): void {
    this.createBackground();
    this.createStars();
    this.createTitle();
    this.createButtons();
    this.createVersionTag();
  }

  // ── Background ───────────────────────────────
  private createBackground(): void {
    if (this.textures.exists('bg_home')) {
      // Real background — scale to fit 1280×720
      const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_home').setDepth(0);
      bg.setDisplaySize(GAME_WIDTH, GAME_HEIGHT);
    } else {
      // Fallback
      this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x05051a);
    }
  }

  // ── Animated star field ──────────────────────
  private createStars(): void {
    for (let i = 0; i < 60; i++) {
      const x = Phaser.Math.Between(0, GAME_WIDTH);
      const y = Phaser.Math.Between(0, GAME_HEIGHT * 0.75);
      const r = Phaser.Math.FloatBetween(0.5, 2);
      const star = this.add.circle(x, y, r, 0xffffff, Phaser.Math.FloatBetween(0.3, 1));
      this.stars.push(star);
    }
  }

  // ── Title ────────────────────────────────────
  private createTitle(): void {
    if (this.textures.exists('logo')) {
      // Use logo image — scale to fit nicely at top of screen
      this.titleText = this.add.text(0, 0, '').setVisible(false); // keep ref valid
      this.subtitleText = this.add.text(0, 0, '').setVisible(false);
      const logo = this.add.image(GAME_WIDTH / 2, 130, 'logo').setDepth(2);
      // Scale logo to 600px wide
      logo.setDisplaySize(600, 600 * (1728 / 3000));
      this.tweens.add({
        targets: logo, y: 126, duration: 1800,
        yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
      });
    } else {
      // Fallback text title
      this.add.text(GAME_WIDTH / 2 + 4, 94, 'ANGRY SEALS', {
        fontFamily: 'monospace', fontSize: '72px', color: '#001133',
      }).setOrigin(0.5);
      this.titleText = this.add.text(GAME_WIDTH / 2, 90, 'ANGRY SEALS', {
        fontFamily: 'monospace', fontSize: '72px', color: '#ffffff',
        stroke: '#003366', strokeThickness: 8,
      }).setOrigin(0.5);
      this.subtitleText = this.add.text(GAME_WIDTH / 2, 150, 'A Whole Lot of Angry Seals', {
        fontFamily: 'monospace', fontSize: '20px', color: '#5bc8f5',
        stroke: '#001122', strokeThickness: 3,
      }).setOrigin(0.5);
      this.tweens.add({ targets: [this.titleText], y: 86, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: [this.subtitleText], y: 154, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }
  // ── Navigation buttons ───────────────────────
  private createButtons(): void {
    const startY    = 300;
    const buttonH   = 52;
    const gap       = 10;
    const buttonW   = 500;
    const centerX   = GAME_WIDTH / 2;

    MENU_BUTTONS.forEach((btn, i) => {
      const y = startY + i * (buttonH + gap);

      // Button background
      const bg = this.add.rectangle(centerX, y, buttonW, buttonH, 0x0a0a2a)
        .setStrokeStyle(2, btn.color)
        .setInteractive({ useHandCursor: true });

      // Coloured left accent bar
      this.add.rectangle(centerX - buttonW / 2 + 4, y, 6, buttonH - 8, btn.color).setOrigin(0, 0.5).setX(centerX - buttonW / 2 + 3);

      // Label
      const text = this.add.text(centerX, y, btn.label, {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#ffffff',
      }).setOrigin(0.5);

      // Hover effect
      bg.on('pointerover', () => {
        bg.setFillStyle(btn.color, 0.25);
        text.setColor('#' + btn.color.toString(16).padStart(6, '0'));
        this.tweens.add({ targets: text, x: centerX + 4, duration: 80, ease: 'Power1' });
      });

      bg.on('pointerout', () => {
        bg.setFillStyle(0x0a0a2a);
        text.setColor('#ffffff');
        this.tweens.add({ targets: text, x: centerX, duration: 80, ease: 'Power1' });
      });

      bg.on('pointerdown', () => {
        this.cameras.main.flash(150, 255, 255, 255, false);
        this.time.delayedCall(120, () => {
          this.scene.start(btn.scene);
        });
      });

      // Entrance animation — slide in from left with stagger
      bg.setX(-400);
      text.setX(-400);
      this.tweens.add({
        targets: [bg, text],
        x: centerX,
        duration: 400,
        delay: i * 60,
        ease: 'Back.easeOut',
      });
    });
  }

  // ── Version tag ──────────────────────────────
  private createVersionTag(): void {
    this.add.text(GAME_WIDTH - 10, GAME_HEIGHT - 10, 'v0.2 — Phase 2', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#334455',
    }).setOrigin(1, 1);
  }

  // ── Update — twinkle stars ───────────────────
  update(time: number): void {
    this.stars.forEach((star, i) => {
      star.setAlpha(0.3 + 0.7 * Math.abs(Math.sin(time * 0.001 + i * 0.4)));
    });
  }
}
