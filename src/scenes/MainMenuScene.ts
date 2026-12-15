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
  { label: '🦭  SEAL CUSTOMIZATION',         scene: SCENES.SEAL_SALON,         color: 0xf5a05b },
  { label: '⭐  SEALS OF APPROVAL',          scene: SCENES.SEALS_OF_APPROVAL,  color: 0xf5e05b },
  { label: '🔬  THE SCIENCE OF ANGRY SEALS', scene: SCENES.SCIENCE,            color: 0xa0f55b },
  { label: '❓  HOW TO PLAY',                scene: SCENES.HOW_TO_PLAY,        color: 0xc85bf5 },
  { label: '⚙  SETTINGS',                  scene: SCENES.SETTINGS,           color: 0x888888 },
  { label: '🧪  PHYSICS TEST  [Phase 3]',   scene: SCENES.PHYSICS_TEST,       color: 0xff8844 },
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
    // Deep space gradient via layered rectangles (placeholder)
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x05051a);

    // Horizon glow
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT - 60, GAME_WIDTH, 120, 0x0a1a3a).setAlpha(0.8);

    // Ground strip
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT - 10, GAME_WIDTH, 20, 0x1a3a1a);

    // Decorative pixel-art "iceberg" shapes (placeholder blocks)
    const icebergData = [
      { x: 100,  y: 630, w: 120, h: 60,  c: 0x9fd4f0 },
      { x: 1180, y: 640, w: 100, h: 50,  c: 0x9fd4f0 },
      { x: 640,  y: 660, w: 160, h: 40,  c: 0x7ec4e0 },
    ];
    for (const d of icebergData) {
      this.add.rectangle(d.x, d.y, d.w, d.h, d.c).setAlpha(0.6);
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
    // Shadow
    this.add.text(GAME_WIDTH / 2 + 4, 94, 'ANGRY SEALS', {
      fontFamily: 'monospace',
      fontSize: '72px',
      color: '#001133',
    }).setOrigin(0.5);

    // Main title
    this.titleText = this.add.text(GAME_WIDTH / 2, 90, 'ANGRY SEALS', {
      fontFamily: 'monospace',
      fontSize: '72px',
      color: '#ffffff',
      stroke: '#003366',
      strokeThickness: 8,
    }).setOrigin(0.5);

    // Subtitle
    this.subtitleText = this.add.text(GAME_WIDTH / 2, 150, 'A Whole Lot of Angry Seals', {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#5bc8f5',
      stroke: '#001122',
      strokeThickness: 3,
    }).setOrigin(0.5);

    // Animate the title with a gentle bob
    this.tweens.add({
      targets: [this.titleText],
      y: 86,
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Animate subtitle with a slight offset
    this.tweens.add({
      targets: [this.subtitleText],
      y: 154,
      duration: 2200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // ── Navigation buttons ───────────────────────
  private createButtons(): void {
    const startY    = 220;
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
