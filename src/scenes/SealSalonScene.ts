// ═══════════════════════════════════════════════════════════════
//  SealSalonScene.ts  —  THE SEAL SALON
//
//  Customize Speedy, Standard, and Chunky independently.
//  Accessories are purely cosmetic — no physics effect.
//
//  Layout (1280 × 720):
//  ┌──────────────────┬─────────────────────────────────────┐
//  │  SEAL PREVIEW    │  ACCESSORY PICKER                   │
//  │  (left 340px)    │  category tabs + item grid          │
//  │                  │  (right 940px)                      │
//  └──────────────────┴─────────────────────────────────────┘
// ═══════════════════════════════════════════════════════════════

import Phaser from 'phaser';
import { SCENES, GAME_WIDTH, GAME_HEIGHT } from '../config/GameConfig';
import { SEALS } from '../config/SealConfig';
import {
  ACCESSORIES, ACCESSORY_CATEGORIES,
  getAccessoriesByCategory, isAccessoryUnlocked,
} from '../config/AccessoryConfig';
import type { AccessoryCategory, AccessoryDef } from '../config/AccessoryConfig';
import { getSaveSystem } from '../systems/SaveSystem';
import { AchievementNotification } from '../ui/AchievementNotification';
import { checkAchievements } from '../systems/AchievementSystem';
import type { AppearanceConfig } from '../types/GameTypes';

type SealKey = 'speedy' | 'standard' | 'chunky';
const SEAL_KEYS: SealKey[] = ['speedy', 'standard', 'chunky'];

// ── Layout ──────────────────────────────────────────────────────
const PREVIEW_W  = 340;
const PICKER_X   = PREVIEW_W;
const HEADER_H   = 56;
const BODY_H     = GAME_HEIGHT - HEADER_H;
const TILE_W     = 100;
const TILE_H     = 90;
const TILE_COLS  = Math.floor((GAME_WIDTH - PREVIEW_W - 20) / (TILE_W + 8));

export class SealSalonScene extends Phaser.Scene {

  // ── State ──────────────────────────────────
  private selectedSeal:     SealKey           = 'standard';
  private selectedCategory: AccessoryCategory = 'headwear';

  // Per-seal working copies (not saved until Save is clicked)
  private working: Record<SealKey, AppearanceConfig> = {
    speedy:   { baseColor: 0x888888, accessories: [] },
    standard: { baseColor: 0x888888, accessories: [] },
    chunky:   { baseColor: 0x888888, accessories: [] },
  };

  // Unlock state (computed once on create)
  private totalStars:      number      = 0;
  private completedLevels: Set<number> = new Set();
  private moonUnlocked:    boolean     = false;
  private jupiterUnlocked: boolean     = false;
  private all18Complete:   boolean     = false;

  // ── Graphics / UI refs ─────────────────────
  private previewGfx!:     Phaser.GameObjects.Graphics;
  private previewAccObjs:  Phaser.GameObjects.Text[] = [];  // destroyed on each refresh
  private sealNameText!:   Phaser.GameObjects.Text;
  private sealMassText!:   Phaser.GameObjects.Text;
  private equippedText!:   Phaser.GameObjects.Text;
  private sealTabBtns:     Phaser.GameObjects.Rectangle[] = [];
  private catTabBtns:      Phaser.GameObjects.Rectangle[] = [];
  private catTabTexts:     Phaser.GameObjects.Text[]      = [];
  private itemTiles:       Phaser.GameObjects.Container[] = [];
  private saveBtn!:        Phaser.GameObjects.Rectangle;
  private savedLabel!:     Phaser.GameObjects.Text;
  private notifications!:  AchievementNotification;

  constructor() { super({ key: SCENES.SEAL_SALON }); }

  // ════════════════════════════════════════════
  create(): void {
    const save = getSaveSystem();

    // Load unlock state
    const campaign = save.getCampaign();
    this.totalStars = campaign.totalStars;
    Object.keys(campaign.levelsCompleted).forEach(id => {
      if (campaign.levelsCompleted[Number(id)]?.completed)
        this.completedLevels.add(Number(id));
    });
    this.moonUnlocked    = campaign.levelsCompleted[6]?.completed  ?? false;
    this.jupiterUnlocked = campaign.levelsCompleted[12]?.completed ?? false;
    this.all18Complete   = campaign.levelsCompleted[18]?.completed ?? false;

    // Load saved appearances into working copies
    const cust = save.getCustomization();
    this.working = {
      speedy:   { ...cust.speedy,   accessories: [...cust.speedy.accessories]   },
      standard: { ...cust.standard, accessories: [...cust.standard.accessories] },
      chunky:   { ...cust.chunky,   accessories: [...cust.chunky.accessories]   },
    };

    this.notifications = new AchievementNotification(this);

    this.buildBackground();
    this.buildHeader();
    this.buildPreviewPanel();
    this.buildSealTabs();
    this.buildCategoryTabs();
    this.buildItemGrid();
    this.buildActionButtons();

    this.refreshPreview();
  }

