// ═══════════════════════════════════════════════════════════════
//  SealLabScene.ts  —  SEAL LAB (Free Play)
//  Fully unrestricted physics sandbox.
//
//  Layout  (1280 × 720)
//  ┌──────────────────────────────┬────────────────────┐
//  │                              │  right panel 320px │
//  │   GAME WORLD  960px wide     │  all 6 controls    │
//  │   slingshot + flight area    │  + dashboard       │
//  │                              │                    │
//  ├──────────────────────────────┴────────────────────┤
//  │   bottom bar 56px: mode switch + action buttons   │
//  └───────────────────────────────────────────────────┘
// ═══════════════════════════════════════════════════════════════

import Phaser from 'phaser';
import { SCENES, GAME_WIDTH, GAME_HEIGHT } from '../config/GameConfig';
import { SEALS }    from '../config/SealConfig';
import { ELASTICS } from '../config/ElasticConfig';
import { GRAVITY, PHYSICS_DEFAULTS, PHYSICS_RANGES } from '../config/PhysicsConstants';
import {
  LiveSimulation,
  computeLaunchSpeed,
  computeElasticEnergy,
  selectIntegrationMode,
} from '../physics/PhysicsEngine';
import { predictTrajectory, drawTrajectory } from '../physics/TrajectoryPredictor';
import { Slider } from '../ui/Slider';
import { drawSeal, drawSealSimple, createSealSprite } from '../ui/SealRenderer';
import { getSaveSystem } from '../systems/SaveSystem';
import { AchievementNotification } from '../ui/AchievementNotification';
import { checkAchievements } from '../systems/AchievementSystem';
import type { LaunchConfig } from '../physics/PhysicsTypes';

// ── Layout ──────────────────────────────────────────────────────
const BOTTOM_H  = 56;
const PANEL_W   = 320;
const WORLD_W   = GAME_WIDTH - PANEL_W;          // 960
const WORLD_H   = GAME_HEIGHT - BOTTOM_H;        // 664
const GROUND_Y  = WORLD_H - 30;                  // 634
const SCALE     = 36;                            // px per metre
const SLING_X   = 150;
const SLING_Y   = GROUND_Y;
const REST_X    = SLING_X;
const REST_Y    = SLING_Y - 100;
const MAX_PULL  = 85;

type SealKey    = 'speedy' | 'standard' | 'chunky';
type ElasticKey = 'soft' | 'standard' | 'strong' | 'super';

const SEAL_KEYS:    SealKey[]    = ['speedy', 'standard', 'chunky'];
const ELASTIC_KEYS: ElasticKey[] = ['soft', 'standard', 'strong', 'super'];
const GRAV_OPTS = [
  { label: 'Earth',   value: GRAVITY.EARTH,   color: 0x4a7c3f },
  { label: 'Moon',    value: GRAVITY.MOON,    color: 0x8c8c8c },
  { label: 'Jupiter', value: GRAVITY.JUPITER, color: 0xcd853f },
];

export class SealLabScene extends Phaser.Scene {

  // ── Physics state ──────────────────────────
  private sealKey:     SealKey    = 'standard';
  private elasticKey:  ElasticKey = 'standard';
  private gravIdx:     number     = 0;
  private launchAngle: number     = 45;
  private pullDist:    number     = PHYSICS_DEFAULTS.pullbackDistance;

  // ── Slingshot drag ─────────────────────────
  private isDragging: boolean = false;
  private pocketX:    number  = REST_X;
  private pocketY:    number  = REST_Y;
  private _restY:     number  = REST_Y;
  private _hitZone!:  Phaser.GameObjects.Rectangle;

  // ── Simulation ─────────────────────────────
  private sim:         LiveSimulation | null = null;
  private prevTime:    number = 0;
  private launchCount: number = 0;

  // ── Graphics ───────────────────────────────
  private skyGfx!:   Phaser.GameObjects.Graphics;
  private slingshotGfx!: Phaser.GameObjects.Graphics;
  private predGfx!:  Phaser.GameObjects.Graphics;
  private trailGfx!: Phaser.GameObjects.Graphics;
  private sealGfx!:  Phaser.GameObjects.Graphics;
  private accTexts:  Phaser.GameObjects.Text[] = [];
  private notifications!: AchievementNotification;
  private sealSprite: Phaser.GameObjects.Image | null = null;

