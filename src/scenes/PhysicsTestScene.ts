// ═══════════════════════════════════════════════════════════════
//  PhysicsTestScene.ts
//
//  A fully interactive physics playground for Phase 3.
//  Accessible from the main menu (temporarily) and at /test.
//
//  Features:
//  ─ Fire seals with configurable physics
//  ─ Live trajectory prediction (dotted line)
//  ─ Live physics dashboard
//  ─ All 6 physics variables adjustable via sliders
//  ─ Automated test runner with on-screen results
//  ─ Camera follows long shots (Moon/Jupiter)
// ═══════════════════════════════════════════════════════════════

import Phaser from 'phaser';
import { SCENES, GAME_WIDTH, GAME_HEIGHT } from '../config/GameConfig';
import { SEALS }    from '../config/SealConfig';
import { ELASTICS } from '../config/ElasticConfig';
import { GRAVITY }  from '../config/PhysicsConstants';
import {
  LiveSimulation,
  computeLaunchSpeed,
  selectIntegrationMode,
} from '../physics/PhysicsEngine';
import {
  predictTrajectory,
  drawTrajectory,
} from '../physics/TrajectoryPredictor';
import { runAllTests } from '../physics/PhysicsTests';
import type { LaunchConfig } from '../physics/PhysicsTypes';
import type { TestReport }   from '../physics/PhysicsTests';

// ── Render constants ────────────────────────────────────────────
const SCALE      = 40;          // pixels per metre
const GROUND_Y   = GAME_HEIGHT - 120;
const ORIGIN_X   = 220;         // slingshot x pixel
const PANEL_W    = 320;         // right-side dashboard width
const PANEL_X    = GAME_WIDTH - PANEL_W - 10;

// ── Gravity options ─────────────────────────────────────────────
const GRAVITY_OPTIONS = [
  { label: 'Earth  9.81',  value: GRAVITY.EARTH   },
  { label: 'Moon   1.62',  value: GRAVITY.MOON    },
  { label: 'Jupiter 24.79', value: GRAVITY.JUPITER },
];

// ── Slider descriptor ───────────────────────────────────────────
interface SliderDef {
  label: string;
  key:   keyof PhysicsState;
  min:   number;
  max:   number;
  step:  number;
  unit:  string;
}

// ── Mutable physics state ────────────────────────────────────────
interface PhysicsState {
  launchHeight:     number;
  pullbackDistance: number;
  gravity:          number;
  mass:             number;
  dragCoefficient:  number;
  windSpeedX:       number;
  elasticStiffness: number;
  launchAngle:      number;
}

const SLIDERS: SliderDef[] = [
  { label: 'Launch Height',    key: 'launchHeight',     min: 1,    max: 15,   step: 0.5,  unit: 'm'    },
  { label: 'Pullback Dist',    key: 'pullbackDistance', min: 0.1,  max: 2.0,  step: 0.05, unit: 'm'    },
  { label: 'Launch Angle',     key: 'launchAngle',      min: 5,    max: 85,   step: 1,    unit: '°'    },
  { label: 'Drag Coefficient', key: 'dragCoefficient',  min: 0,    max: 2.0,  step: 0.05, unit: 'kg/s' },
  { label: 'Wind Speed X',     key: 'windSpeedX',       min: -15,  max: 15,   step: 0.5,  unit: 'm/s'  },
];

export class PhysicsTestScene extends Phaser.Scene {
  // Physics
  private physState!: PhysicsState;
  private sim:        LiveSimulation | null = null;

  // Rendering
  private trajectoryGfx!: Phaser.GameObjects.Graphics;
  private predictionGfx!: Phaser.GameObjects.Graphics;
  private sealSprite!:    Phaser.GameObjects.Arc;

  // Dashboard
  private dashTexts: Map<string, Phaser.GameObjects.Text> = new Map();

  // Test results
  private testReport: TestReport | null = null;
  private testPanel!: Phaser.GameObjects.Container;

  // Slider handles
  private sliderHandles: Map<string, { bar: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text }> = new Map();

  // Gravity cycle index
  private gravityIdx = 0;

  // Seal / elastic selection
  private sealKeys    = ['speedy', 'standard', 'chunky'] as const;
  private elasticKeys = ['soft', 'standard', 'strong', 'super'] as const;
  private sealIdx     = 1;
  private elasticIdx  = 1;

