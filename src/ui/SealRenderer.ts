// ═══════════════════════════════════════════════════════════════
//  SealRenderer.ts
//  Shared helper that draws a seal using its saved appearance.
//  Used by GameScene, SealLabScene, and anywhere a seal is drawn.
// ═══════════════════════════════════════════════════════════════

import Phaser from 'phaser';
import { SEALS } from '../config/SealConfig';
import { ACCESSORIES } from '../config/AccessoryConfig';
import { getSaveSystem } from '../systems/SaveSystem';

type SealKey = 'speedy' | 'standard' | 'chunky';

// ── Category position offsets (relative to seal centre) ────────
// These are expressed as fractions of the seal radius so they
// scale correctly regardless of how big the seal is drawn.
const ACC_OFFSETS: Record<string, { rx: number; ry: number; size: number }> = {
  headwear: { rx: -0.3, ry: -1.4, size: 1.4 },
  face:     { rx:  0.1, ry: -0.3, size: 1.1 },
  clothing: { rx: -0.2, ry:  0.5, size: 1.1 },
  special:  { rx: -1.0, ry: -0.8, size: 0.9 },
};

export interface SealDrawOptions {
  cx:     number;   // centre x (pixels)
  cy:     number;   // centre y (pixels)
  r:      number;   // radius (pixels)
  scene:  Phaser.Scene;
  gfx:    Phaser.GameObjects.Graphics;
  /** Existing accessory text objects — will be destroyed and replaced */
  accTexts: Phaser.GameObjects.Text[];
}

/**
 * Draw a seal at (cx, cy) with radius r, using its saved appearance.
 * Pushes new Text objects for accessories into opts.accTexts.
 * Call this whenever the seal needs to be redrawn.
 */
export function drawSeal(key: SealKey, opts: SealDrawOptions): void {
  const { cx, cy, r, scene, gfx, accTexts } = opts;
  const save      = getSaveSystem();
  const cust      = save.getCustomization();
  const appearance = cust[key];
  const baseCfg   = SEALS[key];

  // Use saved baseColor if it has been changed from default, else use config colour
  const bodyColor  = appearance.baseColor !== 0x888888 ? appearance.baseColor : baseCfg.color;
  const bellyColor = baseCfg.bodyColor;

  // ── Body ──────────────────────────────────
  gfx.fillStyle(bodyColor);
  gfx.fillCircle(cx, cy, r);

  // Belly patch
  gfx.fillStyle(0xffffff, 0.55);
  gfx.fillEllipse(cx + r * 0.05, cy + r * 0.1, r * 1.0, r * 0.75);

  // Eye
  gfx.fillStyle(0x000000);
  gfx.fillCircle(cx + r * 0.35, cy - r * 0.25, r * 0.18);
  gfx.fillStyle(0xffffff);
  gfx.fillCircle(cx + r * 0.4,  cy - r * 0.3,  r * 0.07);

  // Nose
  gfx.fillStyle(0x000000);
  gfx.fillEllipse(cx + r * 0.55, cy - r * 0.05, r * 0.18, r * 0.12);

  // Whiskers
  gfx.lineStyle(1, 0x000000, 0.5);
  for (let w = -1; w <= 1; w++) {
    gfx.beginPath();
    gfx.moveTo(cx + r * 0.5, cy + w * r * 0.1);
    gfx.lineTo(cx + r * 0.9, cy + w * r * 0.15);
    gfx.strokePath();
  }

  // Flipper
  gfx.fillStyle(bellyColor);
  gfx.fillEllipse(cx - r * 0.6, cy + r * 0.6, r * 0.6, r * 0.25);

  // Tail
  gfx.fillEllipse(cx - r * 0.7, cy, r * 0.4, r * 0.3);

  // ── Accessories ───────────────────────────
  // Destroy previous accessory texts
  accTexts.forEach(t => t.destroy());
  accTexts.length = 0;

  appearance.accessories.forEach(id => {
    const acc = ACCESSORIES.find(a => a.id === id);
    if (!acc) return;

    const off      = ACC_OFFSETS[acc.category] ?? ACC_OFFSETS.special;
    const fontSize = Math.round(r * off.size);
    const tx       = cx + r * off.rx;
    const ty       = cy + r * off.ry;

    const t = scene.add.text(tx, ty, acc.emoji, {
      fontSize: `${Math.max(10, fontSize)}px`,
    }).setOrigin(0.5).setDepth(7);

    accTexts.push(t);
  });
}

/**
 * Minimal version for drawing a seal in the slingshot pocket
 * (small size, no accessory overlay — keeps the slingshot clean).
 */
export function drawSealSimple(
  key: SealKey,
  gfx: Phaser.GameObjects.Graphics,
  cx: number, cy: number, r: number,
): void {
  const save       = getSaveSystem();
  const cust       = save.getCustomization();
  const appearance = cust[key];
  const baseCfg    = SEALS[key];
  const bodyColor  = appearance.baseColor !== 0x888888 ? appearance.baseColor : baseCfg.color;

  gfx.fillStyle(bodyColor);
  gfx.fillCircle(cx, cy, r);
  gfx.fillStyle(0xffffff, 0.5);
  gfx.fillEllipse(cx + r * 0.05, cy + r * 0.1, r * 0.9, r * 0.7);
  gfx.fillStyle(0x000000);
  gfx.fillCircle(cx + r * 0.35, cy - r * 0.25, r * 0.15);
  gfx.fillStyle(0xffffff);
  gfx.fillCircle(cx + r * 0.4,  cy - r * 0.3,  r * 0.06);
}