  // ── UI refs ────────────────────────────────
  private sliders:      Map<string, Slider> = new Map();
  private sealBtns:     Phaser.GameObjects.Rectangle[] = [];
  private elasticBtns:  Phaser.GameObjects.Rectangle[] = [];
  private gravBtns:     Phaser.GameObjects.Rectangle[] = [];
  private countText!:   Phaser.GameObjects.Text;
  private dashTexts:    Map<string, Phaser.GameObjects.Text> = new Map();
  private v0Text!:      Phaser.GameObjects.Text;
  private eeText!:      Phaser.GameObjects.Text;
  private modeText!:    Phaser.GameObjects.Text;

  constructor() { super({ key: SCENES.SEAL_LAB }); }

  // ════════════════════════════════════════════
  create(): void {
    this.launchCount   = 0;
    this.sim           = null;
    this.pocketX       = REST_X;
    this.pocketY       = REST_Y;
    this.notifications = new AchievementNotification(this);

    this.buildBackground();
    this.buildGround();
    this.buildGraphicsLayers();
    this.buildSlingshot();
    this.buildPanel();
    this.buildBottomBar();
    this.buildPointerHandlers();
    this.updatePrediction();
  }

  // ════════════════════════════════════════════
  //  BACKGROUND
  // ════════════════════════════════════════════
  private buildBackground(): void {
    // Use real background based on gravity selection
    const bgKeys = ['bg_earth', 'bg_moon', 'bg_jupiter'];
    const bgKey  = bgKeys[this.gravIdx] ?? 'bg_earth';

    if (this.textures.exists(bgKey)) {
      this.skyGfx = this.add.graphics().setDepth(0); // keep ref valid
      this.add.image(WORLD_W / 2, WORLD_H / 2, bgKey)
        .setDisplaySize(WORLD_W, WORLD_H).setDepth(0);
    } else {
      this.skyGfx = this.add.graphics().setDepth(0);
      this.drawSky();
    }
  }

  private drawSky(): void {
    this.skyGfx.clear();
    const tops    = [0x87ceeb, 0x05051a, 0x1a0d05];
    const bottoms = [0xd4f1f9, 0x0a0a2e, 0x3a1a05];
    const top    = tops[this.gravIdx];
    const bottom = bottoms[this.gravIdx];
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
    if (this.gravIdx > 0) {
      for (let i = 0; i < 60; i++) {
        this.skyGfx.fillStyle(0xffffff, Phaser.Math.FloatBetween(0.3, 1));
        this.skyGfx.fillRect(
          Phaser.Math.Between(0, WORLD_W),
          Phaser.Math.Between(0, GROUND_Y - 50),
          2, 2,
        );
      }
    }
  }