  // Previous frame time for tickElapsed
  private prevTime = 0;

  constructor() {
    super({ key: SCENES.PHYSICS_TEST ?? 'PhysicsTestScene' });
  }

  create(): void {
    this.physState = {
      launchHeight:     5,
      pullbackDistance: 1.0,
      gravity:          GRAVITY.EARTH,
      mass:             SEALS['standard'].mass,
      dragCoefficient:  0,
      windSpeedX:       0,
      elasticStiffness: ELASTICS['standard'].stiffness,
      launchAngle:      45,
    };

    this.createBackground();
    this.createGround();
    this.createSlingshot();
    this.createSealSprite();
    this.createGraphicsLayers();
    this.createControlPanel();
    this.createDashboard();
    this.createLaunchButton();
    this.createTestButton();
    this.createBackButton();

    // Initial trajectory preview
    this.updatePrediction();
  }

  // ── Background ───────────────────────────────
  private createBackground(): void {
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0d1a2a);

    // Sky gradient bands
    for (let i = 0; i < 8; i++) {
      const alpha = 0.03 + i * 0.015;
      const y     = (i / 8) * GROUND_Y;
      this.add.rectangle(GAME_WIDTH / 2, y, GAME_WIDTH, GROUND_Y / 8, 0x1a3a6a, alpha);
    }

