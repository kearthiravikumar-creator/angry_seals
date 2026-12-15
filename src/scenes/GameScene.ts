// ═══════════════════════════════════════════════════════════════
//  GameScene.ts  —  Campaign level host
//
//  Hosts all 18 levels. Level data drives everything:
//  block layout, orca placement, star thresholds, launch limit.
//
//  Layout (1280 × 720):
//  ┌──────────────────────────────┬────────────────────┐
//  │  GAME WORLD  (960px)         │  RIGHT PANEL 320px │
//  │  slingshot, blocks, orcas    │  physics controls  │
//  ├──────────────────────────────┴────────────────────┤
//  │  BOTTOM BAR 56px                                  │
//  └───────────────────────────────────────────────────┘
// ═══════════════════════════════════════════════════════════════

import Phaser from 'phaser';
import { SCENES, GAME_WIDTH, GAME_HEIGHT } from '../config/GameConfig';
import { SEALS }    from '../config/SealConfig';
import { ELASTICS } from '../config/ElasticConfig';
import { PHYSICS_DEFAULTS, PHYSICS_RANGES } from '../config/PhysicsConstants';
import {
  LiveSimulation,
  computeLaunchSpeed,
  selectIntegrationMode,
} from '../physics/PhysicsEngine';
import { predictTrajectory, drawTrajectory } from '../physics/TrajectoryPredictor';
import { Slider } from '../ui/Slider';
import { drawSeal, drawSealSimple, createSealSprite } from '../ui/SealRenderer';
import { AchievementNotification } from '../ui/AchievementNotification';
import { checkAchievements } from '../systems/AchievementSystem';
import { getSaveSystem } from '../systems/SaveSystem';
import { getLevel } from '../levels/LevelData';
import type { LevelDef, Block, OrcaTarget } from '../levels/LevelTypes';
import type { LaunchConfig } from '../physics/PhysicsTypes';
import type { Destination } from '../types/GameTypes';

// ── Layout ──────────────────────────────────────────────────────
const BOTTOM_H = 56;
const PANEL_W  = 320;
const WORLD_W  = GAME_WIDTH - PANEL_W;
const WORLD_H  = GAME_HEIGHT - BOTTOM_H;
const GROUND_Y = WORLD_H - 30;
const SCALE    = 36;
const SLING_X  = 150;
const SLING_Y  = GROUND_Y;
const REST_X   = SLING_X;
const MAX_PULL = 85;

type SealKey    = 'speedy' | 'standard' | 'chunky';
type ElasticKey = 'soft' | 'standard' | 'strong' | 'super';
const SEAL_KEYS:    SealKey[]    = ['speedy', 'standard', 'chunky'];
const ELASTIC_KEYS: ElasticKey[] = ['soft', 'standard', 'strong', 'super'];

// ── Runtime orca state ──────────────────────────────────────────
interface OrcaState {
  def:     OrcaTarget;
  alive:   boolean;
  gfx:     Phaser.GameObjects.Graphics;
  hitGfx:  Phaser.GameObjects.Graphics;
  sprite:  Phaser.GameObjects.Image | null;
}

// ── Runtime block state ─────────────────────────────────────────
interface BlockState {
  def: Block;
  hp:  number;
  gfx: Phaser.GameObjects.Graphics;
}

export class GameScene extends Phaser.Scene {

  // ── Level data ─────────────────────────────
  private levelId!:     number;
  private destination!: Destination;
  private levelDef!:    LevelDef;

  // ── Physics state ──────────────────────────
  private sealKey:     SealKey    = 'standard';
  private elasticKey:  ElasticKey = 'standard';
  private launchAngle: number     = 45;
  private pullDist:    number     = PHYSICS_DEFAULTS.pullbackDistance;

  // ── Slingshot drag ─────────────────────────
  private isDragging: boolean = false;
  private pocketX:    number  = REST_X;
  private pocketY:    number  = GROUND_Y - 100;
  private _restY:     number  = GROUND_Y - 100;

  // ── Simulation ─────────────────────────────
  private sim:         LiveSimulation | null = null;
  private prevTime:    number  = 0;
  private launchesUsed: number = 0;
  private orcasKilled:  number = 0;

  // ── World state ────────────────────────────
  private orcas:  OrcaState[]  = [];
  private blocks: BlockState[] = [];
  private levelComplete: boolean = false;
  private levelFailed:   boolean = false;
  private sealStopped:   boolean = false;
  private sealSprite:    Phaser.GameObjects.Image | null = null;  // current sprite

  // ── Graphics ───────────────────────────────
  private skyGfx!:        Phaser.GameObjects.Graphics;
  private slingshotGfx!:  Phaser.GameObjects.Graphics;
  private predGfx!:       Phaser.GameObjects.Graphics;
  private trailGfx!:      Phaser.GameObjects.Graphics;
  private sealGfx!:       Phaser.GameObjects.Graphics;
  private _hitZone!:      Phaser.GameObjects.Rectangle;
  private accTexts:       Phaser.GameObjects.Text[] = [];
  private notifications!: AchievementNotification;

  // ── UI refs ────────────────────────────────
  private sliders:      Map<string, Slider> = new Map();
  private sealBtns:     Phaser.GameObjects.Rectangle[] = [];
  private elasticBtns:  Phaser.GameObjects.Rectangle[] = [];
  private launchesText!: Phaser.GameObjects.Text;
  private orcasText!:    Phaser.GameObjects.Text;
  private v0Text!:       Phaser.GameObjects.Text;
  private modeText!:     Phaser.GameObjects.Text;
  private dashTexts:     Map<string, Phaser.GameObjects.Text> = new Map();

  constructor() { super({ key: SCENES.GAME }); }

  init(data: { levelId: number; destination: Destination }): void {
    this.levelId     = data.levelId     ?? 1;
    this.destination = data.destination ?? 'earth';
  }