  // ════════════════════════════════════════════
  //  GROUND
  // ════════════════════════════════════════════
  private buildGround(): void {
    this.add.rectangle(WORLD_W / 2, GROUND_Y + 12, WORLD_W, 24, 0x2a5a1a).setDepth(2);
    this.add.rectangle(WORLD_W / 2, WORLD_H - 15,  WORLD_W, BOTTOM_H, 0x1a3a0a).setDepth(2);

    // Distance markers
    for (let m = 5; m <= 55; m += 5) {
      const px = SLING_X + m * SCALE;
      if (px >= WORLD_W - 5) break;
      const major = m % 10 === 0;
      this.add.rectangle(px, GROUND_Y + 4, 2, major ? 14 : 8, 0x44aa44, 0.7).setDepth(3);
      if (major) {
        this.add.text(px, GROUND_Y + 20, `${m}m`, {
          fontFamily: 'monospace', fontSize: '10px', color: '#44aa44',
        }).setOrigin(0.5, 0).setDepth(3);
      }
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
  //  SLINGSHOT DRAWING
  // ════════════════════════════════════════════
  private buildSlingshot(): void {
    this.drawSlingshot();
  }

  private drawSlingshot(): void {
    const g = this.slingshotGfx;
    g.clear();

    // Height from slider (metres → pixels)
    const heightM  = this.sliders.get('height')?.value ?? PHYSICS_DEFAULTS.launchHeight;
    const heightPx = heightM * SCALE;   // how high the pocket sits above ground

    // Derived positions (all depend on height)
    const postTop  = SLING_Y - heightPx - 10;        // top of the Y fork junction
    const forkLx   = SLING_X - 20;
    const forkRx   = SLING_X + 20;
    const forkLy   = postTop - 10;                    // left fork tip
    const forkRy   = postTop - 10;                    // right fork tip
    const pocketRestY = postTop - 10;                 // where pocket sits at rest

    // Update _restY so applyDrag uses the correct height
    this._restY = pocketRestY;

    // Post (from ground up to fork junction)
    g.fillStyle(0x8b6914);
    g.fillRect(SLING_X - 5, postTop, 10, SLING_Y - postTop);

    // Fork arms
    g.lineStyle(9, 0x8b6914);
    g.beginPath(); g.moveTo(SLING_X, postTop + 5); g.lineTo(forkLx, forkLy); g.strokePath();
    g.beginPath(); g.moveTo(SLING_X, postTop + 5); g.lineTo(forkRx, forkRy); g.strokePath();

    // Fork tips
    g.fillStyle(0xaa8822);
    g.fillCircle(forkLx, forkLy, 7);
    g.fillCircle(forkRx, forkRy, 7);

    // Pocket position: use dragged position if dragging, else rest
    const pocketY = this.isDragging ? this.pocketY : pocketRestY;
    const pocketX = this.isDragging ? this.pocketX : SLING_X;

    // Keep REST_Y in sync for drag calculations
    // (already set above — this line intentionally left blank)

    // Move hit zone to follow the fork height
    if (this._hitZone) this._hitZone.setPosition(SLING_X, pocketRestY);

    // Elastic bands
    const ec = ELASTICS[this.elasticKey].color;
    g.lineStyle(4, ec);
    g.beginPath(); g.moveTo(forkLx, forkLy); g.lineTo(pocketX, pocketY); g.strokePath();
    g.beginPath(); g.moveTo(forkRx, forkRy); g.lineTo(pocketX, pocketY); g.strokePath();

    // Seal in pocket (when not flying)
    if (!this.sim || this.sim.isLanded) {
      const r = this.sealRadius();
      if (this.sealSprite) { this.sealSprite.destroy(); this.sealSprite = null; }
      this.sealSprite = drawSealSimple(this.sealKey, g, pocketX, pocketY, r, this, 5);
    }
  }

  private sealRadius(): number {
    return this.sealKey === 'speedy' ? 10 : this.sealKey === 'chunky' ? 18 : 14;
  }

  // ════════════════════════════════════════════
  //  POINTER HANDLERS  (slingshot drag)
  // ════════════════════════════════════════════
  private buildPointerHandlers(): void {
    // Hit zone around the slingshot pocket
    this._hitZone = this.add.rectangle(REST_X, REST_Y, 120, 120, 0x000000, 0)
      .setInteractive({ useHandCursor: true })
      .setDepth(10);

    this._hitZone.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      if (this.sim && !this.sim.isLanded) return;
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
    const restY = this._restY;  // tracks current fork height

    // Vector from pocket rest to pointer
    const dx  = ptrX - restX;
    const dy  = ptrY - restY;

    // Only allow pulling LEFT and DOWNWARD from rest
    const clampedDX = Math.min(dx, 0);
    const clampedDY = Math.max(dy, 0);

    const len = Math.sqrt(clampedDX * clampedDX + clampedDY * clampedDY);
    if (len < 2) return;

    const capped = Math.min(len, MAX_PULL);
    const ux     = (clampedDX / len) * capped;
    const uy     = (clampedDY / len) * capped;

    this.pocketX = restX + ux;
    this.pocketY = restY + uy;

    this.pullDist = Math.max((capped / MAX_PULL) * PHYSICS_RANGES.pullbackDistance.max, 0.05);

    // ── Step 5: launch angle ─────────────────────────────────────
    // The seal fires OPPOSITE to the pull direction.
    // Pull direction in screen space: (ux, uy) where ux ≤ 0, uy ≥ 0
    // Launch direction in screen space: (-ux, -uy) = rightward and UPWARD
    //
    // Physics angle = degrees above horizontal (0° = flat right, 90° = straight up)
    // Screen y is inverted so "up in screen" = negative dy.
    // launch screen direction: launchScreenX = -ux (positive = right)
    //                          launchScreenY = -uy (negative = up in screen)
    // Physics angle: atan2(upward component, rightward component)
    //              = atan2(-launchScreenY, launchScreenX)
    //              = atan2(uy, -ux)
    //   where uy ≥ 0 (upward) and -ux ≥ 0 (rightward) → angle 0°–90° ✓
    const launchRad = Math.atan2(uy, -ux);
    this.launchAngle = Phaser.Math.Clamp(Phaser.Math.RadToDeg(launchRad), 5, 85);

    // ── Step 6: sync pullback slider ─────────────────────────────
    this.sliders.get('pullback')?.setValue(parseFloat(this.pullDist.toFixed(2)), true);

    this.drawSlingshot();
    this.updatePrediction();
  }

  // ════════════════════════════════════════════
  //  CONTROL PANEL  (right side, 320px wide)
  //  Compact layout to fit 664px height
  // ════════════════════════════════════════════
  private buildPanel(): void {
    const PX  = WORLD_W + 8;          // content left edge
    const PW  = PANEL_W - 16;         // content width
    const PCX = WORLD_W + PANEL_W / 2;
    const D   = 14;                   // base depth for all panel elements

    // Panel background
    this.add.rectangle(WORLD_W + PANEL_W / 2, WORLD_H / 2, PANEL_W, WORLD_H, 0x07071a)
      .setStrokeStyle(1, 0x1a2a3a).setDepth(8);

    // Header
    this.add.text(PCX, 8,  'SEAL LAB', { fontFamily:'monospace', fontSize:'14px', color:'#5bc8f5' }).setOrigin(0.5).setDepth(D);
    this.add.text(PCX, 24, 'FREE PLAY',{ fontFamily:'monospace', fontSize:'9px',  color:'#334466' }).setOrigin(0.5).setDepth(D);
    this.add.rectangle(PCX, 36, PW, 1, 0x1a3a5a).setDepth(D);

    let y = 44;
    const SW = PW;  // slider width

    // ── ROW: Seal selector ──────────────────
    this.panelLabel(PX, y, '① SEAL', 0x5bc8f5, D);
    y += 15;
    this.buildSealSelector(PX, y, PW, D);
    y += 38;

    // ── ROW: Elastic selector ───────────────
    this.panelLabel(PX, y, '② ELASTIC', 0xf5a05b, D);
    y += 15;
    this.buildElasticSelector(PX, y, PW, D);
    y += 38;

    this.add.rectangle(PCX, y + 2, PW, 1, 0x1a2a3a).setDepth(D);
    y += 10;

    // ── Slider: Launch Height ───────────────
    this.panelLabel(PX, y, '③ LAUNCH HEIGHT', 0xa0f55b, D);
    y += 14;
    const hs = new Slider(this, PX, y + 10, {
      label:'Height', unit:'m',
      min: PHYSICS_RANGES.launchHeight.min,
      max: PHYSICS_RANGES.launchHeight.max,
      value: PHYSICS_DEFAULTS.launchHeight,
      step: 0.5, width: SW, handleColor: 0xa0f55b,
    });
    hs.onChange = () => { this.drawSlingshot(); this.updatePrediction(); };
    this.sliders.set('height', hs);
    y += 36;

    // ── Slider: Pullback distance ───────────
    this.panelLabel(PX, y, '④ PULLBACK', 0xf55bc8, D);
    y += 14;
    const ps = new Slider(this, PX, y + 10, {
      label:'Pullback', unit:'m',
      min: PHYSICS_RANGES.pullbackDistance.min,
      max: PHYSICS_RANGES.pullbackDistance.max,
      value: PHYSICS_DEFAULTS.pullbackDistance,
      step: 0.05, width: SW, handleColor: 0xf55bc8,
    });
    ps.onChange = () => { if (!this.isDragging) this.updatePrediction(); };
    this.sliders.set('pullback', ps);
    y += 36;

    // ── ROW: Gravity ────────────────────────
    this.panelLabel(PX, y, '⑤ GRAVITY', 0xf5e05b, D);
    y += 15;
    this.buildGravSelector(PX, y, PW, D);
    y += 38;

    // ── Slider: Drag ────────────────────────
    this.panelLabel(PX, y, '⑥a AIR RESISTANCE', 0xff8844, D);
    y += 14;
    const ds = new Slider(this, PX, y + 10, {
      label:'Drag', unit:'kg/s',
      min: PHYSICS_RANGES.dragCoefficient.min,
      max: PHYSICS_RANGES.dragCoefficient.max,
      value: PHYSICS_DEFAULTS.dragCoefficient,
      step: 0.05, width: SW, handleColor: 0xff8844,
    });
    ds.onChange = () => this.updatePrediction();
    this.sliders.set('drag', ds);
    y += 36;

    // ── Slider: Wind ────────────────────────
    this.panelLabel(PX, y, '⑥b WIND SPEED', 0xffcc44, D);
    y += 14;
    const ws = new Slider(this, PX, y + 10, {
      label:'Wind X', unit:'m/s',
      min: PHYSICS_RANGES.windSpeed.min,
      max: PHYSICS_RANGES.windSpeed.max,
      value: PHYSICS_DEFAULTS.windSpeed,
      step: 0.5, width: SW, handleColor: 0xffcc44,
    });
    ws.onChange = () => this.updatePrediction();
    this.sliders.set('wind', ws);
    y += 36;

    this.add.rectangle(PCX, y + 2, PW, 1, 0x1a2a3a).setDepth(D);
    y += 8;

    // ── Live readouts ───────────────────────
    this.modeText = this.dashRow(PX, PCX, PW, y, 'Mode', 'analytic', D); y += 18;
    this.v0Text   = this.dashRow(PX, PCX, PW, y, 'v₀',   '— m/s',   D); y += 18;
    this.eeText   = this.dashRow(PX, PCX, PW, y, 'E',    '— J',      D); y += 18;

    this.add.text(PX, y, 'IN FLIGHT', { fontFamily:'monospace', fontSize:'9px', color:'#334466' }).setDepth(D);
    y += 14;
    this.dashTexts.set('t',     this.dashRow(PX, PCX, PW, y, 'Time',   '—', D)); y += 17;
    this.dashTexts.set('x',     this.dashRow(PX, PCX, PW, y, 'Range',  '—', D)); y += 17;
    this.dashTexts.set('y',     this.dashRow(PX, PCX, PW, y, 'Height', '—', D)); y += 17;
    this.dashTexts.set('speed', this.dashRow(PX, PCX, PW, y, 'Speed',  '—', D)); y += 17;
    this.dashTexts.set('vy',    this.dashRow(PX, PCX, PW, y, 'Vel Y',  '—', D)); y += 17;
    this.dashTexts.set('ke',    this.dashRow(PX, PCX, PW, y, 'KE',     '—', D)); y += 17;

    this.add.rectangle(PCX, y + 2, PW, 1, 0x1a2a3a).setDepth(D);
    y += 8;
    this.countText = this.add.text(PCX, y, 'Launches: 0', {
      fontFamily:'monospace', fontSize:'11px', color:'#334466',
    }).setOrigin(0.5).setDepth(D);

    this.refreshStatic();
  }

  private panelLabel(x: number, y: number, label: string, color: number, depth: number): void {
    this.add.text(x, y, label, { fontFamily:'monospace', fontSize:'10px',
      color: '#' + color.toString(16).padStart(6,'0') }).setDepth(depth);
  }

  private dashRow(
    px: number, pcx: number, pw: number,
    y: number, label: string, initial: string, depth: number,
  ): Phaser.GameObjects.Text {
    this.add.text(px, y, `${label}:`, {
      fontFamily:'monospace', fontSize:'11px', color:'#445566',
    }).setDepth(depth);
    return this.add.text(pcx + pw / 2, y, initial, {
      fontFamily:'monospace', fontSize:'11px', color:'#aabbcc',
    }).setOrigin(1, 0).setDepth(depth);
  }

  // ── Selector builders ─────────────────────

  private buildSealSelector(x: number, y: number, pw: number, D: number): void {
    const bw = Math.floor((pw - 8) / 3);
    SEAL_KEYS.forEach((key, i) => {
      const seal = SEALS[key];
      const bx   = x + i * (bw + 4) + bw / 2;
      const by   = y + 17;
      const btn  = this.add.rectangle(bx, by, bw, 32, 0x0a1020)
        .setStrokeStyle(2, i === 1 ? seal.color : 0x334455)
        .setInteractive({ useHandCursor: true }).setDepth(D);
      this.add.text(bx, by - 5, `${seal.mass}kg`,
        { fontFamily:'monospace', fontSize:'11px', color:'#'+seal.color.toString(16).padStart(6,'0') }
      ).setOrigin(0.5).setDepth(D + 1);
      this.add.text(bx, by + 7, seal.name.split(' ')[0],
        { fontFamily:'monospace', fontSize:'9px', color:'#667788' }
      ).setOrigin(0.5).setDepth(D + 1);

      btn.on('pointerover', () => btn.setFillStyle(seal.color, 0.15));
      btn.on('pointerout',  () => btn.setFillStyle(0x0a1020));
      btn.on('pointerdown', () => {
        this.sealKey = key;
        this.sealBtns.forEach((b, j) => b.setStrokeStyle(2, j === i ? SEALS[SEAL_KEYS[j]].color : 0x334455));
        this.drawSlingshot();
        this.updatePrediction();
        this.refreshStatic();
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
      const btn = this.add.rectangle(bx, by, bw, 32, 0x0a1020)
        .setStrokeStyle(2, i === 1 ? el.color : 0x334455)
        .setInteractive({ useHandCursor: true }).setDepth(D);
      this.add.text(bx, by - 5, el.name.split(' ')[0],
        { fontFamily:'monospace', fontSize:'10px', color:'#'+el.color.toString(16).padStart(6,'0') }
      ).setOrigin(0.5).setDepth(D + 1);
      this.add.text(bx, by + 7, `k=${el.stiffness}`,
        { fontFamily:'monospace', fontSize:'9px', color:'#445566' }
      ).setOrigin(0.5).setDepth(D + 1);

      btn.on('pointerover', () => btn.setFillStyle(el.color, 0.15));
      btn.on('pointerout',  () => btn.setFillStyle(0x0a1020));
      btn.on('pointerdown', () => {
        this.elasticKey = key;
        this.elasticBtns.forEach((b, j) => b.setStrokeStyle(2, j === i ? ELASTICS[ELASTIC_KEYS[j]].color : 0x334455));
        this.drawSlingshot();
        this.updatePrediction();
        this.refreshStatic();
      });
      this.elasticBtns.push(btn);
    });
  }

  private buildGravSelector(x: number, y: number, pw: number, D: number): void {
    const bw = Math.floor((pw - 8) / 3);
    GRAV_OPTS.forEach((opt, i) => {
      const bx  = x + i * (bw + 4) + bw / 2;
      const by  = y + 17;
      const btn = this.add.rectangle(bx, by, bw, 32, 0x0a1020)
        .setStrokeStyle(2, i === 0 ? opt.color : 0x334455)
        .setInteractive({ useHandCursor: true }).setDepth(D);
      this.add.text(bx, by - 5, opt.label,
        { fontFamily:'monospace', fontSize:'10px', color:'#'+opt.color.toString(16).padStart(6,'0') }
      ).setOrigin(0.5).setDepth(D + 1);
      this.add.text(bx, by + 7, `${opt.value}`,
        { fontFamily:'monospace', fontSize:'9px', color:'#445566' }
      ).setOrigin(0.5).setDepth(D + 1);

      btn.on('pointerover', () => btn.setFillStyle(opt.color, 0.15));
      btn.on('pointerout',  () => btn.setFillStyle(0x0a1020));
      btn.on('pointerdown', () => {
        this.gravIdx = i;
        this.gravBtns.forEach((b, j) => b.setStrokeStyle(2, j === i ? GRAV_OPTS[j].color : 0x334455));
        this.drawSky();
        this.updatePrediction();
        this.refreshStatic();
      });
      this.gravBtns.push(btn);
    });
  }

  // ════════════════════════════════════════════
  //  BOTTOM BAR
  // ════════════════════════════════════════════
  private buildBottomBar(): void {
    const BY = WORLD_H + BOTTOM_H / 2;  // vertical centre of bar
    const D  = 12;

    // Bar background
    this.add.rectangle(GAME_WIDTH / 2, BY, GAME_WIDTH, BOTTOM_H, 0x05050f)
      .setStrokeStyle(1, 0x1a2a3a).setDepth(D);

    const buttons: { label: string; x: number; color: number; cb: () => void }[] = [
      { label: '🧪 SEAL LAB',   x: 90,   color: 0x5bc8f5, cb: () => {} },
      { label: '🌍 SEAL QUEST', x: 240,  color: 0xf5a05b, cb: () => this.scene.start(SCENES.MISSION_CONTROL) },
      { label: '🚀 LAUNCH',     x: 410,  color: 0x44ff88, cb: () => this.launchSeal() },
      { label: '🔄 RESET',      x: 560,  color: 0xffaa44, cb: () => this.scene.restart() },
      { label: '🗑 CLEAR',      x: 700,  color: 0xff5555, cb: () => this.trailGfx.clear() },
      { label: '◀ MENU',        x: 870,  color: 0x888888, cb: () => this.scene.start(SCENES.MAIN_MENU) },
    ];

    buttons.forEach((b, i) => {
      const active = i === 0; // Seal Lab is current
      const bg = this.add.rectangle(b.x, BY, 140, 36, active ? 0x0a1a2a : 0x0a0a0a)
        .setStrokeStyle(2, active ? b.color : 0x334455)
        .setInteractive({ useHandCursor: !active }).setDepth(D);
      this.add.text(b.x, BY, b.label, {
        fontFamily:'monospace', fontSize:'13px',
        color: active ? '#' + b.color.toString(16).padStart(6,'0') : '#556677',
      }).setOrigin(0.5).setDepth(D + 1);

      if (!active) {
        bg.on('pointerover', () => bg.setStrokeStyle(2, b.color));
        bg.on('pointerout',  () => bg.setStrokeStyle(2, 0x334455));
        bg.on('pointerdown', b.cb);
      }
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

    // Landing marker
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
    if (this.sim && !this.sim.isLanded) return;
    // Destroy idle pocket sprite so flying sprite is created fresh
    if (this.sealSprite) { this.sealSprite.destroy(); this.sealSprite = null; }
    this.sim      = new LiveSimulation(this.buildConfig());
    this.predGfx.clear();
    this.dashClear();
    this.launchCount++;
    this.countText.setText(`Launches: ${this.launchCount}`);
    this.prevTime = this.time.now;

    // Check "Trigger Happy" achievement (10 lab launches)
    const newly = checkAchievements({ labLaunchCount: this.launchCount });
    if (newly.length > 0) this.notifications.show(newly);
  }

  // ════════════════════════════════════════════
  //  CONFIG BUILDER
  // ════════════════════════════════════════════
  private buildConfig(): LaunchConfig {
    return {
      launchHeight:     this.sliders.get('height')?.value  ?? PHYSICS_DEFAULTS.launchHeight,
      launchAngle:      this.launchAngle,
      elasticStiffness: ELASTICS[this.elasticKey].stiffness,
      pullbackDistance: this.sliders.get('pullback')?.value ?? this.pullDist,
      mass:             SEALS[this.sealKey].mass,
      gravity:          GRAV_OPTS[this.gravIdx].value,
      dragCoefficient:  this.sliders.get('drag')?.value    ?? PHYSICS_DEFAULTS.dragCoefficient,
      windSpeedX:       this.sliders.get('wind')?.value    ?? PHYSICS_DEFAULTS.windSpeed,
      windSpeedY:       0,
    };
  }

  // ════════════════════════════════════════════
  //  HELPERS
  // ════════════════════════════════════════════
  private refreshStatic(): void {
    const cfg  = this.buildConfig();
    const v0   = computeLaunchSpeed(cfg.elasticStiffness, cfg.pullbackDistance, cfg.mass);
    const ee   = computeElasticEnergy(cfg.elasticStiffness, cfg.pullbackDistance);
    const mode = selectIntegrationMode(cfg);
    this.v0Text?.setText(`${v0.toFixed(2)} m/s`);
    this.eeText?.setText(`${ee.toFixed(2)} J`);
    this.modeText?.setText(mode);
  }

  private dashClear(): void {
    this.dashTexts.forEach(t => t.setText('—'));
  }

  // ════════════════════════════════════════════
  //  UPDATE
  // ════════════════════════════════════════════
  update(time: number): void {
    if (!this.sim || this.sim.isLanded) return;

    const elapsed = Math.min((time - this.prevTime) / 1000, 0.05);
    this.prevTime = time;

    const state = this.sim.tickElapsed(elapsed);
    const dash  = this.sim.getDashboard();

    const px = SLING_X + state.x * SCALE;
    const py = GROUND_Y - state.y * SCALE;

    // Moving seal — create sprite once, then just move it
    this.sealGfx.clear();
    if (!this.sim.isLanded) {
      const r = this.sealRadius();
      if (!this.sealSprite) {
        if (this.textures.exists('seals')) {
          this.sealSprite = createSealSprite(this, this.sealKey, 'flying', px, py, r, 6);
        } else {
          drawSeal(this.sealKey, {
            cx: px, cy: py, r,
            scene: this, gfx: this.sealGfx,
            accTexts: this.accTexts, state: 'flying',
          });
        }
      } else {
        this.sealSprite.setPosition(px, py);
      }
    }

    // Trail — use saved colour
    const savedColor = getSaveSystem().getCustomization()[this.sealKey].baseColor;
    const trailColor = savedColor !== 0x888888 ? savedColor : SEALS[this.sealKey].color;
    this.trailGfx.fillStyle(trailColor, 0.4);
    this.trailGfx.fillCircle(px, py, 2.5);

    // Dashboard
    this.dashTexts.get('t')    ?.setText(`${dash.time.toFixed(2)} s`);
    this.dashTexts.get('x')    ?.setText(`${dash.posX.toFixed(1)} m`);
    this.dashTexts.get('y')    ?.setText(`${dash.posY.toFixed(1)} m`);
    this.dashTexts.get('speed')?.setText(`${dash.speed.toFixed(2)} m/s`);
    this.dashTexts.get('vy')   ?.setText(`${dash.velY.toFixed(2)} m/s`);
    this.dashTexts.get('ke')   ?.setText(`${dash.kineticEnergy.toFixed(1)} J`);

    if (this.sim.isLanded) {
      this.sealGfx.clear();
      this.accTexts.forEach(t => t.destroy());
      this.accTexts = [];
      if (this.sealSprite) { this.sealSprite.destroy(); this.sealSprite = null; }
      this.onLanded(state.x);
    }
  }

  private onLanded(rangeM: number): void {
    const lx = Phaser.Math.Clamp(SLING_X + rangeM * SCALE, 60, WORLD_W - 60);
    this.trailGfx.fillStyle(0xffffff, 0.9);
    this.trailGfx.fillCircle(SLING_X + rangeM * SCALE, GROUND_Y, 10);

    const label = this.add.text(lx, GROUND_Y - 30,
      `📍 ${rangeM.toFixed(1)} m`, {
      fontFamily:'monospace', fontSize:'13px',
      color:'#ffff88', backgroundColor:'#000000cc',
      padding:{ x:4, y:2 },
    }).setOrigin(0.5).setDepth(7);

    this.time.delayedCall(3500, () => label.destroy());
    this.time.delayedCall(300, () => { this.drawSlingshot(); this.updatePrediction(); });
  }
}