    // Title
    this.add.text(GAME_WIDTH / 2 - 100, 14, '🧪 PHYSICS TEST SCENE — Phase 3', {
      fontFamily: 'monospace', fontSize: '16px', color: '#5bc8f5',
    });
  }

  // ── Ground ───────────────────────────────────
  private createGround(): void {
    this.add.rectangle(
      GAME_WIDTH / 2, GROUND_Y + 10,
      GAME_WIDTH, 20, 0x2a5a2a,
    );

    // Ground detail strips
    for (let x = 0; x < GAME_WIDTH; x += 40) {
      this.add.rectangle(x, GROUND_Y + 2, 20, 4, 0x3a7a3a, 0.4);
    }
  }

  // ── Slingshot ────────────────────────────────
  private createSlingshot(): void {
    // Post
    this.add.rectangle(ORIGIN_X, GROUND_Y - 40, 10, 80, 0x8b6914);

    // Fork arms
    const gfx = this.add.graphics();
    gfx.lineStyle(8, 0x8b6914);
    gfx.beginPath();
    gfx.moveTo(ORIGIN_X, GROUND_Y - 70);
    gfx.lineTo(ORIGIN_X - 25, GROUND_Y - 110);
    gfx.strokePath();
    gfx.beginPath();
    gfx.moveTo(ORIGIN_X, GROUND_Y - 70);
    gfx.lineTo(ORIGIN_X + 25, GROUND_Y - 110);
    gfx.strokePath();

    // Elastic (will be redrawn on update)
    this.add.text(ORIGIN_X - 30, GROUND_Y - 130, 'SLING', {
      fontFamily: 'monospace', fontSize: '10px', color: '#8b6914',
    });

    // Ground marker
    this.add.text(ORIGIN_X - 10, GROUND_Y + 18, '◀ 0m', {
      fontFamily: 'monospace', fontSize: '10px', color: '#44aa44',
    });
  }

  // ── Seal sprite (placeholder circle) ─────────
  private createSealSprite(): void {
    this.sealSprite = this.add.circle(ORIGIN_X, GROUND_Y - 110, 14, 0x7ec8a0);
    this.sealSprite.setVisible(false);
  }

  // ── Graphics layers ───────────────────────────
  private createGraphicsLayers(): void {
    this.predictionGfx  = this.add.graphics();
    this.trajectoryGfx  = this.add.graphics();
  }

  // ═══════════════════════════════════════════
  //  CONTROL PANEL (left side)
  // ═══════════════════════════════════════════
  private createControlPanel(): void {
    const panelX = 10;
    const panelW = 190;
    let   y      = 50;

    this.add.rectangle(panelX + panelW / 2, GAME_HEIGHT / 2, panelW, GAME_HEIGHT - 40, 0x05050f, 0.85)
      .setStrokeStyle(1, 0x223344);

    this.add.text(panelX + 8, y, 'PHYSICS CONTROLS', {
      fontFamily: 'monospace', fontSize: '11px', color: '#5bc8f5',
    });
    y += 22;

    // ── Sliders ──────────────────────────────
    for (const def of SLIDERS) {
      this.createSlider(panelX + 8, y, panelW - 16, def);
      y += 54;
    }

    y += 6;
    this.add.rectangle(panelX + panelW / 2, y, panelW - 10, 1, 0x334455);
    y += 10;

    // ── Gravity cycle button ─────────────────
    this.add.text(panelX + 8, y, 'GRAVITY:', {
      fontFamily: 'monospace', fontSize: '11px', color: '#aaaacc',
    });
    y += 16;

    const gravBtn = this.add.rectangle(panelX + panelW / 2, y + 10, panelW - 16, 28, 0x112233)
      .setStrokeStyle(1, 0x5bc8f5)
      .setInteractive({ useHandCursor: true });

    const gravTxt = this.add.text(panelX + panelW / 2, y + 10, GRAVITY_OPTIONS[this.gravityIdx].label, {
      fontFamily: 'monospace', fontSize: '11px', color: '#5bc8f5',
    }).setOrigin(0.5);

    gravBtn.on('pointerdown', () => {
      this.gravityIdx = (this.gravityIdx + 1) % GRAVITY_OPTIONS.length;
      this.physState.gravity = GRAVITY_OPTIONS[this.gravityIdx].value;
      gravTxt.setText(GRAVITY_OPTIONS[this.gravityIdx].label);
      this.updatePrediction();
    });
    y += 36;

    // ── Seal selector ────────────────────────
    this.add.text(panelX + 8, y, 'SEAL:', {
      fontFamily: 'monospace', fontSize: '11px', color: '#aaaacc',
    });
    y += 16;

    this.sealKeys.forEach((key, i) => {
      const seal  = SEALS[key];
      const bx    = panelX + 8 + i * 56;
      const btn   = this.add.rectangle(bx + 24, y + 10, 50, 26, 0x112233)
        .setStrokeStyle(1, i === this.sealIdx ? 0xffffff : 0x334455)
        .setInteractive({ useHandCursor: true });

      this.add.text(bx + 24, y + 10, `${seal.mass}kg`, {
        fontFamily: 'monospace', fontSize: '10px', color: '#ffffff',
      }).setOrigin(0.5);

      btn.on('pointerdown', () => {
        this.sealIdx          = i;
        this.physState.mass   = seal.mass;
        this.sealSprite.setFillStyle(seal.color);
        this.updatePrediction();
        // Update borders
        this.scene.restart(); // lightest way to refresh button states
      });
    });
    y += 36;

    // ── Elastic selector ─────────────────────
    this.add.text(panelX + 8, y, 'ELASTIC:', {
      fontFamily: 'monospace', fontSize: '11px', color: '#aaaacc',
    });
    y += 16;

    this.elasticKeys.forEach((key, i) => {
      const el  = ELASTICS[key];
      const bx  = panelX + 8 + i * 44;
      const btn = this.add.rectangle(bx + 20, y + 10, 40, 26, 0x112233)
        .setStrokeStyle(1, i === this.elasticIdx ? 0xffffff : 0x334455)
        .setInteractive({ useHandCursor: true });

      this.add.text(bx + 20, y + 10, el.name.split(' ')[0], {
        fontFamily: 'monospace', fontSize: '9px', color: '#' + el.color.toString(16).padStart(6, '0'),
      }).setOrigin(0.5);

      btn.on('pointerdown', () => {
        this.elasticIdx               = i;
        this.physState.elasticStiffness = el.stiffness;
        this.updatePrediction();
      });
    });
  }

  // ── Individual slider ─────────────────────────
  private createSlider(x: number, y: number, w: number, def: SliderDef): void {
    this.add.text(x, y, def.label, {
      fontFamily: 'monospace', fontSize: '10px', color: '#aaaacc',
    });

    const valText = this.add.text(x + w, y, '', {
      fontFamily: 'monospace', fontSize: '10px', color: '#5bc8f5',
    }).setOrigin(1, 0);

    const trackY = y + 20;
    const track  = this.add.rectangle(x + w / 2, trackY, w, 4, 0x334455);
    track;

    const frac   = (this.physState[def.key] - def.min) / (def.max - def.min);
    const handleX = x + frac * w;
    const handle = this.add.rectangle(handleX, trackY, 10, 16, 0x5bc8f5)
      .setInteractive({ useHandCursor: true });

    // Value label initial
    const updateLabel = () => {
      valText.setText(`${this.physState[def.key].toFixed(2)}${def.unit}`);
    };
    updateLabel();

    // Drag to change value
    this.input.setDraggable(handle);

    handle.on('drag', (_ptr: Phaser.Input.Pointer, dragX: number) => {
      const clamped  = Phaser.Math.Clamp(dragX, x, x + w);
      const fraction = (clamped - x) / w;
      const steps    = Math.round(fraction * (def.max - def.min) / def.step);
      const value    = def.min + steps * def.step;

      (this.physState as unknown as Record<string, number>)[def.key] = value;
      handle.setX(clamped);
      updateLabel();
      this.updatePrediction();
    });

    this.sliderHandles.set(def.key, { bar: handle, label: valText });
  }

  // ═══════════════════════════════════════════
  //  DASHBOARD (right side)
  // ═══════════════════════════════════════════
  private createDashboard(): void {
    this.add.rectangle(PANEL_X + PANEL_W / 2, GAME_HEIGHT / 2, PANEL_W, GAME_HEIGHT - 40, 0x05050f, 0.85)
      .setStrokeStyle(1, 0x223344);

    this.add.text(PANEL_X + 8, 50, 'PHYSICS DASHBOARD', {
      fontFamily: 'monospace', fontSize: '11px', color: '#f5a05b',
    });

    const rows = [
      ['time',    'Time',         's'      ],
      ['posX',    'Range X',      'm'      ],
      ['posY',    'Height Y',     'm'      ],
      ['velX',    'Velocity X',   'm/s'    ],
      ['velY',    'Velocity Y',   'm/s'    ],
      ['speed',   'Speed |v|',    'm/s'    ],
      ['accelY',  'Accel Y',      'm/s²'  ],
      ['ke',      'Kinetic E',    'J'      ],
      ['ee',      'Elastic E',    'J'      ],
      ['v0',      'Launch Speed', 'm/s'    ],
      ['angle',   'Launch Angle', '°'      ],
      ['mode',    'Mode',         ''       ],
    ];

    rows.forEach(([key, label, unit], i) => {
      const ry = 72 + i * 26;
      this.add.text(PANEL_X + 8, ry, `${label}:`, {
        fontFamily: 'monospace', fontSize: '11px', color: '#7788aa',
      });
      const val = this.add.text(PANEL_X + PANEL_W - 8, ry, `— ${unit}`, {
        fontFamily: 'monospace', fontSize: '11px', color: '#ffffff',
      }).setOrigin(1, 0);
      this.dashTexts.set(key, val);
    });

    // Pre-launch computed values
    this.updateDashboardStatic();
  }

  private updateDashboardStatic(): void {
    const s  = this.physState;
    const v0 = computeLaunchSpeed(s.elasticStiffness, s.pullbackDistance, s.mass);
    const ee = 0.5 * s.elasticStiffness * s.pullbackDistance * s.pullbackDistance;
    const ke = 0.5 * s.mass * v0 * v0;

    const mode = selectIntegrationMode({
      launchHeight:     s.launchHeight,
      launchAngle:      s.launchAngle,
      elasticStiffness: s.elasticStiffness,
      pullbackDistance: s.pullbackDistance,
      mass:             s.mass,
      gravity:          s.gravity,
      dragCoefficient:  s.dragCoefficient,
      windSpeedX:       s.windSpeedX,
      windSpeedY:       0,
    });

    this.dashTexts.get('v0')?.setText(`${v0.toFixed(3)} m/s`);
    this.dashTexts.get('ee')?.setText(`${ee.toFixed(3)} J`);
    this.dashTexts.get('ke')?.setText(`${ke.toFixed(3)} J`);
    this.dashTexts.get('angle')?.setText(`${s.launchAngle.toFixed(1)} °`);
    this.dashTexts.get('mode')?.setText(mode);
  }

  // ── Launch button ─────────────────────────────
  private createLaunchButton(): void {
    const bx = ORIGIN_X + 80;
    const by = GROUND_Y + 60;

    const btn = this.add.rectangle(bx, by, 140, 44, 0x0a1a0a)
      .setStrokeStyle(2, 0x44ff88)
      .setInteractive({ useHandCursor: true });

    const txt = this.add.text(bx, by, '🚀 LAUNCH!', {
      fontFamily: 'monospace', fontSize: '15px', color: '#44ff88',
    }).setOrigin(0.5);

    btn.on('pointerover', () => btn.setFillStyle(0x44ff88, 0.2));
    btn.on('pointerout',  () => btn.setFillStyle(0x0a1a0a));
    btn.on('pointerdown', () => {
      txt.setText('🦭 FLYING!');
      this.launchSeal();
      this.time.delayedCall(300, () => txt.setText('🚀 LAUNCH!'));
    });

    // Spacebar also launches
    this.input.keyboard?.on('keydown-SPACE', () => this.launchSeal());
  }

  // ── Test button ───────────────────────────────
  private createTestButton(): void {
    const bx = ORIGIN_X + 240;
    const by = GROUND_Y + 60;

    const btn = this.add.rectangle(bx, by, 160, 44, 0x0a0a1a)
      .setStrokeStyle(2, 0x5bc8f5)
      .setInteractive({ useHandCursor: true });

    const txt = this.add.text(bx, by, '🧪 RUN TESTS', {
      fontFamily: 'monospace', fontSize: '14px', color: '#5bc8f5',
    }).setOrigin(0.5);

    btn.on('pointerover', () => btn.setFillStyle(0x5bc8f5, 0.15));
    btn.on('pointerout',  () => btn.setFillStyle(0x0a0a1a));
    btn.on('pointerdown', () => {
      txt.setText('⏳ Running...');
      this.time.delayedCall(50, () => {
        this.testReport = runAllTests();
        this.showTestResults();
        txt.setText('🧪 RUN TESTS');
      });
    });
  }

  // ── Back button ───────────────────────────────
  private createBackButton(): void {
    const btn = this.add.text(GAME_WIDTH - 10, 14, '◀ MENU', {
      fontFamily: 'monospace', fontSize: '14px', color: '#5bc8f5',
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    btn.on('pointerdown', () => this.scene.start(SCENES.MAIN_MENU));
  }

  // ═══════════════════════════════════════════
  //  Trajectory prediction
  // ═══════════════════════════════════════════
  private updatePrediction(): void {
    this.predictionGfx.clear();
    this.updateDashboardStatic();

    const cfg = this.buildLaunchConfig();
    const result = predictTrajectory(cfg, {
      originX: ORIGIN_X,
      groundY: GROUND_Y,
      scale:   SCALE,
    }, 150);

    drawTrajectory(this.predictionGfx, result.screenPoints, 0xffffff, 0.35, 2.5, 2);

    // Landing marker
    if (result.raw.landingX > 0) {
      const lx = ORIGIN_X + result.raw.landingX * SCALE;
      if (lx < GAME_WIDTH - PANEL_W - 20) {
        this.predictionGfx.fillStyle(0xffff00, 0.7);
        this.predictionGfx.fillRect(lx - 1, GROUND_Y - 10, 2, 10);
        // Range label
        this.predictionGfx.fillStyle(0xffff00, 0.9);
        this.predictionGfx.fillRect(lx - 20, GROUND_Y + 6, 42, 14);
      }
    }
  }

  // ═══════════════════════════════════════════
  //  Launch
  // ═══════════════════════════════════════════
  private launchSeal(): void {
    const cfg  = this.buildLaunchConfig();
    this.sim   = new LiveSimulation(cfg);
    this.trajectoryGfx.clear();
    this.sealSprite.setVisible(true);
    this.sealSprite.setPosition(ORIGIN_X, GROUND_Y - cfg.launchHeight * SCALE);
    this.prevTime = this.time.now;
  }

  private buildLaunchConfig(): LaunchConfig {
    const s = this.physState;
    return {
      launchHeight:     s.launchHeight,
      launchAngle:      s.launchAngle,
      elasticStiffness: s.elasticStiffness,
      pullbackDistance: s.pullbackDistance,
      mass:             s.mass,
      gravity:          s.gravity,
      dragCoefficient:  s.dragCoefficient,
      windSpeedX:       s.windSpeedX,
      windSpeedY:       0,
    };
  }

  // ═══════════════════════════════════════════
  //  Test results overlay
  // ═══════════════════════════════════════════
  private showTestResults(): void {
    // Remove old panel if it exists
    if (this.testPanel) this.testPanel.destroy();

    if (!this.testReport) return;

    const r     = this.testReport;
    const panW  = 560;
    const panH  = 60 + r.results.length * 28 + 50;
    const panX  = GAME_WIDTH / 2;
    const panY  = GAME_HEIGHT / 2;

    const bg = this.add.rectangle(panX, panY, panW, panH, 0x03030f, 0.95)
      .setStrokeStyle(2, r.allPass ? 0x44ff88 : 0xff4444);

    const title = this.add.text(panX, panY - panH / 2 + 18,
      `Physics Tests — ${r.passed}/${r.total} passed`, {
      fontFamily: 'monospace', fontSize: '14px',
      color: r.allPass ? '#44ff88' : '#ff4444',
    }).setOrigin(0.5);

    const rows: Phaser.GameObjects.Text[] = [];
    r.results.forEach((res, i) => {
      const ry   = panY - panH / 2 + 46 + i * 28;
      const icon = res.passed ? '✅' : '❌';
      const col  = res.passed ? '#aaffcc' : '#ffaaaa';
      const t    = this.add.text(panX - panW / 2 + 12, ry,
        `${icon} ${res.name}`, {
        fontFamily: 'monospace', fontSize: '11px', color: col,
      });
      rows.push(t);
    });

    const closeBtn = this.add.text(panX + panW / 2 - 10, panY - panH / 2 + 10, '✕', {
      fontFamily: 'monospace', fontSize: '16px', color: '#888888',
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true });

    closeBtn.on('pointerdown', () => this.testPanel.destroy());

    this.testPanel = this.add.container(0, 0, [bg, title, ...rows, closeBtn]);
  }

  // ═══════════════════════════════════════════
  //  Update loop
  // ═══════════════════════════════════════════
  update(time: number): void {
    if (!this.sim || this.sim.isLanded) return;

    const elapsed = (time - this.prevTime) / 1000;
    this.prevTime = time;

    // Advance simulation
    const state = this.sim.tickElapsed(elapsed);
    const dash  = this.sim.getDashboard();

    // Move seal sprite
    const px = ORIGIN_X + state.x * SCALE;
    const py = GROUND_Y - state.y * SCALE;
    this.sealSprite.setPosition(px, py);

    // Draw trail
    this.trajectoryGfx.fillStyle(SEALS[this.sealKeys[this.sealIdx]].color, 0.6);
    this.trajectoryGfx.fillCircle(px, py, 3);

    // Update dashboard
    this.dashTexts.get('time')?.setText(`${dash.time.toFixed(3)} s`);
    this.dashTexts.get('posX')?.setText(`${dash.posX.toFixed(2)} m`);
    this.dashTexts.get('posY')?.setText(`${dash.posY.toFixed(2)} m`);
    this.dashTexts.get('velX')?.setText(`${dash.velX.toFixed(3)} m/s`);
    this.dashTexts.get('velY')?.setText(`${dash.velY.toFixed(3)} m/s`);
    this.dashTexts.get('speed')?.setText(`${dash.speed.toFixed(3)} m/s`);
    this.dashTexts.get('accelY')?.setText(`${dash.accelY.toFixed(3)} m/s²`);
    this.dashTexts.get('ke')?.setText(`${dash.kineticEnergy.toFixed(3)} J`);
    this.dashTexts.get('ee')?.setText(`${dash.elasticEnergy.toFixed(3)} J`);

    // On landing: flash and show summary
    if (this.sim.isLanded) {
      this.sealSprite.setVisible(false);
      this.showLandingSummary(dash);
    }
  }

  private showLandingSummary(dash: { posX: number; time: number; speed: number }): void {
    const sx = ORIGIN_X + dash.posX * SCALE;
    const clampedX = Phaser.Math.Clamp(sx, 220, GAME_WIDTH - 340);

    // Landing puff
    this.trajectoryGfx.fillStyle(0xffffff, 0.8);
    this.trajectoryGfx.fillCircle(sx, GROUND_Y, 12);

    // Info label
    const label = this.add.text(clampedX, GROUND_Y - 30,
      `📍 ${dash.posX.toFixed(1)}m  ⏱ ${dash.time.toFixed(2)}s`, {
      fontFamily: 'monospace', fontSize: '12px',
      color: '#ffff88', backgroundColor: '#000000cc',
    }).setOrigin(0.5);

    this.time.delayedCall(4000, () => label.destroy());
  }
}