  // ════════════════════════════════════════════
  create(): void {
    this.levelDef      = getLevel(this.levelId);
    this.launchesUsed  = 0;
    this.orcasKilled   = 0;
    this.levelComplete = false;
    this.levelFailed   = false;
    this.orcas         = [];
    this.blocks        = [];
    this.sealKey       = (this.levelDef.physics.recommendedSeal   ?? 'standard') as SealKey;
    this.elasticKey    = (this.levelDef.physics.recommendedElastic ?? 'standard') as ElasticKey;

    this.notifications = new AchievementNotification(this);

    this.buildBackground();
    this.buildGround();
    this.buildGraphicsLayers();
    this.buildStructures();
    this.buildOrcas();
    this.buildSlingshot();
    this.buildPanel();
    this.buildBottomBar();
    this.buildPointerHandlers();
    this.showLevelCard();
    this.updatePrediction();
  }

  // ════════════════════════════════════════════
  //  BACKGROUND
  // ════════════════════════════════════════════
  private buildBackground(): void {
    const dest  = this.destination;
    const bgKey: Record<string, string> = { earth: 'bg_earth', moon: 'bg_moon', jupiter: 'bg_jupiter' };
    const key   = bgKey[dest];

    if (key && this.textures.exists(key)) {
      this.add.image(WORLD_W / 2, WORLD_H / 2, key)
        .setDisplaySize(WORLD_W, WORLD_H).setDepth(0);
    } else {
      // Fallback gradient
      this.skyGfx = this.add.graphics().setDepth(0);
      const tops    = { earth: 0x87ceeb, moon: 0x05051a, jupiter: 0x1a0d05 };
      const bottoms = { earth: 0xd4f1f9, moon: 0x0a0a2e, jupiter: 0x3a1a05 };
      const top    = tops[dest as keyof typeof tops];
      const bottom = bottoms[dest as keyof typeof bottoms];
      const steps  = 24;
      for (let i = 0; i < steps; i++) {
        const r = Phaser.Display.Color.Interpolate.ColorWithColor(
          Phaser.Display.Color.IntegerToColor(top),
          Phaser.Display.Color.IntegerToColor(bottom),
          steps, i,
        );
        this.skyGfx.fillStyle(Phaser.Display.Color.GetColor(r.r, r.g, r.b));
        this.skyGfx.fillRect(0, (i / steps) * WORLD_H, WORLD_W, WORLD_H / steps + 1);
      }
    }
  }

  // ════════════════════════════════════════════
  //  GROUND
  // ════════════════════════════════════════════
  private buildGround(): void {
    const gc = { earth: 0x2a5a1a, moon: 0x5a5a5a, jupiter: 0x5a3010 }[this.destination];
    const gb = { earth: 0x1a3a0a, moon: 0x3a3a3a, jupiter: 0x3a1a08 }[this.destination];
    this.add.rectangle(WORLD_W / 2, GROUND_Y + 12, WORLD_W, 24, gc).setDepth(2);
    this.add.rectangle(WORLD_W / 2, WORLD_H - 15,  WORLD_W, BOTTOM_H, gb).setDepth(2);

    for (let m = 5; m <= 55; m += 5) {
      const px = SLING_X + m * SCALE;
      if (px >= WORLD_W - 5) break;
      const major = m % 10 === 0;
      this.add.rectangle(px, GROUND_Y + 4, 2, major ? 14 : 8, 0x44aa44, 0.6).setDepth(3);
      if (major) this.add.text(px, GROUND_Y + 20, `${m}m`, {
        fontFamily:'monospace', fontSize:'10px', color:'#44aa44',
      }).setOrigin(0.5,0).setDepth(3);
    }
  }

  // ════════════════════════════════════════════
  //  GRAPHICS LAYERS
  // ════════════════════════════════════════════
  private buildGraphicsLayers(): void {
    this.trailGfx    = this.add.graphics().setDepth(3);
    this.predGfx     = this.add.graphics().setDepth(4);
    this.slingshotGfx = this.add.graphics().setDepth(5);
    this.sealGfx     = this.add.graphics().setDepth(6);
  }

  // ════════════════════════════════════════════
  //  STRUCTURES
  // ════════════════════════════════════════════
  private buildStructures(): void {
    for (const b of this.levelDef.blocks) {
      const gfx = this.add.graphics().setDepth(4);
      this.drawBlock(gfx, b, b.hp);
      this.blocks.push({ def: b, hp: b.hp, gfx });
    }
  }

  private drawBlock(gfx: Phaser.GameObjects.Graphics, b: Block, hp: number): void {
    gfx.clear();
    const px = SLING_X + b.x * SCALE;
    const py = GROUND_Y - (b.y + b.h) * SCALE;
    const pw = b.w * SCALE;
    const ph = b.h * SCALE;

    // Darken as damaged
    const alpha = 0.4 + 0.6 * (hp / b.hp);
    gfx.fillStyle(b.color, alpha);
    gfx.fillRect(px, py, pw, ph);
    gfx.lineStyle(2, 0x000000, 0.5);
    gfx.strokeRect(px, py, pw, ph);

    // Crack lines on damage
    if (hp < b.hp) {
      gfx.lineStyle(1, 0x000000, 0.6);
      gfx.beginPath();
      gfx.moveTo(px + pw * 0.3, py);
      gfx.lineTo(px + pw * 0.5, py + ph * 0.5);
      gfx.lineTo(px + pw * 0.7, py + ph);
      gfx.strokePath();
    }
  }

  // ════════════════════════════════════════════
  //  ORCAS
  // ════════════════════════════════════════════
  private buildOrcas(): void {
    for (const o of this.levelDef.orcas) {
      const gfx    = this.add.graphics().setDepth(5);
      const hitGfx = this.add.graphics().setDepth(5);
      let sprite: Phaser.GameObjects.Image | null = null;

      const px = SLING_X + o.x * SCALE;
      const py = GROUND_Y - o.y * SCALE;
      const displaySize = o.r * SCALE * 2.5;

      if (this.textures.exists('orca')) {
        sprite = this.add.image(px, py, 'orca')
          .setDisplaySize(displaySize, displaySize * (1728 / 2304))
          .setDepth(5);
      } else {
        this.drawOrca(gfx, o, true);
      }
      this.orcas.push({ def: o, alive: true, gfx, hitGfx, sprite });
    }
  }

