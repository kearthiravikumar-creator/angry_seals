// ═══════════════════════════════════════════════════════════════
//  SealsOfApprovalScene.ts  —  SEALS OF APPROVAL
//  Achievements screen showing all unlocked and locked
//  achievements, plus overall campaign progress stats.
// ═══════════════════════════════════════════════════════════════

import Phaser from 'phaser';
import { SCENES, GAME_WIDTH, GAME_HEIGHT } from '../config/GameConfig';
import { ACHIEVEMENTS } from '../systems/AchievementSystem';
import { getSaveSystem } from '../systems/SaveSystem';

const HEADER_H  = 60;
const COLS      = 3;
const TILE_W    = Math.floor((GAME_WIDTH - 40) / COLS);
const TILE_H    = 90;
const TILE_PAD  = 8;

export class SealsOfApprovalScene extends Phaser.Scene {

  constructor() { super({ key: SCENES.SEALS_OF_APPROVAL }); }

  create(): void {
    const save      = getSaveSystem();
    const unlocked  = save.getAchievements().unlocked;
    const campaign  = save.getCampaign();

    this.buildBackground();
    this.buildHeader(unlocked.length);
    this.buildProgressBar(campaign.totalStars);
    this.buildStats(campaign, unlocked.length);
    this.buildGrid(unlocked);
    this.buildBackButton();
  }

  // ════════════════════════════════════════════
  //  BACKGROUND
  // ════════════════════════════════════════════
  private buildBackground(): void {
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x08050e);

