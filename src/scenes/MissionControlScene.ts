// ─────────────────────────────────────────────
//  MissionControlScene — destination selector
//  Phase 2: navigation stub.
//  Full campaign built in Phase 5.
// ─────────────────────────────────────────────

import Phaser from 'phaser';
import { SCENES, GAME_WIDTH, GAME_HEIGHT } from '../config/GameConfig';
import { BaseScene } from './BaseScene';

interface DestCard {
  id: string;
  name: string;
  gravity: number;
  levelRange: [number, number];
  color: number;
  bgColor: number;
  emoji: string;
}

const DEST_CARDS: DestCard[] = [
  { id: 'earth',   name: 'EARTH',    gravity: 9.81,  levelRange: [1, 6],   color: 0x4a7c3f, bgColor: 0x1a3a1a, emoji: '🌍' },
  { id: 'moon',    name: 'THE MOON', gravity: 1.62,  levelRange: [7, 12],  color: 0x8c8c8c, bgColor: 0x1a1a2e, emoji: '🌕' },
  { id: 'jupiter', name: 'JUPITER',  gravity: 24.79, levelRange: [13, 18], color: 0xcd853f, bgColor: 0x2a1a0a, emoji: '🪐' },
];

export class MissionControlScene extends BaseScene {
  constructor() {
    super({ key: SCENES.MISSION_CONTROL });
  }

  create(): void {
    super.create();
    this.addBackground(0x05051a);
    this.addHeader('🚀  MISSION CONTROL', 0xf5a05b);
    this.addBackButton(SCENES.SEAL_LAB);

    this.add.text(GAME_WIDTH / 2, 110, 'Select your destination', {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#aaaacc',
    }).setOrigin(0.5);

    this.createDestinationCards();
    this.createStarField();
  }

  private createStarField(): void {
    for (let i = 0; i < 80; i++) {
      const x = Phaser.Math.Between(0, GAME_WIDTH);
      const y = Phaser.Math.Between(80, GAME_HEIGHT);
      const r = Phaser.Math.FloatBetween(0.5, 1.5);
      this.add.circle(x, y, r, 0xffffff, Phaser.Math.FloatBetween(0.2, 0.9));
    }
  }

  private createDestinationCards(): void {
    const cardW = 320;
    const cardH = 420;
    const startX = GAME_WIDTH / 2 - (DEST_CARDS.length - 1) * (cardW + 30) / 2;
    const cardY   = GAME_HEIGHT / 2 + 50;

    DEST_CARDS.forEach((dest, i) => {
      const x = startX + i * (cardW + 30);

      // Card background
      const card = this.add.rectangle(x, cardY, cardW, cardH, dest.bgColor)
        .setStrokeStyle(3, dest.color)
        .setInteractive({ useHandCursor: true });

      // Planet emoji placeholder
      this.add.text(x, cardY - 130, dest.emoji, { fontSize: '64px' }).setOrigin(0.5);

      // Destination name
      this.add.text(x, cardY - 50, dest.name, {
        fontFamily: 'monospace',
        fontSize: '22px',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 3,
      }).setOrigin(0.5);

      // Gravity label
      this.add.text(x, cardY + 10, `Gravity: ${dest.gravity} m/s\u00B2`, {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#' + dest.color.toString(16).padStart(6, '0'),
      }).setOrigin(0.5);

      // Level range
      this.add.text(x, cardY + 50, `Levels ${dest.levelRange[0]}\u2013${dest.levelRange[1]}`, {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#aaaacc',
      }).setOrigin(0.5);

      // Stars earned (from save)
      const totalStars = this.getDestinationStars(dest.levelRange);
      const maxStars   = 18; // 6 levels x 3
      this.add.text(x, cardY + 90, `\u2B50 ${totalStars} / ${maxStars}`, {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#f5e05b',
      }).setOrigin(0.5);

      // Lock state: Moon needs level 6 done, Jupiter needs level 12
      const locked = this.isDestinationLocked(dest.id);

      if (locked) {
        // Overlay
        this.add.rectangle(x, cardY, cardW, cardH, 0x000000, 0.6);
        this.add.text(x, cardY + 140, '\uD83D\uDD12 LOCKED', {
          fontFamily: 'monospace',
          fontSize: '18px',
          color: '#888888',
        }).setOrigin(0.5);
      } else {
        // SELECT button
        const selBtn = this.add.rectangle(x, cardY + 155, 220, 44, 0x0a0a1a)
          .setStrokeStyle(2, dest.color)
          .setInteractive({ useHandCursor: true });

        const selTxt = this.add.text(x, cardY + 155, 'SELECT', {
          fontFamily: 'monospace',
          fontSize: '16px',
          color: '#ffffff',
        }).setOrigin(0.5);

        const goTo = () => {
          this.scene.start(SCENES.LEVEL_SELECT, { destination: dest.id });
        };

        selBtn.on('pointerover', () => { selBtn.setFillStyle(dest.color, 0.3); selTxt.setColor('#' + dest.color.toString(16).padStart(6, '0')); });
        selBtn.on('pointerout',  () => { selBtn.setFillStyle(0x0a0a1a);        selTxt.setColor('#ffffff'); });
        selBtn.on('pointerdown', goTo);
        card.on('pointerdown',   goTo);
      }

      // Card hover glow
      card.on('pointerover', () => { if (!locked) card.setStrokeStyle(4, 0xffffff); });
      card.on('pointerout',  () => card.setStrokeStyle(3, dest.color));

      // Entrance animation
      card.setY(GAME_HEIGHT + 300);
      this.tweens.add({ targets: card, y: cardY, duration: 500, delay: i * 100, ease: 'Back.easeOut' });
    });
  }

  private isDestinationLocked(id: string): boolean {
    const campaign = this.save.getCampaign();
    if (id === 'earth')   return false;
    if (id === 'moon')    return !campaign.levelsCompleted[6]?.completed;
    if (id === 'jupiter') return !campaign.levelsCompleted[12]?.completed;
    return true;
  }

  private getDestinationStars(range: [number, number]): number {
    let total = 0;
    for (let id = range[0]; id <= range[1]; id++) {
      total += this.save.getLevelStars(id);
    }
    return total;
  }
}