  private drawOrca(gfx: Phaser.GameObjects.Graphics, o: OrcaTarget, alive: boolean): void {
    gfx.clear();
    if (!alive) return;

    const px = SLING_X + o.x * SCALE;
    const py = GROUND_Y - o.y * SCALE;
    const r  = o.r * SCALE;

    // Body (black)
    gfx.fillStyle(0x1a1a2e);
    gfx.fillCircle(px, py, r);

    // White patch
    gfx.fillStyle(0xffffff);
    gfx.fillEllipse(px + r * 0.1, py - r * 0.15, r * 0.9, r * 0.7);

    // Eye
    gfx.fillStyle(0x000000);
    gfx.fillCircle(px + r * 0.35, py - r * 0.3, r * 0.18);
    gfx.fillStyle(0xffffff);
    gfx.fillCircle(px + r * 0.4, py - r * 0.35, r * 0.07);

    // Angry eyebrow
    gfx.lineStyle(Math.max(2, r * 0.12), 0x000000);
    gfx.beginPath();
    gfx.moveTo(px + r * 0.15, py - r * 0.52);
    gfx.lineTo(px + r * 0.55, py - r * 0.42);
    gfx.strokePath();
  }

  // ════════════════════════════════════════════
  //  SLINGSHOT
  // ════════════════════════════════════════════
  private buildSlingshot(): void {
    this.drawSlingshot();
  }

  private drawSlingshot(): void {
    const g        = this.slingshotGfx;
    const heightM  = this.sliders.get('height')?.value ?? PHYSICS_DEFAULTS.launchHeight;
    const heightPx = heightM * SCALE;

    const postTop      = SLING_Y - heightPx - 10;
    const forkLx       = SLING_X - 20;
    const forkRx       = SLING_X + 20;
    const forkY        = postTop - 10;
    const pocketRestY  = forkY;

    this._restY = pocketRestY;
    if (this._hitZone) this._hitZone.setPosition(SLING_X, pocketRestY);

    g.clear();
    g.fillStyle(0x8b6914);
    g.fillRect(SLING_X - 5, postTop, 10, SLING_Y - postTop);

    g.lineStyle(9, 0x8b6914);
    g.beginPath(); g.moveTo(SLING_X, postTop + 5); g.lineTo(forkLx, forkY); g.strokePath();
    g.beginPath(); g.moveTo(SLING_X, postTop + 5); g.lineTo(forkRx, forkY); g.strokePath();

    g.fillStyle(0xaa8822);
    g.fillCircle(forkLx, forkY, 7);
    g.fillCircle(forkRx, forkY, 7);

    const pocketX = this.isDragging ? this.pocketX : SLING_X;
    const pocketY = this.isDragging ? this.pocketY : pocketRestY;

    const ec = ELASTICS[this.elasticKey].color;
    g.lineStyle(4, ec);
    g.beginPath(); g.moveTo(forkLx, forkY); g.lineTo(pocketX, pocketY); g.strokePath();
    g.beginPath(); g.moveTo(forkRx, forkY); g.lineTo(pocketX, pocketY); g.strokePath();

    if (!this.sim || this.sim.isLanded) {
      const r = this.sealKey === 'speedy' ? 10 : this.sealKey === 'chunky' ? 18 : 14;
      if (this.sealSprite) { this.sealSprite.destroy(); this.sealSprite = null; }
      this.sealSprite = drawSealSimple(this.sealKey, g, pocketX, pocketY, r, this, 5);
    }
  }