    // Subtle star field
    for (let i = 0; i < 80; i++) {
      this.add.rectangle(
        Phaser.Math.Between(0, GAME_WIDTH),
        Phaser.Math.Between(0, GAME_HEIGHT),
        2, 2, 0xffffff, Phaser.Math.FloatBetween(0.1, 0.5),
      );
    }
  }

  // ════════════════════════════════════════════
  //  HEADER
  // ════════════════════════════════════════════
  private buildHeader(unlockedCount: number): void {
    this.add.rectangle(GAME_WIDTH / 2, HEADER_H / 2, GAME_WIDTH, HEADER_H, 0x1a0a2a)
      .setStrokeStyle(2, 0xf5e05b);

    this.add.text(GAME_WIDTH / 2, HEADER_H / 2 - 6, '⭐  SEALS OF APPROVAL  ⭐', {
      fontFamily:'monospace', fontSize:'22px', color:'#f5e05b',
    }).setOrigin(0.5);

    this.add.text(GAME_WIDTH / 2, HEADER_H / 2 + 14,
      `${unlockedCount} / ${ACHIEVEMENTS.length} achievements unlocked`, {
      fontFamily:'monospace', fontSize:'12px', color:'#aaaacc',
    }).setOrigin(0.5);
  }

  // ════════════════════════════════════════════
  //  OVERALL PROGRESS BAR
  // ════════════════════════════════════════════
  private buildProgressBar(totalStars: number): void {
    const barW = GAME_WIDTH - 40;
    const y    = HEADER_H + 22;
    const pct  = Math.min(totalStars / 54, 1);

    // Labels
    this.add.text(20, y - 10, 'CAMPAIGN STARS', {
      fontFamily:'monospace', fontSize:'10px', color:'#664488',
    });
    this.add.text(GAME_WIDTH - 20, y - 10, `${totalStars} / 54`, {
      fontFamily:'monospace', fontSize:'10px', color:'#f5e05b',
    }).setOrigin(1, 0);

    // Track
    this.add.rectangle(GAME_WIDTH / 2, y + 6, barW, 12, 0x1a0a2a)
      .setStrokeStyle(1, 0x332244);

    // Fill
    if (pct > 0) {
      this.add.rectangle(20 + (barW * pct) / 2, y + 6, barW * pct, 10, 0xf5e05b);
    }

    // Milestone ticks at 18, 36, 54
    [18, 36].forEach(n => {
      const tx = 20 + (n / 54) * barW;
      this.add.rectangle(tx, y + 6, 2, 16, 0xffffff, 0.4);
      this.add.text(tx, y + 16, `${n}`, {
        fontFamily:'monospace', fontSize:'9px', color:'#445566',
      }).setOrigin(0.5, 0);
    });
  }

  // ════════════════════════════════════════════
  //  STATS ROW
  // ════════════════════════════════════════════
  private buildStats(
    campaign: ReturnType<ReturnType<typeof getSaveSystem>['getCampaign']>,
    unlockedCount: number,
  ): void {
    const y = HEADER_H + 60;

    const completedLevels = Object.values(campaign.levelsCompleted)
      .filter(l => l.completed).length;

    const earthDone   = [1,2,3,4,5,6]  .filter(id => campaign.levelsCompleted[id]?.completed).length;
    const moonDone    = [7,8,9,10,11,12].filter(id => campaign.levelsCompleted[id]?.completed).length;
    const jupiterDone = [13,14,15,16,17,18].filter(id => campaign.levelsCompleted[id]?.completed).length;

    const stats = [
      { label:'Levels Done',    value:`${completedLevels}/18`,  color:0x5bc8f5 },
      { label:'Total Stars',    value:`${campaign.totalStars}/54`, color:0xf5e05b },
      { label:'Achievements',   value:`${unlockedCount}/${ACHIEVEMENTS.length}`, color:0xf5a05b },
      { label:'🌍 Earth',       value:`${earthDone}/6`,         color:0x4a7c3f },
      { label:'🌕 Moon',        value:`${moonDone}/6`,          color:0x8c8c8c },
      { label:'🪐 Jupiter',     value:`${jupiterDone}/6`,       color:0xcd853f },
    ];

    const statW = GAME_WIDTH / stats.length;
    stats.forEach((s, i) => {
      const sx = i * statW + statW / 2;
      this.add.rectangle(sx, y, statW - 8, 46, 0x0f0a1a)
        .setStrokeStyle(1, s.color);
      this.add.text(sx, y - 10, s.label, {
        fontFamily:'monospace', fontSize:'10px', color:'#664488',
      }).setOrigin(0.5);
      this.add.text(sx, y + 6, s.value, {
        fontFamily:'monospace', fontSize:'16px',
        color:'#'+s.color.toString(16).padStart(6,'0'),
      }).setOrigin(0.5);
    });
  }

  // ════════════════════════════════════════════
  //  ACHIEVEMENT GRID
  // ════════════════════════════════════════════
  private buildGrid(unlockedIds: string[]): void {
    const unlockedSet = new Set(unlockedIds);
    const startY      = HEADER_H + 108;

    ACHIEVEMENTS.forEach((ach, idx) => {
      const col   = idx % COLS;
      const row   = Math.floor(idx / COLS);
      const tx    = 20 + col * (TILE_W + TILE_PAD) + TILE_W / 2;
      const ty    = startY + row * (TILE_H + TILE_PAD) + TILE_H / 2;

      const isUnlocked = unlockedSet.has(ach.id);
      const isSecret   = ach.secret && !isUnlocked;

      // Tile background
      const tile = this.add.rectangle(tx, ty, TILE_W - 4, TILE_H - 4,
        isUnlocked ? 0x1a0a2a : 0x0a0514)
        .setStrokeStyle(2, isUnlocked ? 0xf5e05b : 0x1a1a2e);

      // Emoji
      this.add.text(tx - TILE_W / 2 + 32, ty,
        isUnlocked ? ach.emoji : (isSecret ? '❓' : '🔒'),
        { fontSize:'28px' }
      ).setOrigin(0.5);

      // Name
      this.add.text(tx - TILE_W / 2 + 64, ty - 14,
        isSecret ? '???' : ach.name,
        { fontFamily:'monospace', fontSize:'13px',
          color: isUnlocked ? '#ffffff' : '#334455' }
      ).setOrigin(0, 0.5);

      // Description
      this.add.text(tx - TILE_W / 2 + 64, ty + 6,
        isSecret ? 'Keep playing to discover this...' : ach.description,
        { fontFamily:'monospace', fontSize:'10px',
          color: isUnlocked ? '#aaaacc' : '#223344',
          wordWrap: { width: TILE_W - 72 } }
      ).setOrigin(0, 0.5);

      // Unlocked badge
      if (isUnlocked) {
        this.add.text(tx + TILE_W / 2 - 8, ty - TILE_H / 2 + 8, '✓',
          { fontFamily:'monospace', fontSize:'14px', color:'#44ff88' }
        ).setOrigin(1, 0);
      }

      // Entrance animation
      tile.setAlpha(0);
      this.tweens.add({
        targets: tile, alpha: 1, duration: 250,
        delay: idx * 30, ease: 'Power1',
      });
    });
  }

  // ════════════════════════════════════════════
  //  BACK BUTTON
  // ════════════════════════════════════════════
  private buildBackButton(): void {
    const btn = this.add.text(16, HEADER_H / 2, '◀ BACK', {
      fontFamily:'monospace', fontSize:'14px', color:'#5bc8f5',
    }).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
    btn.on('pointerover', () => btn.setColor('#ffffff'));
    btn.on('pointerout',  () => btn.setColor('#5bc8f5'));
    btn.on('pointerdown', () => this.scene.start(SCENES.MAIN_MENU));
  }
}
