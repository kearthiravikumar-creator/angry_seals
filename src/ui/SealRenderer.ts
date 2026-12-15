// ═══════════════════════════════════════════════════════════════
//  SealRenderer.ts
//  Draws seals using the sprite sheet when available,
//  falling back to placeholder circles if not loaded yet.
//
//  Sprite sheet layout (seals.png):
//  Row 0 — Standard Seal:  col 0=Idle, col 1=Flying, col 2=Sad
//  Row 1 — Speedy Seal:    col 0=Idle, col 1=Flying, col 2=Sad
//  Row 2 — Chunky Seal:    col 0=Idle, col 1=Flying, col 2=Sad
//
//  Frame index = row * 3 + col
// ═══════════════════════════════════════════════════════════════

import Phaser from 'phaser';
import { SEALS } from '../config/SealConfig';
import { ACCESSORIES } from '../config/AccessoryConfig';
import { getSaveSystem } from '../systems/SaveSystem';

type SealKey   = 'speedy' | 'standard' | 'chunky';
type SealState = 'idle' | 'flying' | 'sad';

// ── Frame index lookup ──────────────────────────────────────────
const ROW: Record<SealKey, number> = { standard: 0, speedy: 1, chunky: 2 };
const COL: Record<SealState, number> = { idle: 0, flying: 1, sad: 2 };

export function sealFrame(key: SealKey, state: SealState): number {
  return ROW[key] * 3 + COL[state];
}

// ── Display sizes (pixels) for each seal type ──────────────────
// Independent of the physics hitbox radius.
const DISPLAY_SIZE: Record<SealKey, number> = {
  speedy:   40,
  standard: 50,
  chunky:   60,
};

function frameScale(key: SealKey): number {
  // Frame height is 576px, scale to desired display height
  return DISPLAY_SIZE[key] / 576;
}

// ═══════════════════════════════════════════════════════════════
//  Sprite-based seal (used in GameScene / SealLabScene)
//  Returns the created sprite so the caller can move/destroy it.
// ═══════════════════════════════════════════════════════════════
export function createSealSprite(
  scene:  Phaser.Scene,
  key:    SealKey,
  state:  SealState,
  x:      number,
  y:      number,
  _r:     number,   // kept for API compatibility, not used for visual scale
  depth:  number = 6,
): Phaser.GameObjects.Image {
  const frame = sealFrame(key, state);
  const scale = frameScale(key);

  return scene.add.image(x, y, 'seals', frame)
    .setScale(scale)
    .setDepth(depth)
    .setOrigin(0.5);
}

// ═══════════════════════════════════════════════════════════════
//  Accessory overlay texts (unchanged from before)
// ═══════════════════════════════════════════════════════════════
const ACC_OFFSETS: Record<string, { rx: number; ry: number; size: number }> = {
  headwear: { rx: -0.3, ry: -1.4, size: 1.4 },
  face:     { rx:  0.1, ry: -0.3, size: 1.1 },
  clothing: { rx: -0.2, ry:  0.5, size: 1.1 },
  special:  { rx: -1.0, ry: -0.8, size: 0.9 },
};

export interface SealDrawOptions {
  cx:       number;
  cy:       number;
  r:        number;
  scene:    Phaser.Scene;
  gfx:      Phaser.GameObjects.Graphics;
  accTexts: Phaser.GameObjects.Text[];
  state?:   SealState;
  depth?:   number;
}

/**
 * Draw a seal using the sprite sheet (or placeholder if not loaded).
 * Accessory emojis are still drawn as text overlays.
 * Returns the created Image (or null if placeholder used).
 */
export function drawSeal(
  key:  SealKey,
  opts: SealDrawOptions,
): Phaser.GameObjects.Image | null {
  const { cx, cy, r, scene, accTexts, state = 'flying', depth = 6 } = opts;

  // Destroy previous accessory texts
  accTexts.forEach(t => t.destroy());
  accTexts.length = 0;

  let img: Phaser.GameObjects.Image | null = null;

  if (scene.textures.exists('seals')) {
    img = createSealSprite(scene, key, state, cx, cy, r, depth);
  } else {
    // Fallback placeholder
    const baseCfg   = SEALS[key];
    const save      = getSaveSystem();
    const bodyColor = save.getCustomization()[key].baseColor !== 0x888888
      ? save.getCustomization()[key].baseColor
      : baseCfg.color;
    opts.gfx.fillStyle(bodyColor);
    opts.gfx.fillCircle(cx, cy, r);
    opts.gfx.fillStyle(0xffffff, 0.5);
    opts.gfx.fillEllipse(cx, cy + r * 0.1, r, r * 0.75);
    opts.gfx.fillStyle(0x000000);
    opts.gfx.fillCircle(cx + r * 0.35, cy - r * 0.25, r * 0.18);
  }

  // Accessory overlays
  const save     = getSaveSystem();
  const equipped = save.getCustomization()[key].accessories;
  equipped.forEach(id => {
    const acc = ACCESSORIES.find(a => a.id === id);
    if (!acc) return;
    const off  = ACC_OFFSETS[acc.category] ?? ACC_OFFSETS.special;
    const size = Math.max(10, Math.round(r * off.size));
    const t    = scene.add.text(cx + r * off.rx, cy + r * off.ry, acc.emoji, {
      fontSize: `${size}px`,
    }).setOrigin(0.5).setDepth(depth + 1);
    accTexts.push(t);
  });

  return img;
}

/**
 * Simple version for the slingshot pocket — just the sprite, no accessories.
 */
export function drawSealSimple(
  key:   SealKey,
  gfx:   Phaser.GameObjects.Graphics,
  cx:    number,
  cy:    number,
  r:     number,
  scene?: Phaser.Scene,
  depth:  number = 5,
): Phaser.GameObjects.Image | null {
  if (scene && scene.textures.exists('seals')) {
    return createSealSprite(scene, key, 'idle', cx, cy, r, depth);
  }

  // Placeholder
  const save      = getSaveSystem();
  const baseCfg   = SEALS[key];
  const bodyColor = save.getCustomization()[key].baseColor !== 0x888888
    ? save.getCustomization()[key].baseColor
    : baseCfg.color;

  gfx.fillStyle(bodyColor);
  gfx.fillCircle(cx, cy, r);
  gfx.fillStyle(0xffffff, 0.5);
  gfx.fillEllipse(cx + r * 0.05, cy + r * 0.1, r * 0.9, r * 0.7);
  gfx.fillStyle(0x000000);
  gfx.fillCircle(cx + r * 0.35, cy - r * 0.25, r * 0.15);
  gfx.fillStyle(0xffffff);
  gfx.fillCircle(cx + r * 0.4, cy - r * 0.3, r * 0.06);

  return null;
}
