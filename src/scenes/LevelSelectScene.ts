// ─────────────────────────────────────────────
//  LevelSelectScene — level grid per destination
//  Phase 2: navigation stub with level grid.
//  Actual levels built in Phase 5.
// ─────────────────────────────────────────────

import { SCENES, GAME_WIDTH, GAME_HEIGHT } from '../config/GameConfig';
import { DESTINATIONS } from '../config/PhysicsConstants';
import { BaseScene } from './BaseScene';
import type { Destination } from '../types/GameTypes';

const LEVEL_NAMES: Record<number, string> = {
  1:  'Seal School',       2:  'Higher Ground',     3:  'Pullback Panic',
  4:  'Heavy Hitters',     5:  'Wind Trouble',       6:  'Elastic Showdown',
  7:  'Lunar Launch',      8:  'Moonshot',           9:  'Floating Fatties',
  10: 'Elastic Overload',  11: 'Lunar Winds',        12: 'Moon Mayhem',
  13: 'Gravity Gets Serious', 14: 'Falling Fast',   15: 'Mass Destruction',
  16: 'Elastic Extremes',  17: 'Against the Wind',  18: 'Sealpocalypse',
};

export class LevelSelectScene extends BaseScene {
  private destination!: Destination;

  constructor() {
    super({ key: SCENES.LEVEL_SELECT });
  }

  init(data: { destination: Destination }): void {
    this.destination = data.destination ?? 'earth';
  }

  create(): void {
    super.create();

    const dest = DESTINATIONS[this.destination];
    this.addBackground(dest.bgColor);
    this.addHeader(`📋  ${dest.name.toUpperCase()} — LEVEL SELECT`, dest.groundColor);
    this.addBackButton(SCENES.MISSION_CONTROL);

    this.createLevelGrid(dest.levelRange[0], dest.levelRange[1], dest.groundColor);
  }

  private createLevelGrid(firstLevel: number, lastLevel: number, accentColor: number): void {
    const cols   = 3;
    const tileW  = 340;
    const tileH  = 110;
    const padX   = 40;
    const startY = 120;

    for (let i = 0; i < 6; i++) {
      const levelId = firstLevel + i;
      const col = i % cols;
      const row = Math.floor(i / cols);

      const x = padX + tileW / 2 + col * (tileW + 20);
      const y = startY + tileH / 2 + row * (tileH + 20);

      const unlocked = this.save.isLevelUnlocked(levelId);
      const stars    = this.save.getLevelStars(levelId);

      // Tile background
      const tile = this.add.rectangle(x, y, tileW, tileH, unlocked ? 0x0a1a0a : 0x0a0a0a)
        .setStrokeStyle(2, unlocked ? accentColor : 0x333333);

      if (unlocked) tile.setInteractive({ useHandCursor: true });

      // Level number
      this.add.text(x - tileW / 2 + 16, y - 30, `#${levelId}`, {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: unlocked ? '#' + accentColor.toString(16).padStart(6, '0') : '#444444',
      });

      // Level name
      this.add.text(x, y - 10, LEVEL_NAMES[levelId] ?? `Level ${levelId}`, {
        fontFamily: 'monospace',
        fontSize: '17px',
        color: unlocked ? '#ffffff' : '#555555',
      }).setOrigin(0.5);

      // Stars
      const starStr = unlocked
        ? (stars > 0 ? '⭐'.repeat(stars) + '☆'.repeat(3 - stars) : '☆☆☆')
        : '🔒';
      this.add.text(x, y + 28, starStr, {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: stars > 0 ? '#f5e05b' : '#555555',
      }).setOrigin(0.5);

      if (unlocked) {
        tile.on('pointerover', () => tile.setFillStyle(accentColor, 0.2));
        tile.on('pointerout',  () => tile.setFillStyle(0x0a1a0a));
        tile.on('pointerdown', () => {
          this.scene.start(SCENES.GAME, { levelId, destination: this.destination });
        });
      }

      // Entrance animation
      tile.setAlpha(0);
      this.tweens.add({ targets: tile, alpha: 1, duration: 300, delay: i * 60 });
    }

    // Total stars for this destination
    let total = 0;
    for (let id = firstLevel; id <= lastLevel; id++) total += this.save.getLevelStars(id);
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT - 30, `Destination total: ⭐ ${total} / 18`, {
      fontFamily: 'monospace',
      fontSize: '15px',
      color: '#f5e05b',
    }).setOrigin(0.5);
  }
}