  // ════════════════════════════════════════════
  //  BACKGROUND
  // ════════════════════════════════════════════
  private buildBackground(): void {
    // Deep purple salon background
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0d0518);

    // Preview panel bg
    this.add.rectangle(PREVIEW_W / 2, HEADER_H + BODY_H / 2, PREVIEW_W, BODY_H, 0x120820)
      .setStrokeStyle(1, 0x3a1a5a);

    // Picker panel bg
    this.add.rectangle(PICKER_X + (GAME_WIDTH - PICKER_X) / 2, HEADER_H + BODY_H / 2,
      GAME_WIDTH - PICKER_X, BODY_H, 0x0a0514)
      .setStrokeStyle(1, 0x2a1a4a);
  }

  // ════════════════════════════════════════════
  //  HEADER
  // ════════════════════════════════════════════
  private buildHeader(): void {
    this.add.rectangle(GAME_WIDTH / 2, HEADER_H / 2, GAME_WIDTH, HEADER_H, 0x1a0a2a)
      .setStrokeStyle(2, 0xf5a05b);

    this.add.text(GAME_WIDTH / 2, HEADER_H / 2, '💅  THE SEAL SALON', {
      fontFamily:'monospace', fontSize:'22px', color:'#f5a05b',
    }).setOrigin(0.5);

    // Back button
    const back = this.add.text(16, HEADER_H / 2, '◀ BACK', {
      fontFamily:'monospace', fontSize:'14px', color:'#5bc8f5',
    }).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
    back.on('pointerover', () => back.setColor('#ffffff'));
    back.on('pointerout',  () => back.setColor('#5bc8f5'));
    back.on('pointerdown', () => this.scene.start(SCENES.MAIN_MENU));

    // Stars display
    this.add.text(GAME_WIDTH - 16, HEADER_H / 2,
      `⭐ ${this.totalStars} / 54 stars`, {
      fontFamily:'monospace', fontSize:'13px', color:'#f5e05b',
    }).setOrigin(1, 0.5);
  }

  // ════════════════════════════════════════════
  //  PREVIEW PANEL (left)
  // ════════════════════════════════════════════
  private buildPreviewPanel(): void {
    const cx = PREVIEW_W / 2;
    const y0 = HEADER_H;

    this.add.text(cx, y0 + 18, 'PREVIEW', {
      fontFamily:'monospace', fontSize:'12px', color:'#664488',
    }).setOrigin(0.5);

    // Seal name
    this.sealNameText = this.add.text(cx, y0 + 40, '', {
      fontFamily:'monospace', fontSize:'16px', color:'#ffffff',
    }).setOrigin(0.5);

    // Seal mass
    this.sealMassText = this.add.text(cx, y0 + 58, '', {
      fontFamily:'monospace', fontSize:'12px', color:'#aaaacc',
    }).setOrigin(0.5);

    // Preview circle area
    this.add.circle(cx, y0 + 170, 80, 0x1a0a2a)
      .setStrokeStyle(2, 0x3a1a5a);

    // The seal graphic itself
    this.previewGfx = this.add.graphics();

    // Equipped accessories list
    this.add.text(cx, y0 + 268, 'EQUIPPED', {
      fontFamily:'monospace', fontSize:'10px', color:'#664488',
    }).setOrigin(0.5);

    this.equippedText = this.add.text(cx, y0 + 290, 'None', {
      fontFamily:'monospace', fontSize:'12px', color:'#aaaacc',
      align: 'center', wordWrap: { width: PREVIEW_W - 20 },
    }).setOrigin(0.5, 0);

    // Slingshot preview at bottom of panel
    this.add.text(cx, y0 + 420, 'IN SLINGSHOT', {
      fontFamily:'monospace', fontSize:'10px', color:'#664488',
    }).setOrigin(0.5);
  }

  // ════════════════════════════════════════════
  //  SEAL SELECTOR TABS
  // ════════════════════════════════════════════
  private buildSealTabs(): void {
    const y    = HEADER_H + 8;
    const bw   = (PREVIEW_W - 16) / 3;

    SEAL_KEYS.forEach((key, i) => {
      const seal = SEALS[key];
      const bx   = 8 + i * (bw + 4) + bw / 2;
      const sel  = key === this.selectedSeal;

      const btn = this.add.rectangle(bx, y + bw * 0.3, bw, bw * 0.6, 0x0a0514)
        .setStrokeStyle(2, sel ? seal.color : 0x332244)
        .setInteractive({ useHandCursor: true });

      this.add.text(bx, y + bw * 0.3 - 8, seal.name.split(' ')[0], {
        fontFamily:'monospace', fontSize:'10px',
        color: '#' + seal.color.toString(16).padStart(6, '0'),
      }).setOrigin(0.5);

      this.add.text(bx, y + bw * 0.3 + 8, `${seal.mass}kg`, {
        fontFamily:'monospace', fontSize:'9px', color:'#667788',
      }).setOrigin(0.5);

      btn.on('pointerover', () => btn.setFillStyle(seal.color, 0.15));
      btn.on('pointerout',  () => btn.setFillStyle(0x0a0514));
      btn.on('pointerdown', () => {
        this.selectedSeal = key;
        this.sealTabBtns.forEach((b, j) =>
          b.setStrokeStyle(2, j === i ? SEALS[SEAL_KEYS[j]].color : 0x332244));
        this.refreshPreview();
        this.refreshItemGrid();
      });

      this.sealTabBtns.push(btn);
    });
  }

  // ════════════════════════════════════════════
  //  CATEGORY TABS
  // ════════════════════════════════════════════
  private buildCategoryTabs(): void {
    const tabW  = (GAME_WIDTH - PICKER_X) / ACCESSORY_CATEGORIES.length;
    const tabY  = HEADER_H + 24;

    ACCESSORY_CATEGORIES.forEach((cat, i) => {
      const tx  = PICKER_X + i * tabW + tabW / 2;
      const sel = cat.id === this.selectedCategory;

      const btn = this.add.rectangle(tx, tabY, tabW - 4, 44, sel ? 0x2a1a3a : 0x0a0514)
        .setStrokeStyle(2, sel ? 0xf5a05b : 0x332244)
        .setInteractive({ useHandCursor: true });

      const txt = this.add.text(tx, tabY, `${cat.emoji} ${cat.label}`, {
        fontFamily:'monospace', fontSize:'12px',
        color: sel ? '#f5a05b' : '#664488',
      }).setOrigin(0.5);

      btn.on('pointerover', () => { if (cat.id !== this.selectedCategory) btn.setFillStyle(0xf5a05b, 0.1); });
      btn.on('pointerout',  () => { if (cat.id !== this.selectedCategory) btn.setFillStyle(0x0a0514); });
      btn.on('pointerdown', () => {
        this.selectedCategory = cat.id;
        this.catTabBtns.forEach((b, j) => {
          const active = j === i;
          b.setFillStyle(active ? 0x2a1a3a : 0x0a0514);
          b.setStrokeStyle(2, active ? 0xf5a05b : 0x332244);
        });
        this.catTabTexts.forEach((t, j) => t.setColor(j === i ? '#f5a05b' : '#664488'));
        this.refreshItemGrid();
      });

      this.catTabBtns.push(btn);
      this.catTabTexts.push(txt);
    });
  }

  // ════════════════════════════════════════════
  //  ITEM GRID
  // ════════════════════════════════════════════
  private buildItemGrid(): void {
    this.refreshItemGrid();
  }

  private refreshItemGrid(): void {
    // Destroy old tiles
    this.itemTiles.forEach(t => t.destroy());
    this.itemTiles = [];

    const items    = getAccessoriesByCategory(this.selectedCategory);
    const startX   = PICKER_X + 12;
    const startY   = HEADER_H + 56;
    const equipped = this.working[this.selectedSeal].accessories;

    items.forEach((acc, idx) => {
      const col   = idx % TILE_COLS;
      const row   = Math.floor(idx / TILE_COLS);
      const tx    = startX + col * (TILE_W + 8) + TILE_W / 2;
      const ty    = startY + row * (TILE_H + 8) + TILE_H / 2;

      const unlocked = this.checkUnlocked(acc);
      const isOn     = equipped.includes(acc.id);

      const tile = this.buildItemTile(tx, ty, acc, unlocked, isOn);
      this.itemTiles.push(tile);
    });
  }

  private buildItemTile(
    tx: number, ty: number,
    acc: AccessoryDef,
    unlocked: boolean,
    equipped: boolean,
  ): Phaser.GameObjects.Container {
    const bg = this.add.rectangle(0, 0, TILE_W, TILE_H,
      equipped ? 0x2a1a3a : unlocked ? 0x0f0a1a : 0x08050e)
      .setStrokeStyle(2, equipped ? acc.color : unlocked ? 0x332244 : 0x1a1a2a);

    const emoji = this.add.text(0, -14, unlocked ? acc.emoji : '🔒', {
      fontSize:'24px',
    }).setOrigin(0.5);

    const label = this.add.text(0, 14, acc.name, {
      fontFamily:'monospace', fontSize:'9px',
      color: unlocked ? '#aaaacc' : '#333355',
      wordWrap: { width: TILE_W - 8 },
      align: 'center',
    }).setOrigin(0.5, 0);

    // Equipped checkmark
    const check = this.add.text(TILE_W / 2 - 8, -TILE_H / 2 + 8,
      equipped ? '✓' : '', {
      fontFamily:'monospace', fontSize:'12px', color:'#44ff88',
    }).setOrigin(1, 0);

    const container = this.add.container(tx, ty, [bg, emoji, label, check]);

    if (unlocked) {
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerover', () => {
        if (!equipped) bg.setFillStyle(acc.color, 0.15);
      });
      bg.on('pointerout', () => {
        bg.setFillStyle(equipped ? 0x2a1a3a : 0x0f0a1a);
      });
      bg.on('pointerdown', () => this.toggleAccessory(acc, container));
    } else {
      // Show unlock hint on hover
      bg.setInteractive({ useHandCursor: false });
      bg.on('pointerover', () => this.showUnlockHint(acc, tx, ty));
    }

    return container;
  }

  private toggleAccessory(
    acc: AccessoryDef,
    container: Phaser.GameObjects.Container,
  ): void {
    const list    = this.working[this.selectedSeal].accessories;
    const idx     = list.indexOf(acc.id);
    const nowOn   = idx === -1;

    if (nowOn) {
      // Remove any existing accessory in the same category first (one per category)
      const existing = list.find(id => {
        const def = ACCESSORIES.find(a => a.id === id);
        return def?.category === acc.category;
      });
      if (existing) {
        list.splice(list.indexOf(existing), 1);
      }
      list.push(acc.id);
    } else {
      list.splice(idx, 1);
    }

    // Bounce animation then refresh the whole grid so checkmarks are correct
    this.tweens.add({
      targets: container, scaleX: 1.1, scaleY: 1.1, duration: 80,
      yoyo: true, ease: 'Power1',
      onComplete: () => this.refreshItemGrid(),
    });

    this.refreshPreview();
    container; // used
  }

  // ════════════════════════════════════════════
  //  ACTION BUTTONS (save, reset)
  // ════════════════════════════════════════════
  private buildActionButtons(): void {
    const by = GAME_HEIGHT - 36;

    // Save button
    this.saveBtn = this.add.rectangle(PREVIEW_W / 2 - 50, by, 120, 42, 0x0a1020)
      .setStrokeStyle(2, 0x44ff88).setInteractive({ useHandCursor: true });
    this.add.text(PREVIEW_W / 2 - 50, by, '💾 SAVE', {
      fontFamily:'monospace', fontSize:'14px', color:'#44ff88',
    }).setOrigin(0.5);

    this.saveBtn.on('pointerover', () => this.saveBtn.setFillStyle(0x44ff88, 0.15));
    this.saveBtn.on('pointerout',  () => this.saveBtn.setFillStyle(0x0a1020));
    this.saveBtn.on('pointerdown', () => this.saveAppearances());

    // Reset button
    const resetBtn = this.add.rectangle(PREVIEW_W / 2 + 55, by, 100, 42, 0x0a0514)
      .setStrokeStyle(2, 0xff5555).setInteractive({ useHandCursor: true });
    this.add.text(PREVIEW_W / 2 + 55, by, '🗑 RESET', {
      fontFamily:'monospace', fontSize:'13px', color:'#ff5555',
    }).setOrigin(0.5);

    resetBtn.on('pointerover', () => resetBtn.setFillStyle(0xff5555, 0.15));
    resetBtn.on('pointerout',  () => resetBtn.setFillStyle(0x0a0514));
    resetBtn.on('pointerdown', () => this.resetCurrentSeal());

    // Saved confirmation label (hidden until save)
    this.savedLabel = this.add.text(PREVIEW_W / 2, by - 30, '', {
      fontFamily:'monospace', fontSize:'12px', color:'#44ff88',
    }).setOrigin(0.5).setAlpha(0);
  }

  // ════════════════════════════════════════════
  //  PREVIEW REFRESH
  // ════════════════════════════════════════════
  private refreshPreview(): void {
    // Destroy previous accessory emoji overlays
    this.previewAccObjs.forEach(t => t.destroy());
    this.previewAccObjs = [];

    const seal     = SEALS[this.selectedSeal];
    const equipped = this.working[this.selectedSeal].accessories;
    const cx       = PREVIEW_W / 2;
    const cy       = HEADER_H + 170;
    const r        = this.selectedSeal === 'speedy' ? 44 : this.selectedSeal === 'chunky' ? 64 : 54;

    // Update labels
    this.sealNameText.setText(seal.name);
    this.sealMassText.setText(`${seal.mass} kg`);

    // Draw seal
    const g = this.previewGfx;
    g.clear();

    // Body
    g.fillStyle(seal.color);
    g.fillCircle(cx, cy, r);

    // Belly patch
    g.fillStyle(0xffffff, 0.6);
    g.fillEllipse(cx + r * 0.05, cy + r * 0.1, r * 1.0, r * 0.75);

    // Eye
    g.fillStyle(0x000000);
    g.fillCircle(cx + r * 0.35, cy - r * 0.25, r * 0.18);
    g.fillStyle(0xffffff);
    g.fillCircle(cx + r * 0.4,  cy - r * 0.3,  r * 0.07);

    // Nose
    g.fillStyle(0x000000);
    g.fillEllipse(cx + r * 0.55, cy - r * 0.05, r * 0.18, r * 0.12);

    // Whiskers
    g.lineStyle(1, 0x000000, 0.6);
    for (let w = -1; w <= 1; w++) {
      g.beginPath();
      g.moveTo(cx + r * 0.5, cy + w * r * 0.1);
      g.lineTo(cx + r * 0.9, cy + w * r * 0.15);
      g.strokePath();
    }

    // Flipper
    g.fillStyle(seal.bodyColor);
    g.fillEllipse(cx - r * 0.6, cy + r * 0.6, r * 0.6, r * 0.25);

    // Tail
    g.fillEllipse(cx - r * 0.7, cy, r * 0.4, r * 0.3);

    // Accessories (emoji overlaid as text at the right positions)
    const accDefs = equipped
      .map(id => ACCESSORIES.find(a => a.id === id))
      .filter((a): a is NonNullable<typeof a> => !!a);

    // Headwear goes above the head
    const headwear = accDefs.filter(a => a.category === 'headwear');
    headwear.forEach((acc) => {
      const t = this.add.text(cx - 16, cy - r - 24, acc.emoji, { fontSize:'28px' }).setDepth(5);
      this.previewAccObjs.push(t);
    });

    // Face accessories at face position
    const face = accDefs.filter(a => a.category === 'face');
    face.forEach((acc) => {
      const t = this.add.text(cx - 4, cy - r * 0.3, acc.emoji, { fontSize:'22px' }).setDepth(5);
      this.previewAccObjs.push(t);
    });

    // Clothing below center
    const clothing = accDefs.filter(a => a.category === 'clothing');
    clothing.forEach((acc) => {
      const t = this.add.text(cx - 12, cy + r * 0.3, acc.emoji, { fontSize:'22px' }).setDepth(5);
      this.previewAccObjs.push(t);
    });

    // Special around the seal
    const special = accDefs.filter(a => a.category === 'special');
    special.forEach((acc, i) => {
      const t = this.add.text(cx - r + i * 28, cy - r * 0.6, acc.emoji, { fontSize:'18px' }).setDepth(5);
      this.previewAccObjs.push(t);
    });

    // Equipped list
    if (equipped.length === 0) {
      this.equippedText.setText('None');
    } else {
      const names = equipped
        .map(id => ACCESSORIES.find(a => a.id === id)?.name ?? id)
        .join('\n');
      this.equippedText.setText(names);
    }

    // Slingshot mini-preview
    this.drawSlingshotPreview(g, cx, HEADER_H + 450, r * 0.6, seal.color, seal.bodyColor);
  }

  private drawSlingshotPreview(
    g: Phaser.GameObjects.Graphics,
    cx: number, cy: number,
    r: number,
    color: number,
    bodyColor: number,
  ): void {
    // Post
    g.fillStyle(0x8b6914);
    g.fillRect(cx - 4, cy - 60, 8, 60);

    // Fork
    g.lineStyle(6, 0x8b6914);
    g.beginPath(); g.moveTo(cx, cy - 54); g.lineTo(cx - 18, cy - 78); g.strokePath();
    g.beginPath(); g.moveTo(cx, cy - 54); g.lineTo(cx + 18, cy - 78); g.strokePath();

    // Fork tips
    g.fillStyle(0xaa8822);
    g.fillCircle(cx - 18, cy - 78, 5);
    g.fillCircle(cx + 18, cy - 78, 5);

    // Elastic
    g.lineStyle(3, 0xffaa55);
    g.beginPath(); g.moveTo(cx - 18, cy - 78); g.lineTo(cx, cy - 82); g.strokePath();
    g.beginPath(); g.moveTo(cx + 18, cy - 78); g.lineTo(cx, cy - 82); g.strokePath();

    // Seal in slingshot
    g.fillStyle(color);
    g.fillCircle(cx, cy - 82, r);
    g.fillStyle(0xffffff, 0.6);
    g.fillEllipse(cx + r * 0.05, cy - 82 + r * 0.1, r * 0.9, r * 0.7);
    g.fillStyle(0x000000);
    g.fillCircle(cx + r * 0.35, cy - 82 - r * 0.25, r * 0.18);
    g.fillStyle(bodyColor);
    g.fillEllipse(cx - r * 0.6, cy - 82 + r * 0.6, r * 0.55, r * 0.22);
  }

  // ════════════════════════════════════════════
  //  SAVE / RESET
  // ════════════════════════════════════════════
  private saveAppearances(): void {
    const save = getSaveSystem();
    SEAL_KEYS.forEach(key => save.saveAppearance(key, {
      ...this.working[key],
      accessories: [...this.working[key].accessories],
    }));

    // Check if any seal now has at least one accessory equipped
    const anyEquipped = SEAL_KEYS.some(k => this.working[k].accessories.length > 0);
    if (anyEquipped) {
      const newly = checkAchievements({ accessoryEquipped: true });
      if (newly.length > 0) this.notifications.show(newly);
    }

    // Flash save confirmation
    this.savedLabel.setText('✓  Saved!').setAlpha(1);
    this.tweens.add({ targets: this.savedLabel, alpha: 0, duration: 1500, delay: 800 });

    // Bounce save button
    this.tweens.add({ targets: this.saveBtn, scaleX: 1.1, scaleY: 1.1, duration: 80, yoyo: true });
  }

  private resetCurrentSeal(): void {
    this.working[this.selectedSeal] = { baseColor: 0x888888, accessories: [] };
    this.refreshPreview();
    this.refreshItemGrid();
    this.flashMessage(`${SEALS[this.selectedSeal].name} reset`, 0xff8844);
  }

  // ════════════════════════════════════════════
  //  HELPERS
  // ════════════════════════════════════════════
  private checkUnlocked(acc: AccessoryDef): boolean {
    return isAccessoryUnlocked(
      acc,
      this.totalStars,
      this.completedLevels,
      this.moonUnlocked,
      this.jupiterUnlocked,
      this.all18Complete,
    );
  }

  private showUnlockHint(acc: AccessoryDef, x: number, y: number): void {
    const hint = this.add.text(x, y - TILE_H / 2 - 6,
      `🔒 ${acc.unlockDesc}`, {
      fontFamily:'monospace', fontSize:'10px',
      color:'#ff8844', backgroundColor:'#000000cc',
      padding:{ x:4, y:3 },
    }).setOrigin(0.5, 1).setDepth(20);

    this.time.delayedCall(1800, () => hint.destroy());
  }

  private flashMessage(msg: string, color: number): void {
    const colorStr = '#' + color.toString(16).padStart(6, '0');
    const txt = this.add.text(PREVIEW_W / 2, HEADER_H + 380, msg, {
      fontFamily:'monospace', fontSize:'13px', color: colorStr,
      backgroundColor:'#000000cc', padding:{ x:6, y:4 },
    }).setOrigin(0.5).setDepth(20);
    this.tweens.add({ targets: txt, y: HEADER_H + 360, alpha: 0, duration: 1200,
      onComplete: () => txt.destroy() });
  }
}