  // ════════════════════════════════════════════
  //  POINTER HANDLERS
  // ════════════════════════════════════════════
  private buildPointerHandlers(): void {
    this._hitZone = this.add.rectangle(REST_X, this._restY, 120, 120, 0x000000, 0)
      .setInteractive({ useHandCursor: true }).setDepth(10);

    this._hitZone.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      if (this.levelComplete || this.levelFailed) return;
      if (this.sim && !this.sim.isLanded) return;
      if (this.launchesUsed >= this.levelDef.maxLaunches) return;
      this.isDragging = true;
      this.applyDrag(ptr.x, ptr.y);
    });

    this.input.on('pointermove', (ptr: Phaser.Input.Pointer) => {
      if (!this.isDragging) return;
      this.applyDrag(ptr.x, ptr.y);
    });

    this.input.on('pointerup', () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.pocketX = REST_X;
      this.pocketY = this._restY;
      this.drawSlingshot();
      this.launchSeal();
    });
  }

  private applyDrag(ptrX: number, ptrY: number): void {
    const restX = REST_X;
    const restY = this._restY;
    const dx    = ptrX - restX;
    const dy    = ptrY - restY;
    const clampedDX = Math.min(dx, 0);
    const clampedDY = Math.max(dy, 0);
    const len = Math.sqrt(clampedDX * clampedDX + clampedDY * clampedDY);
    if (len < 2) return;

    const capped = Math.min(len, MAX_PULL);
    const ux = (clampedDX / len) * capped;
    const uy = (clampedDY / len) * capped;

    this.pocketX  = restX + ux;
    this.pocketY  = restY + uy;
    this.pullDist = Math.max((capped / MAX_PULL) * PHYSICS_RANGES.pullbackDistance.max, 0.05);

    this.launchAngle = Phaser.Math.Clamp(
      Phaser.Math.RadToDeg(Math.atan2(uy, -ux)), 5, 85
    );

    this.sliders.get('pullback')?.setValue(parseFloat(this.pullDist.toFixed(2)), true);
    this.drawSlingshot();
    this.updatePrediction();
  }

  // ════════════════════════════════════════════
  //  CONTROL PANEL  — Seal + Elastic only
  // ════════════════════════════════════════════
  private buildPanel(): void {
    const PX  = WORLD_W + 8;
    const PW  = PANEL_W - 16;
    const PCX = WORLD_W + PANEL_W / 2;
    const D   = 14;

    this.add.rectangle(WORLD_W + PANEL_W / 2, WORLD_H / 2, PANEL_W, WORLD_H, 0x07071a)
      .setStrokeStyle(1, 0x1a2a3a).setDepth(8);

    // Level header
    const destColors = { earth: 0x4a7c3f, moon: 0x8c8c8c, jupiter: 0xcd853f };
    const dc = destColors[this.destination];
    this.add.text(PCX, 8, `LVL ${this.levelId}  ${this.levelDef.name}`,
      { fontFamily:'monospace', fontSize:'12px', color:'#ffffff' }).setOrigin(0.5).setDepth(D);
    this.add.text(PCX, 24, this.levelDef.destination.toUpperCase(),
      { fontFamily:'monospace', fontSize:'10px', color:'#'+dc.toString(16).padStart(6,'0') }).setOrigin(0.5).setDepth(D);
    this.add.rectangle(PCX, 36, PW, 1, 0x1a3a5a).setDepth(D);

    let y = 44;

    // ── Gravity: locked ──────────────────────
    this.panelLabel(PX, y, '⑤ GRAVITY — LOCKED', 0xf5e05b, D);
    y += 14;
    this.add.text(PCX, y + 8,
      `${this.levelDef.physics.lockedGravity} m/s²  (${this.levelDef.destination})`,
      { fontFamily:'monospace', fontSize:'12px', color:'#f5e05b' }).setOrigin(0.5).setDepth(D);
    y += 30;

    this.add.rectangle(PCX, y + 2, PW, 1, 0x1a2a3a).setDepth(D);
    y += 10;

    // ── Seal selector ──────────────────────
    this.panelLabel(PX, y, '① SEAL', 0x5bc8f5, D);
    y += 15;
    this.buildSealSelector(PX, y, PW, D);
    y += 44;

    // ── Elastic selector ──────────────────
    this.panelLabel(PX, y, '② ELASTIC', 0xf5a05b, D);
    y += 15;
    this.buildElasticSelector(PX, y, PW, D);
    y += 44;

    this.add.rectangle(PCX, y + 2, PW, 1, 0x1a2a3a).setDepth(D);
    y += 10;

    // ── Live readouts ─────────────────────
    this.v0Text   = this.dashRow(PX, PCX, PW, y, 'v₀',   '—', D); y += 18;
    this.modeText = this.dashRow(PX, PCX, PW, y, 'Mode', '—', D); y += 18;

    this.add.text(PX, y, 'IN FLIGHT', { fontFamily:'monospace', fontSize:'9px', color:'#334466' }).setDepth(D);
    y += 14;
    this.dashTexts.set('t',     this.dashRow(PX, PCX, PW, y, 'Time',  '—', D)); y += 17;
    this.dashTexts.set('x',     this.dashRow(PX, PCX, PW, y, 'Range', '—', D)); y += 17;
    this.dashTexts.set('speed', this.dashRow(PX, PCX, PW, y, 'Speed', '—', D)); y += 17;

    this.add.rectangle(PCX, y + 2, PW, 1, 0x1a2a3a).setDepth(D);
    y += 10;

    // ── Launch / orca counters ────────────
    this.launchesText = this.add.text(PCX, y,
      `Launches: 0 / ${this.levelDef.maxLaunches}`,
      { fontFamily:'monospace', fontSize:'12px', color:'#5bc8f5' }).setOrigin(0.5).setDepth(D);
    y += 20;
    this.orcasText = this.add.text(PCX, y,
      `Orcas: 0 / ${this.levelDef.orcas.length}`,
      { fontFamily:'monospace', fontSize:'12px', color:'#f5a05b' }).setOrigin(0.5).setDepth(D);
    y += 20;

    this.add.rectangle(PCX, y + 2, PW, 1, 0x1a2a3a).setDepth(D);
    y += 10;

    // ── Objective ────────────────────────
    this.add.text(PX, y, 'OBJECTIVE:', { fontFamily:'monospace', fontSize:'10px', color:'#334466' }).setDepth(D);
    y += 14;
    this.add.text(PCX, y, this.levelDef.objective,
      { fontFamily:'monospace', fontSize:'11px', color:'#aabbcc', wordWrap:{ width: PW } }
    ).setOrigin(0.5, 0).setDepth(D);
    y += 28;

    // ── Star goals ───────────────────────
    this.add.text(PX, y, 'STAR GOALS:', { fontFamily:'monospace', fontSize:'10px', color:'#334466' }).setDepth(D);
    y += 14;
    for (const st of this.levelDef.stars) {
      const stars = '⭐'.repeat(st.stars) + '☆'.repeat(3 - st.stars);
      this.add.text(PX, y, `${stars}  ${st.description}`,
        { fontFamily:'monospace', fontSize:'10px', color:'#aaaacc', wordWrap:{ width: PW } }
      ).setDepth(D);
      y += 22;
    }

    this.refreshStatic();
  }

  private panelLabel(x: number, y: number, label: string, color: number, depth: number): void {
    this.add.text(x, y, label,
      { fontFamily:'monospace', fontSize:'10px', color:'#'+color.toString(16).padStart(6,'0') }
    ).setDepth(depth);
  }

  private dashRow(px: number, pcx: number, pw: number, y: number, label: string, initial: string, depth: number): Phaser.GameObjects.Text {
    this.add.text(px, y, `${label}:`, { fontFamily:'monospace', fontSize:'11px', color:'#445566' }).setDepth(depth);
    return this.add.text(pcx + pw / 2, y, initial,
      { fontFamily:'monospace', fontSize:'11px', color:'#aabbcc' }).setOrigin(1, 0).setDepth(depth);
  }

  private buildSealSelector(x: number, y: number, pw: number, D: number): void {
    const bw = Math.floor((pw - 8) / 3);
    SEAL_KEYS.forEach((key, i) => {
      const seal = SEALS[key];
      const bx   = x + i * (bw + 4) + bw / 2;
      const by   = y + 17;
      const sel  = key === this.sealKey;
      const btn  = this.add.rectangle(bx, by, bw, 32, sel ? seal.color : 0x0a1020, sel ? 0.25 : 1)
        .setStrokeStyle(2, sel ? seal.color : 0x334455)
        .setInteractive({ useHandCursor: true }).setDepth(D);
      this.add.text(bx, by - 5, `${seal.mass}kg`,
        { fontFamily:'monospace', fontSize:'11px', color:'#'+seal.color.toString(16).padStart(6,'0') }
      ).setOrigin(0.5).setDepth(D + 1);
      this.add.text(bx, by + 7, seal.name.split(' ')[0],
        { fontFamily:'monospace', fontSize:'9px', color:'#667788' }
      ).setOrigin(0.5).setDepth(D + 1);
      btn.on('pointerover', () => btn.setFillStyle(seal.color, 0.15));
      btn.on('pointerout',  () => btn.setFillStyle(this.sealKey === key ? seal.color : 0x0a1020, this.sealKey === key ? 0.25 : 1));
      btn.on('pointerdown', () => {
        this.sealKey = key;
        this.sealBtns.forEach((b, j) => {
          const active = j === i;
          b.setStrokeStyle(2, active ? SEALS[SEAL_KEYS[j]].color : 0x334455);
          b.setFillStyle(active ? SEALS[SEAL_KEYS[j]].color : 0x0a1020, active ? 0.25 : 1);
        });
        this.drawSlingshot(); this.updatePrediction(); this.refreshStatic();
      });
      this.sealBtns.push(btn);
    });
  }

  private buildElasticSelector(x: number, y: number, pw: number, D: number): void {
    const bw = Math.floor((pw - 12) / 4);
    ELASTIC_KEYS.forEach((key, i) => {
      const el  = ELASTICS[key];
      const bx  = x + i * (bw + 4) + bw / 2;
      const by  = y + 17;
      const sel = key === this.elasticKey;
      const btn = this.add.rectangle(bx, by, bw, 32, sel ? el.color : 0x0a1020, sel ? 0.25 : 1)
        .setStrokeStyle(2, sel ? el.color : 0x334455)
        .setInteractive({ useHandCursor: true }).setDepth(D);
      this.add.text(bx, by - 5, el.name.split(' ')[0],
        { fontFamily:'monospace', fontSize:'10px', color:'#'+el.color.toString(16).padStart(6,'0') }
      ).setOrigin(0.5).setDepth(D + 1);
      this.add.text(bx, by + 7, `k=${el.stiffness}`,
        { fontFamily:'monospace', fontSize:'9px', color:'#445566' }
      ).setOrigin(0.5).setDepth(D + 1);
      btn.on('pointerover', () => btn.setFillStyle(el.color, 0.15));
      btn.on('pointerout',  () => btn.setFillStyle(this.elasticKey === key ? el.color : 0x0a1020, this.elasticKey === key ? 0.25 : 1));
      btn.on('pointerdown', () => {
        this.elasticKey = key;
        this.elasticBtns.forEach((b, j) => {
          const active = j === i;
          b.setStrokeStyle(2, active ? ELASTICS[ELASTIC_KEYS[j]].color : 0x334455);
          b.setFillStyle(active ? ELASTICS[ELASTIC_KEYS[j]].color : 0x0a1020, active ? 0.25 : 1);
        });
        this.drawSlingshot(); this.updatePrediction(); this.refreshStatic();
      });
      this.elasticBtns.push(btn);
    });
  }

  // ════════════════════════════════════════════
  //  BOTTOM BAR
  // ════════════════════════════════════════════
  private buildBottomBar(): void {
    const BY = WORLD_H + BOTTOM_H / 2;
    const D  = 12;
    this.add.rectangle(GAME_WIDTH / 2, BY, GAME_WIDTH, BOTTOM_H, 0x05050f)
      .setStrokeStyle(1, 0x1a2a3a).setDepth(D);

    // 5 buttons spread evenly across the WORLD_W (960px)
    // Gap between centres: 960/5 = 192px, start at 96px
    const buttons: { label:string; color:number; cb:()=>void }[] = [
      { label:'🚀 LAUNCH',  color: 0x44ff88, cb: () => this.launchSeal() },
      { label:'🔄 RESTART', color: 0xffaa44, cb: () => this.scene.restart({ levelId: this.levelId, destination: this.destination }) },
      { label:'📋 LEVELS',  color: 0x5bc8f5, cb: () => this.scene.start(SCENES.LEVEL_SELECT, { destination: this.destination }) },
      { label:'🚀 MISSION', color: 0xf5a05b, cb: () => this.scene.start(SCENES.MISSION_CONTROL) },
      { label:'◀ MENU',     color: 0x888888, cb: () => this.scene.start(SCENES.MAIN_MENU) },
    ];

    const count  = buttons.length;
    const gap    = WORLD_W / count;
    buttons.forEach((b, i) => {
      const bx  = gap * i + gap / 2;
      const bw  = gap - 16;
      const btn = this.add.rectangle(bx, BY, bw, 36, 0x0a0a0a)
        .setStrokeStyle(2, b.color).setInteractive({ useHandCursor: true }).setDepth(D);
      this.add.text(bx, BY, b.label,
        { fontFamily:'monospace', fontSize:'12px', color:'#'+b.color.toString(16).padStart(6,'0') }
      ).setOrigin(0.5).setDepth(D + 1);
      btn.on('pointerover', () => btn.setFillStyle(b.color, 0.15));
      btn.on('pointerout',  () => btn.setFillStyle(0x0a0a0a));
      btn.on('pointerdown', b.cb);
    });
  }

  // ════════════════════════════════════════════
  //  LEVEL CARD (shown at start)
  // ════════════════════════════════════════════
  private showLevelCard(): void {
    const card = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setDepth(20);

    const bg = this.add.rectangle(0, 0, 580, 300, 0x03030f, 0.95)
      .setStrokeStyle(3, 0x5bc8f5);

    const title = this.add.text(0, -100,
      `LEVEL ${this.levelId}  —  ${this.levelDef.name}`,
      { fontFamily:'monospace', fontSize:'20px', color:'#ffffff' }).setOrigin(0.5);

    const dest = this.add.text(0, -68,
      `📍 ${this.levelDef.destination.toUpperCase()}   |   Difficulty: ${'★'.repeat(this.levelDef.difficulty)}${'☆'.repeat(5 - this.levelDef.difficulty)}`,
      { fontFamily:'monospace', fontSize:'13px', color:'#aaaacc' }).setOrigin(0.5);

    const desc = this.add.text(0, -30,
      this.levelDef.description,
      { fontFamily:'monospace', fontSize:'14px', color:'#ccddee', wordWrap:{ width:520 }, align:'center' }
    ).setOrigin(0.5);

    const obj = this.add.text(0, 30,
      `Objective: ${this.levelDef.objective}`,
      { fontFamily:'monospace', fontSize:'13px', color:'#f5a05b' }).setOrigin(0.5);

    const launches = this.add.text(0, 56,
      `Launches allowed: ${this.levelDef.maxLaunches}`,
      { fontFamily:'monospace', fontSize:'13px', color:'#5bc8f5' }).setOrigin(0.5);

    const hint = this.add.text(0, 100,
      'Click anywhere to start!',
      { fontFamily:'monospace', fontSize:'14px', color:'#44ff88' }).setOrigin(0.5);

    card.add([bg, title, dest, desc, obj, launches, hint]);

    // Pulse hint
    this.tweens.add({ targets: hint, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

    // Entrance
    card.setAlpha(0);
    this.tweens.add({ targets: card, alpha: 1, duration: 300 });

    // Dismiss on click
    this.input.once('pointerdown', () => {
      this.tweens.add({ targets: card, alpha: 0, duration: 200,
        onComplete: () => card.destroy() });
    });
  }

  // ════════════════════════════════════════════
  //  PREDICTION
  // ════════════════════════════════════════════
  private updatePrediction(): void {
    this.predGfx.clear();
    if (this.sim && !this.sim.isLanded) return;

    const result = predictTrajectory(this.buildConfig(), {
      originX: SLING_X, groundY: GROUND_Y, scale: SCALE,
    }, 180);

    const pts = result.screenPoints.filter(p => p.x < WORLD_W - 4 && p.y > 0);
    drawTrajectory(this.predGfx, pts, 0xffffff, 0.3, 2.5, 2);

    const lx = SLING_X + result.raw.landingX * SCALE;
    if (lx > SLING_X && lx < WORLD_W - 10) {
      this.predGfx.lineStyle(2, 0xffff00, 0.7);
      this.predGfx.beginPath();
      this.predGfx.moveTo(lx, GROUND_Y - 16);
      this.predGfx.lineTo(lx, GROUND_Y + 2);
      this.predGfx.strokePath();
    }
    this.refreshStatic();
  }

  // ════════════════════════════════════════════
  //  LAUNCH
  // ════════════════════════════════════════════
  private launchSeal(): void {
    if (this.levelComplete || this.levelFailed) return;
    if (this.sim && !this.sim.isLanded && !this.sealStopped) return;
    if (this.launchesUsed >= this.levelDef.maxLaunches) return;

    // Destroy idle pocket sprite so flying sprite can be created fresh
    if (this.sealSprite) { this.sealSprite.destroy(); this.sealSprite = null; }

    this.sim          = new LiveSimulation(this.buildConfig());
    this.sealStopped  = false;
    this.predGfx.clear();
    this.dashTexts.forEach(t => t.setText('—'));
    this.launchesUsed++;
    this.launchesText.setText(`Launches: ${this.launchesUsed} / ${this.levelDef.maxLaunches}`);
    this.prevTime = this.time.now;
  }

  // ════════════════════════════════════════════
  //  CONFIG
  // ════════════════════════════════════════════
  private buildConfig(): LaunchConfig {
    return {
      launchHeight:     PHYSICS_DEFAULTS.launchHeight,
      launchAngle:      this.launchAngle,
      elasticStiffness: ELASTICS[this.elasticKey].stiffness,
      pullbackDistance: this.pullDist,
      mass:             SEALS[this.sealKey].mass,
      gravity:          this.levelDef.physics.lockedGravity,
      dragCoefficient:  this.levelDef.physics.dragCoefficient ?? 0,
      windSpeedX:       this.levelDef.physics.windSpeedX      ?? 0,
      windSpeedY:       0,
    };
  }

  private refreshStatic(): void {
    const cfg  = this.buildConfig();
    const v0   = computeLaunchSpeed(cfg.elasticStiffness, cfg.pullbackDistance, cfg.mass);
    const mode = selectIntegrationMode(cfg);
    this.v0Text?.setText(`${v0.toFixed(2)} m/s`);
    this.modeText?.setText(mode);
  }

  // ════════════════════════════════════════════
  //  COLLISION DETECTION
  //  Called every frame with the seal's current
  //  physics position (metres).  When a hit is
  //  detected the simulation is stopped so the
  //  seal cannot pass through.
  // ════════════════════════════════════════════
  private checkCollisions(sealX: number, sealY: number): boolean {
    // Seal radius in metres
    const sealR = (this.sealKey === 'speedy' ? 10 : this.sealKey === 'chunky' ? 18 : 14) / SCALE;
    let   hit   = false;

    // ── Orca hits ────────────────────────────
    for (const orc of this.orcas) {
      if (!orc.alive) continue;
      const dist = Math.sqrt((sealX - orc.def.x) ** 2 + (sealY - orc.def.y) ** 2);
      if (dist < orc.def.r + sealR) {
        this.hitOrca(orc);
        hit = true;
      }
    }

    // ── Block hits ───────────────────────────
    for (const blk of this.blocks) {
      if (blk.hp <= 0) continue;
      const { x: bx, y: by, w: bw, h: bh } = blk.def;

      // AABB + radius test
      const nearX = Math.max(bx, Math.min(sealX, bx + bw));
      const nearY = Math.max(by, Math.min(sealY, by + bh));
      const dist  = Math.sqrt((sealX - nearX) ** 2 + (sealY - nearY) ** 2);

      if (dist < sealR) {
        this.hitBlock(blk);
        hit = true;
      }
    }

    // If the seal hit something, stop the simulation here
    if (hit && this.sim && !this.sim.isLanded) {
      this.sealStopped = true;
    }

    return hit;
  }

  private hitOrca(orc: OrcaState): void {
    if (!orc.alive) return;
    orc.alive = false;
    this.drawOrca(orc.gfx, orc.def, false);

    // Swap to dead orca sprite if available
    if (orc.sprite) {
      if (this.textures.exists('orca_dead')) {
        orc.sprite.setTexture('orca_dead');
      } else {
        orc.sprite.destroy();
        orc.sprite = null;
      }
      // Fade out dead sprite
      this.tweens.add({ targets: orc.sprite, alpha: 0, duration: 600, delay: 400,
        onComplete: () => { orc.sprite?.destroy(); orc.sprite = null; } });
    }

    this.orcasKilled++;
    this.orcasText.setText(`Orcas: ${this.orcasKilled} / ${this.levelDef.orcas.length}`);

    const px = SLING_X + orc.def.x * SCALE;
    const py = GROUND_Y - orc.def.y * SCALE;

    // Flash
    orc.hitGfx.fillStyle(0xffffff, 0.9);
    orc.hitGfx.fillCircle(px, py, orc.def.r * SCALE * 1.5);
    this.time.delayedCall(200, () => orc.hitGfx.clear());

    // Pop text
    const pop = this.add.text(px, py - 20, '💥 SPLAT!',
      { fontFamily:'monospace', fontSize:'16px', color:'#ff4444' }
    ).setOrigin(0.5).setDepth(10);
    this.tweens.add({ targets: pop, y: py - 70, alpha: 0, duration: 900,
      onComplete: () => pop.destroy() });

    if (this.orcasKilled >= this.levelDef.orcas.length) {
      this.time.delayedCall(600, () => this.winLevel());
    }
  }

  private hitBlock(blk: BlockState): void {
    if (blk.hp <= 0) return;
    blk.hp--;
    if (blk.hp <= 0) {
      // Block destroyed — animate it falling
      this.animateBlockFall(blk);
    } else {
      // Damaged — redraw with cracks
      this.drawBlock(blk.gfx, blk.def, blk.hp);

      // Brief shake
      const origX = blk.gfx.x;
      this.tweens.add({
        targets: blk.gfx, x: origX + 4, duration: 40,
        yoyo: true, repeat: 2, onComplete: () => { blk.gfx.x = origX; },
      });
    }
  }

  private animateBlockFall(blk: BlockState): void {
    // The block "falls" by translating the graphics downward with rotation
    const px = SLING_X + blk.def.x * SCALE;
    const py = GROUND_Y - (blk.def.y + blk.def.h) * SCALE;

    // Dust puff at impact point
    const puff = this.add.graphics().setDepth(7);
    puff.fillStyle(0xaaaaaa, 0.7);
    puff.fillCircle(px + blk.def.w * SCALE / 2, GROUND_Y, blk.def.w * SCALE * 0.8);
    this.tweens.add({ targets: puff, alpha: 0, scaleX: 2, scaleY: 2, duration: 400,
      onComplete: () => puff.destroy() });

    // Debris pieces
    const numPieces = Math.min(4, Math.ceil(blk.def.w * blk.def.h * 2));
    for (let i = 0; i < numPieces; i++) {
      const piece = this.add.graphics().setDepth(7);
      piece.fillStyle(blk.def.color, 0.9);
      piece.fillRect(0, 0, blk.def.w * SCALE * 0.3, blk.def.h * SCALE * 0.3);
      piece.setPosition(
        px + Phaser.Math.Between(0, blk.def.w * SCALE),
        py + Phaser.Math.Between(0, blk.def.h * SCALE),
      );

      this.tweens.add({
        targets: piece,
        x: piece.x + Phaser.Math.Between(-40, 40),
        y: GROUND_Y + 10,
        angle: Phaser.Math.Between(-180, 180),
        alpha: 0,
        duration: Phaser.Math.Between(400, 700),
        ease: 'Power2',
        onComplete: () => piece.destroy(),
      });
    }

    // Hide original block
    blk.gfx.clear();
  }

  // ════════════════════════════════════════════
  //  WIN / FAIL
  // ════════════════════════════════════════════
  private winLevel(): void {
    if (this.levelComplete) return;
    this.levelComplete = true;

    const stars = this.calcStars();
    const save  = getSaveSystem();
    save.completeLevel(this.levelId, stars, this.launchesUsed * 100);

    // Check achievements and show notifications
    const newly = checkAchievements({
      levelJustCompleted: this.levelId,
      starsJustEarned:    stars,
      sealUsed:           this.sealKey,
      elasticUsed:        this.elasticKey,
      launchesUsed:       this.launchesUsed,
    });
    if (newly.length > 0) this.notifications.show(newly);

    this.showResultScreen(true, stars);
  }

  private checkFail(): void {
    if (this.levelFailed || this.levelComplete) return;
    if (this.launchesUsed >= this.levelDef.maxLaunches && this.orcasKilled < this.levelDef.orcas.length) {
      this.levelFailed = true;
      this.time.delayedCall(500, () => this.showResultScreen(false, 0));
    }
  }

  private calcStars(): number {
    const thresholds = [...this.levelDef.stars].reverse(); // check 3-star first
    for (const t of thresholds) {
      if (this.meetsThreshold(t)) return t.stars;
    }
    return 1;
  }

  private meetsThreshold(t: { type: string; launchesMax?: number }): boolean {
    if (t.type === 'complete') return true;
    if (t.type === 'launches_max') return this.launchesUsed <= (t.launchesMax ?? 999);
    if (t.type === 'all_orcas_one_launch') return this.launchesUsed <= 1 && this.orcasKilled >= this.levelDef.orcas.length;
    return false;
  }

  private showResultScreen(won: boolean, stars: number): void {
    // Centre within the world area only (not the full canvas)
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;

    // Card fits inside world area with margin
    const cardW = Math.min(560, WORLD_W - 40);
    const cardH = 340;

    const container = this.add.container(cx, cy).setDepth(30);

    // Background
    const bg = this.add.rectangle(0, 0, cardW, cardH, 0x03030f, 0.97)
      .setStrokeStyle(3, won ? 0x44ff88 : 0xff4444);

    // Title
    const title = this.add.text(0, -cardH / 2 + 28,
      won ? '🎉  LEVEL COMPLETE!' : '💀  LEVEL FAILED',
      { fontFamily:'monospace', fontSize:'22px', color: won ? '#44ff88' : '#ff4444' }
    ).setOrigin(0.5);

    // Stars
    const starStr = won ? '⭐'.repeat(stars) + '☆'.repeat(3 - stars) : '';
    const starTxt = this.add.text(0, -cardH / 2 + 72, starStr,
      { fontFamily:'monospace', fontSize:'32px', color:'#f5e05b' }
    ).setOrigin(0.5);

    // Info
    const info = this.add.text(0, -cardH / 2 + 128,
      `Launches: ${this.launchesUsed} / ${this.levelDef.maxLaunches}   Orcas: ${this.orcasKilled} / ${this.levelDef.orcas.length}`,
      { fontFamily:'monospace', fontSize:'14px', color:'#aabbcc' }
    ).setOrigin(0.5);

    // Star threshold recap (inside card, left-aligned)
    const threshObjs: Phaser.GameObjects.GameObject[] = [];
    this.levelDef.stars.forEach((st, i) => {
      const met  = won && this.meetsThreshold(st);
      const line = this.add.text(
        -cardW / 2 + 16,
        -cardH / 2 + 164 + i * 20,
        `${'⭐'.repeat(st.stars)}${'☆'.repeat(3 - st.stars)}  ${st.description}`,
        { fontFamily:'monospace', fontSize:'10px', color: met ? '#44ff88' : '#445566' }
      );
      threshObjs.push(line);
    });

    // Buttons — centred at bottom of card
    const btnDefs: { label:string; color:number; cb:()=>void }[] = [];
    if (won && this.levelId < 18) {
      btnDefs.push({ label:'▶ NEXT',   color: 0x44ff88,
        cb: () => this.scene.start(SCENES.GAME, { levelId: this.levelId + 1, destination: this.getNextDestination() }) });
    }
    btnDefs.push({ label:'🔄 RETRY',  color: 0xffaa44,
      cb: () => this.scene.restart({ levelId: this.levelId, destination: this.destination }) });
    btnDefs.push({ label:'📋 LEVELS', color: 0x5bc8f5,
      cb: () => this.scene.start(SCENES.LEVEL_SELECT, { destination: this.destination }) });

    const btnW    = Math.floor((cardW - 32 - (btnDefs.length - 1) * 10) / btnDefs.length);
    const btnY    = cardH / 2 - 36;
    const totalBW = btnDefs.length * btnW + (btnDefs.length - 1) * 10;
    const startBX = -totalBW / 2 + btnW / 2;

    const btnObjs: Phaser.GameObjects.GameObject[] = [];
    btnDefs.forEach((b, i) => {
      const bx  = startBX + i * (btnW + 10);
      const btn = this.add.rectangle(bx, btnY, btnW, 40, 0x0a0a0a)
        .setStrokeStyle(2, b.color).setInteractive({ useHandCursor: true });
      const txt = this.add.text(bx, btnY, b.label,
        { fontFamily:'monospace', fontSize:'13px', color:'#'+b.color.toString(16).padStart(6,'0') }
      ).setOrigin(0.5);
      btn.on('pointerover', () => btn.setFillStyle(b.color, 0.2));
      btn.on('pointerout',  () => btn.setFillStyle(0x0a0a0a));
      btn.on('pointerdown', b.cb);
      btnObjs.push(btn, txt);
    });

    container.add([bg, title, starTxt, info, ...threshObjs, ...btnObjs]);
    container.setAlpha(0);
    this.tweens.add({ targets: container, alpha: 1, duration: 350 });

    if (won && stars > 0) {
      this.time.delayedCall(300, () => {
        this.tweens.add({ targets: starTxt, scaleX: 1.25, scaleY: 1.25,
          duration: 180, yoyo: true, repeat: 2 });
      });
    }
  }

  private getNextDestination(): Destination {
    if (this.levelId < 6)  return 'earth';
    if (this.levelId < 12) return 'moon';
    return 'jupiter';
  }

  // ════════════════════════════════════════════
  //  UPDATE
  // ════════════════════════════════════════════
  update(time: number): void {
    if (!this.sim || (this.sim.isLanded && !this.sealStopped)) return;
    if (this.sealStopped) {
      // Sim stopped by collision — treat as landed
      this.sealGfx.clear();
      this.time.delayedCall(300, () => { this.drawSlingshot(); this.updatePrediction(); });
      this.checkFail();
      this.sealStopped = false;
      this.sim = null;
      return;
    }

    const elapsed = Math.min((time - this.prevTime) / 1000, 0.05);
    this.prevTime = time;

    const state = this.sim.tickElapsed(elapsed);
    const dash  = this.sim.getDashboard();

    const px = SLING_X + state.x * SCALE;
    const py = GROUND_Y - state.y * SCALE;

    // Moving seal — create sprite once on first frame, then just move it
    if (!this.sim.isLanded && !this.sealStopped) {
      const r = this.sealKey === 'speedy' ? 10 : this.sealKey === 'chunky' ? 18 : 14;
      if (!this.sealSprite) {
        // Destroy idle pocket sprite and create flying sprite
        if (this.textures.exists('seals')) {
          this.sealSprite = createSealSprite(this, this.sealKey, 'flying', px, py, r, 6);
        } else {
          this.sealGfx.clear();
          drawSeal(this.sealKey, {
            cx: px, cy: py, r,
            scene: this, gfx: this.sealGfx,
            accTexts: this.accTexts, state: 'flying',
          });
        }
      } else {
        // Subsequent frames — just move it
        this.sealSprite.setPosition(px, py);
        this.sealGfx.clear();
      }
    }

    // Trail — use saved colour
    const savedColor = getSaveSystem().getCustomization()[this.sealKey].baseColor;
    const trailColor = savedColor !== 0x888888 ? savedColor : SEALS[this.sealKey].color;
    this.trailGfx.fillStyle(trailColor, 0.3);
    this.trailGfx.fillCircle(px, py, 2);

    // Dashboard
    this.dashTexts.get('t')    ?.setText(`${dash.time.toFixed(2)} s`);
    this.dashTexts.get('x')    ?.setText(`${dash.posX.toFixed(1)} m`);
    this.dashTexts.get('speed')?.setText(`${dash.speed.toFixed(2)} m/s`);

    // Collision check — may set sealStopped
    this.checkCollisions(state.x, state.y);

    if (this.sim.isLanded) {
      this.sealGfx.clear();
      this.accTexts.forEach(t => t.destroy());
      this.accTexts = [];
      // Show sad sprite briefly at landing position
      if (this.sealSprite) { this.sealSprite.destroy(); this.sealSprite = null; }
      const r = this.sealKey === 'speedy' ? 10 : this.sealKey === 'chunky' ? 18 : 14;
      if (this.textures.exists('seals')) {
        const sadSprite = createSealSprite(this, this.sealKey, 'sad', px, GROUND_Y, r, 6);
        this.time.delayedCall(800, () => sadSprite.destroy());
      }
      this.time.delayedCall(300, () => { this.drawSlingshot(); this.updatePrediction(); });
      this.checkFail();
    }
  }
}
