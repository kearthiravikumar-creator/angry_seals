// ═══════════════════════════════════════════════════════════════
//  ScienceScene.ts  —  THE SCIENCE OF ANGRY SEALS
//
//  Six interactive physics sections + a summary.
//  All equations match the actual PhysicsEngine calculations.
//
//  Layout (1280 × 720):
//  ┌────────────────────────────────────────────────────────┐
//  │  HEADER  60px                                          │
//  ├────────────────────────────────────────────────────────┤
//  │  TAB BAR  48px   (7 tabs: 6 topics + summary)         │
//  ├──────────────────────────┬─────────────────────────────┤
//  │  EXPLANATION  580px      │  LIVE DEMO  700px           │
//  │  text + equation         │  mini canvas + slider(s)    │
//  └──────────────────────────┴─────────────────────────────┘
// ═══════════════════════════════════════════════════════════════

import Phaser from 'phaser';
import { SCENES, GAME_WIDTH, GAME_HEIGHT } from '../config/GameConfig';
import { computeTrajectory, computeLaunchSpeed, computeElasticEnergy } from '../physics/PhysicsEngine';
import { GRAVITY } from '../config/PhysicsConstants';
import type { LaunchConfig } from '../physics/PhysicsTypes';

// ── Layout ──────────────────────────────────────────────────────
const HEADER_H  = 60;
const TAB_H     = 48;
const BODY_Y    = HEADER_H + TAB_H;
const BODY_H    = GAME_HEIGHT - BODY_Y;
const SPLIT_X   = 540;           // explanation | demo divider
const DEMO_X    = SPLIT_X;       // demo area starts here
const DEMO_W    = GAME_WIDTH - SPLIT_X;
const DEMO_CX   = SPLIT_X + DEMO_W / 2;

// Max slider width — leaves room for the value label on the right
const SLIDER_W       = GAME_WIDTH - DEMO_X - 20 - 10;  // full available width, label handled internally
const DEMO_GROUND_Y  = BODY_Y + BODY_H - 120;  // leave 120px below ground for sliders
const DEMO_ORIGIN_X  = SPLIT_X + 80;
const DEMO_SCALE     = 18;       // px per metre (smaller than game)

// ── Tab definitions ─────────────────────────────────────────────
interface TabDef {
  id:    string;
  label: string;
  emoji: string;
  color: number;
}

const TABS: TabDef[] = [
  { id:'height',   label:'HEIGHT',    emoji:'📏', color:0xa0f55b },
  { id:'pullback', label:'PULLBACK',  emoji:'🏹', color:0xf55bc8 },
  { id:'gravity',  label:'GRAVITY',   emoji:'🌍', color:0xf5e05b },
  { id:'mass',     label:'MASS',      emoji:'⚖️',  color:0x5bc8f5 },
  { id:'wind',     label:'WIND/DRAG', emoji:'💨', color:0xff8844 },
  { id:'elastic',  label:'ELASTIC',   emoji:'🪢', color:0xffcc44 },
  { id:'summary',  label:'SUMMARY',   emoji:'📚', color:0xffffff },
];

// ── Base launch config used by all demos ────────────────────────
const BASE_CFG: LaunchConfig = {
  launchHeight:     5,
  launchAngle:      45,
  elasticStiffness: 150,
  pullbackDistance: 1.0,
  mass:             6,
  gravity:          GRAVITY.EARTH,
  dragCoefficient:  0,
  windSpeedX:       0,
  windSpeedY:       0,
};

export class ScienceScene extends Phaser.Scene {

  private activeTab:   string = 'height';
  private tabBtns:     Phaser.GameObjects.Rectangle[] = [];
  private tabTxts:     Phaser.GameObjects.Text[]      = [];
  private contentObjs: Phaser.GameObjects.GameObject[] = [];
  private liveGfx!:    Phaser.GameObjects.Graphics;  // cleared on each slider move
  private slingshotGfx!: Phaser.GameObjects.Graphics; // cleared when height changes

  // Per-section slider values
  private sliderValues: Record<string, number> = {
    height:   5,
    pullback: 1.0,
    gravIdx:  0,
    mass:     6,
    drag:     0,
    wind:     0,
    stiffness:150,
    angle:    45,
  };

  constructor() { super({ key: SCENES.SCIENCE }); }

  // ════════════════════════════════════════════
  create(): void {
    try {
      this.buildBackground();
      this.buildHeader();
      this.buildTabBar();
      this.showTab(this.activeTab);
    } catch(e) {
      console.error('[ScienceScene] create() crashed:', e);
      this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2,
        `Science scene error:\n${e instanceof Error ? e.message : String(e)}`, {
        fontFamily:'monospace', fontSize:'14px', color:'#ff4444',
        wordWrap:{ width: 800 }, align:'center',
      }).setOrigin(0.5);
    }
  }

  // ════════════════════════════════════════════
  //  BACKGROUND
  // ════════════════════════════════════════════
  private buildBackground(): void {
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x08050e);
    // Subtle grid lines on demo area
    const gfx = this.add.graphics().setAlpha(0.06);
    gfx.lineStyle(1, 0xffffff);
    for (let x = DEMO_X; x < GAME_WIDTH; x += 40) {
      gfx.beginPath(); gfx.moveTo(x, BODY_Y); gfx.lineTo(x, GAME_HEIGHT); gfx.strokePath();
    }
    for (let y = BODY_Y; y < GAME_HEIGHT; y += 40) {
      gfx.beginPath(); gfx.moveTo(DEMO_X, y); gfx.lineTo(GAME_WIDTH, y); gfx.strokePath();
    }
  }

  // ════════════════════════════════════════════
  //  HEADER
  // ════════════════════════════════════════════
  private buildHeader(): void {
    this.add.rectangle(GAME_WIDTH / 2, HEADER_H / 2, GAME_WIDTH, HEADER_H, 0x0d0a1a)
      .setStrokeStyle(2, 0xa0f55b);

    this.add.text(GAME_WIDTH / 2, HEADER_H / 2, '🔬  THE SCIENCE OF ANGRY SEALS', {
      fontFamily:'monospace', fontSize:'20px', color:'#a0f55b',
    }).setOrigin(0.5);

    // Back button
    const back = this.add.text(16, HEADER_H / 2, '◀ BACK', {
      fontFamily:'monospace', fontSize:'14px', color:'#5bc8f5',
    }).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
    back.on('pointerover', () => back.setColor('#ffffff'));
    back.on('pointerout',  () => back.setColor('#5bc8f5'));
    back.on('pointerdown', () => this.scene.start(SCENES.MAIN_MENU));
  }

  // ════════════════════════════════════════════
  //  TAB BAR
  // ════════════════════════════════════════════
  private buildTabBar(): void {
    const tabW = GAME_WIDTH / TABS.length;
    const y    = HEADER_H + TAB_H / 2;

    this.add.rectangle(GAME_WIDTH / 2, y, GAME_WIDTH, TAB_H, 0x0a0514)
      .setStrokeStyle(1, 0x1a1a2e);

    TABS.forEach((tab, i) => {
      const tx  = i * tabW + tabW / 2;
      const sel = tab.id === this.activeTab;

      const btn = this.add.rectangle(tx, y, tabW - 2, TAB_H - 4,
        sel ? 0x1a0a2a : 0x0a0514)
        .setStrokeStyle(2, sel ? tab.color : 0x1a1a2e)
        .setInteractive({ useHandCursor: true });

      const txt = this.add.text(tx, y, `${tab.emoji} ${tab.label}`, {
        fontFamily:'monospace', fontSize:'11px',
        color: sel ? '#' + tab.color.toString(16).padStart(6,'0') : '#445566',
      }).setOrigin(0.5);

      btn.on('pointerover', () => {
        if (tab.id !== this.activeTab) btn.setFillStyle(tab.color, 0.1);
      });
      btn.on('pointerout', () => {
        if (tab.id !== this.activeTab) btn.setFillStyle(0x0a0514);
      });
      btn.on('pointerdown', () => this.showTab(tab.id));

      this.tabBtns.push(btn);
      this.tabTxts.push(txt);
    });
  }

  private updateTabBar(activeId: string): void {
    TABS.forEach((tab, i) => {
      const sel = tab.id === activeId;
      this.tabBtns[i].setFillStyle(sel ? 0x1a0a2a : 0x0a0514);
      this.tabBtns[i].setStrokeStyle(2, sel ? tab.color : 0x1a1a2e);
      this.tabTxts[i].setColor(sel
        ? '#' + tab.color.toString(16).padStart(6,'0')
        : '#445566');
    });
  }

  // ════════════════════════════════════════════
  //  TAB ROUTER
  // ════════════════════════════════════════════
  private showTab(id: string): void {
    // Destroy previous content
    this.contentObjs.forEach(o => {
      if ('destroy' in o) (o as { destroy(): void }).destroy();
    });
    this.contentObjs = [];

    // Fresh live-draw surfaces (cleared on each slider interaction)
    if (this.liveGfx) this.liveGfx.destroy();
    this.liveGfx = this.add.graphics().setDepth(5);

    if (this.slingshotGfx) this.slingshotGfx.destroy();
    this.slingshotGfx = this.add.graphics().setDepth(4);

    this.activeTab = id;
    this.updateTabBar(id);

    // Divider between explanation and demo
    const div = this.add.rectangle(SPLIT_X, BODY_Y + BODY_H / 2, 2, BODY_H, 0x1a1a2e);
    this.contentObjs.push(div);

    switch (id) {
      case 'height':   try { this.buildHeightTab();  } catch(e) { this.showTabError('height', e);  } break;
      case 'pullback': try { this.buildPullbackTab(); } catch(e) { this.showTabError('pullback', e);} break;
      case 'gravity':  try { this.buildGravityTab();  } catch(e) { this.showTabError('gravity', e); } break;
      case 'mass':     try { this.buildMassTab();     } catch(e) { this.showTabError('mass', e);    } break;
      case 'wind':     try { this.buildWindTab();     } catch(e) { this.showTabError('wind', e);    } break;
      case 'elastic':  try { this.buildElasticTab();  } catch(e) { this.showTabError('elastic', e); } break;
      case 'summary':  try { this.buildSummaryTab();  } catch(e) { this.showTabError('summary', e); } break;
    }
  }

  private showTabError(tab: string, e: unknown): void {
    console.error(`[ScienceScene] Error in tab "${tab}":`, e);
    this.add.text(DEMO_CX, BODY_Y + BODY_H / 2,
      `Error in ${tab} tab:\n${e instanceof Error ? e.message : String(e)}`, {
      fontFamily:'monospace', fontSize:'13px', color:'#ff4444',
      wordWrap:{ width: DEMO_W - 40 }, align:'center',
    }).setOrigin(0.5);
  }

  // ════════════════════════════════════════════
  //  SHARED HELPERS
  // ════════════════════════════════════════════

  /** Add a text line to the explanation panel, returns the object */
  private expText(
    y: number, text: string,
    size = '13px', color = '#ccddee',
    wrap = SPLIT_X - 32,
  ): Phaser.GameObjects.Text {
    const t = this.add.text(16, y, text, {
      fontFamily:'monospace', fontSize: size, color,
      wordWrap: { width: wrap },
    });
    this.contentObjs.push(t);
    return t;
  }

  /** Equation box — green monospace in a dark rounded box */
  private equationBox(y: number, lines: string[]): void {
    const boxH = lines.length * 22 + 16;
    const bg   = this.add.rectangle(SPLIT_X / 2, y + boxH / 2 - 4, SPLIT_X - 32, boxH, 0x0a1a0a)
      .setStrokeStyle(1, 0xa0f55b);
    this.contentObjs.push(bg);

    lines.forEach((line, i) => {
      const t = this.add.text(16 + 8, y + i * 22 + 8, line, {
        fontFamily:'monospace', fontSize:'13px', color:'#a0f55b',
      });
      this.contentObjs.push(t);
    });
  }

  /** Draw a trajectory on the demo canvas, returns landing X in metres.
   *  @param live  If true, clears and reuses liveGfx instead of creating a new object.
   *               Use live=true for slider-driven redraws, live=false for static comparison lines.
   */
  private drawDemoTrajectory(
    cfg: LaunchConfig,
    color: number,
    alpha  = 0.9,
    groundY = DEMO_GROUND_Y,
    originX = DEMO_ORIGIN_X,
    scale   = DEMO_SCALE,
    live    = false,
  ): number {
    const result = computeTrajectory(cfg, 120);

    let gfx: Phaser.GameObjects.Graphics;
    if (live) {
      gfx = this.liveGfx;
      gfx.clear();
    } else {
      gfx = this.add.graphics();
      this.contentObjs.push(gfx);
    }

    gfx.lineStyle(2, color, alpha);
    gfx.beginPath();
    let started = false;
    for (const p of result.points) {
      const px = originX + p.x * scale;
      const py = groundY - p.y * scale;
      if (px > GAME_WIDTH - 10) break;
      if (!started) { gfx.moveTo(px, py); started = true; }
      else            gfx.lineTo(px, py);
    }
    gfx.strokePath();

    // Landing dot
    const lx = originX + result.landingX * scale;
    if (lx < GAME_WIDTH - 10) {
      gfx.fillStyle(color, alpha);
      gfx.fillCircle(lx, groundY, 5);
    }

    return result.landingX;
  }

  /** Draw the demo ground line */
  private drawDemoGround(groundY = DEMO_GROUND_Y): void {
    const gfx = this.add.graphics();
    this.contentObjs.push(gfx);
    gfx.lineStyle(2, 0x2a5a1a);
    gfx.beginPath();
    gfx.moveTo(DEMO_X + 10, groundY);
    gfx.lineTo(GAME_WIDTH - 10, groundY);
    gfx.strokePath();
  }

  /** Draw the demo slingshot — reuses slingshotGfx so it doesn't stack */
  private drawDemoSlingshot(
    groundY = DEMO_GROUND_Y,
    originX = DEMO_ORIGIN_X,
    heightM = 5,
    scale   = DEMO_SCALE,
  ): void {
    const g      = this.slingshotGfx;
    g.clear();
    const postH  = heightM * scale;
    const postX  = originX;
    const postY  = groundY - postH;
    g.fillStyle(0x8b6914);
    g.fillRect(postX - 3, groundY - postH, 6, postH);
    g.lineStyle(5, 0x8b6914);
    g.beginPath(); g.moveTo(postX, postY); g.lineTo(postX - 12, postY - 12); g.strokePath();
    g.beginPath(); g.moveTo(postX, postY); g.lineTo(postX + 12, postY - 12); g.strokePath();
  }

  /** Mini slider in demo area */
  private demoSlider(
    label: string, unit: string,
    x: number, y: number, w: number,
    min: number, max: number, value: number, step: number,
    color: number,
    onChange: (v: number) => void,
  ): Phaser.GameObjects.Text {
    // Reserve 80px on the right for the value readout
    const trackW   = w - 80;
    const valX     = x + trackW + 8;

    const lbl = this.add.text(x, y - 14, `${label}:`, {
      fontFamily:'monospace', fontSize:'11px', color:'#aaaacc',
    });
    const val = this.add.text(valX, y - 14,
      `${value.toFixed(step < 1 ? 2 : 1)} ${unit}`, {
      fontFamily:'monospace', fontSize:'11px',
      color:'#' + color.toString(16).padStart(6,'0'),
    });

    const track  = this.add.rectangle(x + trackW / 2, y, trackW, 5, 0x1a1a2e).setOrigin(0.5);
    const frac0  = (value - min) / (max - min);
    const fill   = this.add.rectangle(x, y, frac0 * trackW, 5, color, 0.4).setOrigin(0, 0.5);
    const handle = this.add.rectangle(x + frac0 * trackW, y, 12, 20, color)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true, draggable: true });

    this.input.setDraggable(handle);
    handle.on('drag', (_p: Phaser.Input.Pointer, dragX: number) => {
      const clamped  = Phaser.Math.Clamp(dragX, x, x + trackW);
      const fraction = (clamped - x) / trackW;
      const steps    = Math.round(fraction * (max - min) / step);
      const v        = Phaser.Math.Clamp(min + steps * step, min, max);
      handle.setX(clamped);
      fill.setDisplaySize(clamped - x, 5);
      val.setText(`${v.toFixed(step < 1 ? 2 : 1)} ${unit}`);
      onChange(v);
    });

    this.contentObjs.push(lbl, val, track, fill, handle);
    return val;
  }

  /** Value readout badge */
  private badge(x: number, y: number, label: string, color: number): Phaser.GameObjects.Text {
    const bg = this.add.rectangle(x, y, 160, 28, 0x0a0514).setStrokeStyle(1, color);
    const t  = this.add.text(x, y, label, {
      fontFamily:'monospace', fontSize:'12px',
      color:'#'+color.toString(16).padStart(6,'0'),
    }).setOrigin(0.5);
    this.contentObjs.push(bg, t);
    return t;
  }

  // ════════════════════════════════════════════
  //  TAB 1 — LAUNCH HEIGHT
  // ════════════════════════════════════════════
  private buildHeightTab(): void {
    let y = BODY_Y + 14;
    const color = 0xa0f55b;

    this.expText(y, '1.  LAUNCH HEIGHT', '16px', '#a0f55b'); y += 28;
    this.expText(y,
      'The launch height (y₀) is how high the seal\n' +
      'starts above the ground. A higher start gives\n' +
      'the seal more time in the air before landing,\n' +
      'which increases its range.', '12px'); y += 72;

    this.expText(y, 'Position over time:', '12px', '#778899'); y += 18;
    this.equationBox(y, [
      'y(t) = y₀ + v₀ᵧ·t − ½g·t²',
      'x(t) = x₀ + v₀ₓ·t',
    ]); y += 68;

    this.expText(y, 'Where:', '11px', '#556677'); y += 16;
    this.expText(y, '  y₀  = initial height (m)',         '11px', '#aaaacc'); y += 16;
    this.expText(y, '  v₀ᵧ = vertical launch speed (m/s)','11px', '#aaaacc'); y += 16;
    this.expText(y, '  g   = gravity (m/s²)',             '11px', '#aaaacc'); y += 16;
    this.expText(y, '  t   = time (s)',                   '11px', '#aaaacc'); y += 24;

    this.expText(y,
      'Try the slider → watch how a higher launch\n' +
      'position extends the flight arc.', '12px', '#778899');

    // ── Demo ─────────────────────────────────
    this.drawDemoGround();

    const badge1 = this.badge(DEMO_CX - 80, DEMO_GROUND_Y - 20, 'Range: —', color);
    const badge2 = this.badge(DEMO_CX + 80, DEMO_GROUND_Y - 20, 'Flight: —', 0x5bc8f5);

    const redraw = (h: number) => {
      this.drawDemoSlingshot(DEMO_GROUND_Y, DEMO_ORIGIN_X, h);
      const cfg   = { ...BASE_CFG, launchHeight: h };
      const range = this.drawDemoTrajectory(cfg, color, 0.9, DEMO_GROUND_Y, DEMO_ORIGIN_X, DEMO_SCALE, true);
      const result = computeTrajectory(cfg, 10);
      badge1.setText(`Range: ${range.toFixed(1)} m`);
      badge2.setText(`Time: ${result.landingT.toFixed(2)} s`);
    };

    // Initial draw
    this.drawDemoSlingshot();
    redraw(this.sliderValues.height);

    this.demoSlider('Launch Height', 'm',
      DEMO_X + 20, DEMO_GROUND_Y + 30, SLIDER_W,
      1, 15, this.sliderValues.height, 0.5, color,
      (v) => { this.sliderValues.height = v; redraw(v); },
    );
  }

  // ════════════════════════════════════════════
  //  TAB 2 — PULLBACK DISTANCE
  // ════════════════════════════════════════════
  private buildPullbackTab(): void {
    let y = BODY_Y + 14;
    const color = 0xf55bc8;

    this.expText(y, '2.  PULLBACK DISTANCE', '16px', '#f55bc8'); y += 28;
    this.expText(y,
      'Pulling the slingshot back stores elastic\n' +
      'potential energy. When released, that energy\n' +
      'converts entirely into kinetic energy (the\n' +
      'seal\'s motion).', '12px'); y += 68;

    this.expText(y, 'Elastic potential energy:', '12px', '#778899'); y += 18;
    this.equationBox(y, ['E = ½kx²']); y += 42;

    this.expText(y, 'Energy → launch speed:', '12px', '#778899'); y += 18;
    this.equationBox(y, [
      '½mv₀² = ½kx²',
      'v₀ = x · √(k / m)',
    ]); y += 56;

    this.expText(y, 'Where:', '11px', '#556677'); y += 16;
    this.expText(y, '  E  = elastic potential energy (J)','11px','#aaaacc'); y += 16;
    this.expText(y, '  k  = spring stiffness (N/m)',      '11px','#aaaacc'); y += 16;
    this.expText(y, '  x  = pullback distance (m)',       '11px','#aaaacc'); y += 16;
    this.expText(y, '  m  = seal mass (kg)',               '11px','#aaaacc'); y += 16;
    this.expText(y, '  v₀ = launch speed (m/s)',           '11px','#aaaacc'); y += 24;

    this.expText(y,
      'Greater pullback = more energy = faster seal\n' +
      '= longer range.', '12px', '#778899');

    // ── Demo ─────────────────────────────────
    this.drawDemoGround();
    this.drawDemoSlingshot();

    const badgeV = this.badge(DEMO_CX - 80, DEMO_GROUND_Y - 20, 'v₀: —',    color);
    const badgeR = this.badge(DEMO_CX + 80, DEMO_GROUND_Y - 20, 'Range: —', 0xf5e05b);
    const badgeE = this.badge(DEMO_CX,      DEMO_GROUND_Y - 50, 'E: —',     0xffcc44);

    const redraw = (x: number) => {
      const v0    = computeLaunchSpeed(BASE_CFG.elasticStiffness, x, BASE_CFG.mass);
      const E     = computeElasticEnergy(BASE_CFG.elasticStiffness, x);
      const cfg   = { ...BASE_CFG, pullbackDistance: x };
      const range = this.drawDemoTrajectory(cfg, color, 0.9, DEMO_GROUND_Y, DEMO_ORIGIN_X, DEMO_SCALE, true);
      badgeV.setText(`v₀: ${v0.toFixed(2)} m/s`);
      badgeR.setText(`Range: ${range.toFixed(1)} m`);
      badgeE.setText(`E: ${E.toFixed(1)} J`);
    };

    this.drawDemoTrajectory(BASE_CFG, color, 0.3);
    redraw(this.sliderValues.pullback);
    this.demoSlider('Pullback', 'm',
      DEMO_X + 20, DEMO_GROUND_Y + 30, SLIDER_W,
      0.1, 2.0, this.sliderValues.pullback, 0.05, color,
      (v) => { this.sliderValues.pullback = v; redraw(v); },
    );
  }

  // ════════════════════════════════════════════
  //  TAB 3 — GRAVITY
  // ════════════════════════════════════════════
  private buildGravityTab(): void {
    let y = BODY_Y + 14;

    this.expText(y, '3.  GRAVITY', '16px', '#f5e05b'); y += 28;
    this.expText(y,
      'Gravity pulls the seal downward during flight.\n' +
      'A stronger gravitational field means the seal\n' +
      'falls faster and covers less distance before\n' +
      'hitting the ground.', '12px'); y += 68;

    this.equationBox(y, [
      'F = m · g',
      'aᵧ = −g   (vertical acceleration)',
    ]); y += 56;

    this.expText(y, 'Gravity values in this game:', '12px', '#778899'); y += 18;

    const gravData = [
      { label:'🌍 Earth',   g: GRAVITY.EARTH,   color: 0x4a7c3f },
      { label:'🌕 Moon',    g: GRAVITY.MOON,    color: 0x8c8c8c },
      { label:'🪐 Jupiter', g: GRAVITY.JUPITER, color: 0xcd853f },
    ];

    gravData.forEach(d => {
      const bg = this.add.rectangle(SPLIT_X / 2, y + 12, SPLIT_X - 32, 26, 0x0a0514)
        .setStrokeStyle(1, d.color);
      const t  = this.add.text(16 + 8, y + 4,
        `${d.label}   g = ${d.g} m/s²`, {
        fontFamily:'monospace', fontSize:'12px',
        color:'#'+d.color.toString(16).padStart(6,'0'),
      });
      this.contentObjs.push(bg, t);
      y += 32;
    });

    y += 10;
    this.expText(y,
      'Same launch, three destinations → three very\n' +
      'different trajectories. The demo shows all\n' +
      'three at once.', '12px', '#778899');

    // ── Demo ─────────────────────────────────
    this.drawDemoGround();
    this.drawDemoSlingshot();

    const colors = [0x4a7c3f, 0x8c8c8c, 0xcd853f];
    const labels = ['Earth', 'Moon', 'Jupiter'];
    const gvals  = [GRAVITY.EARTH, GRAVITY.MOON, GRAVITY.JUPITER];

    gvals.forEach((g, i) => {
      const range = this.drawDemoTrajectory({ ...BASE_CFG, gravity: g }, colors[i]);
      const lbl = this.add.text(
        DEMO_X + 20 + i * 230, DEMO_GROUND_Y - 40,
        `${labels[i]}\n${range.toFixed(1)} m`,
        { fontFamily:'monospace', fontSize:'10px',
          color:'#'+colors[i].toString(16).padStart(6,'0'), align:'center' }
      ).setOrigin(0, 0);
      this.contentObjs.push(lbl);
    });

    const note = this.add.text(DEMO_CX, DEMO_GROUND_Y + 30,
      'Same launch settings — gravity is the only difference', {
      fontFamily:'monospace', fontSize:'11px', color:'#445566',
    }).setOrigin(0.5);
    this.contentObjs.push(note);
  }

  // ════════════════════════════════════════════
  //  TAB 4 — PROJECTILE MASS
  // ════════════════════════════════════════════
  private buildMassTab(): void {
    let y = BODY_Y + 14;
    const color = 0x5bc8f5;

    this.expText(y, '4.  PROJECTILE MASS', '16px', '#5bc8f5'); y += 28;
    this.expText(y,
      'Newton\'s second law links force, mass, and\n' +
      'acceleration. For the slingshot, the elastic\n' +
      'stores a fixed amount of energy. A heavier\n' +
      'seal gets less of that energy converted into\n' +
      'speed — so it launches slower.', '12px'); y += 78;

    this.equationBox(y, [
      'F = m · a',
      '½mv₀² = ½kx²  →  v₀ = x·√(k/m)',
      'Heavier m → smaller v₀',
    ]); y += 68;

    this.expText(y, 'Seals in this game:', '12px', '#778899'); y += 18;
    const seals = [
      { name:'Speedy Seal',   m:3,  color:0x5bc8f5 },
      { name:'Standard Seal', m:6,  color:0x7ec8a0 },
      { name:'Chunky Seal',   m:12, color:0xf5a05b },
    ];
    seals.forEach(s => {
      const v0 = computeLaunchSpeed(BASE_CFG.elasticStiffness, BASE_CFG.pullbackDistance, s.m);
      const bg = this.add.rectangle(SPLIT_X / 2, y + 12, SPLIT_X - 32, 26, 0x0a0514)
        .setStrokeStyle(1, s.color);
      const t  = this.add.text(16 + 8, y + 4,
        `${s.name} (${s.m}kg)   v₀ = ${v0.toFixed(2)} m/s`, {
        fontFamily:'monospace', fontSize:'11px',
        color:'#'+s.color.toString(16).padStart(6,'0'),
      });
      this.contentObjs.push(bg, t);
      y += 30;
    });

    // ── Demo ─────────────────────────────────
    this.drawDemoGround();
    this.drawDemoSlingshot();

    seals.forEach((s, i) => {
      const range = this.drawDemoTrajectory({ ...BASE_CFG, mass: s.m }, s.color);
      const lbl = this.add.text(
        DEMO_X + 20 + i * 230, DEMO_GROUND_Y - 40,
        `${s.name.split(' ')[0]}\n${range.toFixed(1)} m`,
        { fontFamily:'monospace', fontSize:'10px',
          color:'#'+s.color.toString(16).padStart(6,'0') }
      ).setOrigin(0, 0);
      this.contentObjs.push(lbl);
    });

    const massSpeedBadge = this.badge(DEMO_CX, DEMO_GROUND_Y - 20, `v₀ = ${computeLaunchSpeed(BASE_CFG.elasticStiffness, BASE_CFG.pullbackDistance, this.sliderValues.mass).toFixed(2)} m/s`, color);

    this.demoSlider('Mass', 'kg',
      DEMO_X + 20, DEMO_GROUND_Y + 30, SLIDER_W,
      1, 20, this.sliderValues.mass, 1, color,
      (v) => {
        this.sliderValues.mass = v;
        const v0 = computeLaunchSpeed(BASE_CFG.elasticStiffness, BASE_CFG.pullbackDistance, v);
        this.drawDemoTrajectory({ ...BASE_CFG, mass: v }, color, 0.9, DEMO_GROUND_Y, DEMO_ORIGIN_X, DEMO_SCALE, true);
        massSpeedBadge.setText(`v₀ = ${v0.toFixed(2)} m/s`);
      },
    );
  }

  // ════════════════════════════════════════════
  //  TAB 5 — WIND AND AIR RESISTANCE
  // ════════════════════════════════════════════
  private buildWindTab(): void {
    let y = BODY_Y + 14;
    const color = 0xff8844;

    this.expText(y, '5.  WIND & AIR RESISTANCE', '16px', '#ff8844'); y += 28;
    this.expText(y,
      'Air resistance (drag) acts against the seal\'s\n' +
      'motion through the air. Wind changes the air\'s\n' +
      'velocity, which changes the relative motion\n' +
      'the drag acts on.', '12px'); y += 68;

    this.expText(y, 'Linear drag force model:', '12px', '#778899'); y += 18;
    this.equationBox(y, [
      'v_rel = v − v_wind',
      'F_drag = −c · v_rel',
      'a_drag = F_drag / m = −(c/m)·v_rel',
    ]); y += 68;

    this.expText(y, 'Where:', '11px', '#556677'); y += 16;
    this.expText(y, '  c      = drag coefficient (kg/s)', '11px','#aaaacc'); y += 16;
    this.expText(y, '  v      = seal velocity (m/s)',      '11px','#aaaacc'); y += 16;
    this.expText(y, '  v_wind = wind velocity (m/s)',      '11px','#aaaacc'); y += 16;
    this.expText(y, '  v_rel  = velocity relative to air', '11px','#aaaacc'); y += 24;

    this.expText(y,
      'Tailwind (positive) pushes the seal further.\n' +
      'Headwind (negative) fights against it.\n' +
      'More drag shortens the range.', '12px','#778899');

    // ── Demo ─────────────────────────────────
    this.drawDemoGround();
    this.drawDemoSlingshot();

    const badgeR = this.badge(DEMO_CX, DEMO_GROUND_Y - 20, 'Range: —', color);

    const redraw = (drag: number, wind: number) => {
      const cfg   = { ...BASE_CFG, dragCoefficient: drag, windSpeedX: wind };
      const range = this.drawDemoTrajectory(cfg, color, 0.9, DEMO_GROUND_Y, DEMO_ORIGIN_X, DEMO_SCALE, true);
      badgeR.setText(`Range: ${range.toFixed(1)} m`);
    };

    // Reference no-drag line
    this.drawDemoTrajectory(BASE_CFG, 0x334455, 0.5);
    redraw(this.sliderValues.drag, this.sliderValues.wind);

    this.demoSlider('Drag coeff.', 'kg/s',
      DEMO_X + 20, DEMO_GROUND_Y + 30, SLIDER_W,
      0, 2.0, this.sliderValues.drag, 0.05, color,
      (v) => { this.sliderValues.drag = v; redraw(v, this.sliderValues.wind); },
    );

    this.demoSlider('Wind speed', 'm/s',
      DEMO_X + 20, DEMO_GROUND_Y + 60, SLIDER_W,
      -15, 15, this.sliderValues.wind, 0.5, 0xffcc44,
      (v) => { this.sliderValues.wind = v; redraw(this.sliderValues.drag, v); },
    );
  }

  // ════════════════════════════════════════════
  //  TAB 6 — ELASTIC MATERIAL
  // ════════════════════════════════════════════
  private buildElasticTab(): void {
    let y = BODY_Y + 14;
    const color = 0xffcc44;

    this.expText(y, '6.  ELASTIC MATERIAL', '16px', '#ffcc44'); y += 28;
    this.expText(y,
      'Hooke\'s Law describes how a spring or elastic\n' +
      'stores energy when stretched. A stiffer elastic\n' +
      '(higher k) stores more energy for the same\n' +
      'pullback distance — launching the seal faster.', '12px'); y += 68;

    this.equationBox(y, [
      'F = −k · x     (Hooke\'s Law)',
      'E = ½kx²       (stored energy)',
      'v₀ = x · √(k/m)',
    ]); y += 68;

    this.expText(y, 'Where:', '11px', '#556677'); y += 16;
    this.expText(y, '  F = restoring force (N)',    '11px','#aaaacc'); y += 16;
    this.expText(y, '  k = spring stiffness (N/m)', '11px','#aaaacc'); y += 16;
    this.expText(y, '  x = extension (m)',           '11px','#aaaacc'); y += 16;
    this.expText(y, '  E = potential energy (J)',    '11px','#aaaacc'); y += 24;

    this.expText(y, 'Elastics in this game:', '12px','#778899'); y += 18;
    const elastics = [
      { name:'Soft',     k:50,  color:0xffccaa },
      { name:'Standard', k:150, color:0xffaa55 },
      { name:'Strong',   k:350, color:0xff7722 },
      { name:'Super',    k:700, color:0xff3300 },
    ];
    elastics.forEach(e => {
      const v0 = computeLaunchSpeed(e.k, BASE_CFG.pullbackDistance, BASE_CFG.mass);
      const bg = this.add.rectangle(SPLIT_X / 2, y + 12, SPLIT_X - 32, 24, 0x0a0514)
        .setStrokeStyle(1, e.color);
      const t  = this.add.text(16 + 8, y + 4,
        `${e.name} (k=${e.k})   v₀=${v0.toFixed(2)} m/s`, {
        fontFamily:'monospace', fontSize:'11px',
        color:'#'+e.color.toString(16).padStart(6,'0'),
      });
      this.contentObjs.push(bg, t);
      y += 28;
    });

    // ── Demo ─────────────────────────────────
    this.drawDemoGround();
    this.drawDemoSlingshot();

    elastics.forEach((e, i) => {
      const range = this.drawDemoTrajectory({ ...BASE_CFG, elasticStiffness: e.k }, e.color, 0.8);
      const lbl = this.add.text(
        DEMO_X + 10 + i * 180, DEMO_GROUND_Y - 40,
        `${e.name}\n${range.toFixed(1)} m`,
        { fontFamily:'monospace', fontSize:'10px',
          color:'#'+e.color.toString(16).padStart(6,'0') }
      ).setOrigin(0, 0);
      this.contentObjs.push(lbl);
    });

    const elasticSpeedBadge = this.badge(DEMO_CX, DEMO_GROUND_Y - 20, `v₀ = ${computeLaunchSpeed(this.sliderValues.stiffness, BASE_CFG.pullbackDistance, BASE_CFG.mass).toFixed(2)} m/s`, color);

    this.demoSlider('Stiffness k', 'N/m',
      DEMO_X + 20, DEMO_GROUND_Y + 30, SLIDER_W,
      10, 700, this.sliderValues.stiffness, 10, color,
      (v) => {
        this.sliderValues.stiffness = v;
        const v0 = computeLaunchSpeed(v, BASE_CFG.pullbackDistance, BASE_CFG.mass);
        this.drawDemoTrajectory({ ...BASE_CFG, elasticStiffness: v }, color, 0.9, DEMO_GROUND_Y, DEMO_ORIGIN_X, DEMO_SCALE, true);
        elasticSpeedBadge.setText(`v₀ = ${v0.toFixed(2)} m/s`);
      },
    );
  }

  // ════════════════════════════════════════════
  //  TAB 7 — SUMMARY
  // ════════════════════════════════════════════
  private buildSummaryTab(): void {
    const color = 0xffffff;
    let y = BODY_Y + 12;

    this.expText(y, 'WHAT DID WE LEARN?', '15px', '#ffffff'); y += 26;
    this.expText(y, 'All six variables shape where your seal lands.', '11px', '#aaaacc'); y += 22;

    const rows = [
      { emoji:'📏', label:'Launch Height',  eq:'y₀ affects flight time',         color:0xa0f55b },
      { emoji:'🏹', label:'Pullback',       eq:'v₀ = x·√(k/m)',                  color:0xf55bc8 },
      { emoji:'🌍', label:'Gravity',        eq:'aᵧ = −g  (less = further)',       color:0xf5e05b },
      { emoji:'⚖️',  label:'Seal Mass',      eq:'heavier = slower launch',         color:0x5bc8f5 },
      { emoji:'💨', label:'Wind / Drag',    eq:'F = −c·(v−v_wind)',               color:0xff8844 },
      { emoji:'🪢', label:'Elastic Type',   eq:'E = ½kx²  (stiffer = faster)',    color:0xffcc44 },
    ];

    rows.forEach(r => {
      const bg = this.add.rectangle(SPLIT_X / 2, y + 12, SPLIT_X - 20, 24, 0x0a0514)
        .setStrokeStyle(1, r.color);
      const em = this.add.text(16 + 4,  y + 2, r.emoji,  { fontSize:'14px' });
      const vt = this.add.text(16 + 24, y + 2, `${r.label}:  ${r.eq}`,
        { fontFamily:'monospace', fontSize:'10px', color:'#'+r.color.toString(16).padStart(6,'0') });
      this.contentObjs.push(bg, em, vt);
      y += 28;
    });

    // ── Demo — full interactive sandbox ──────
    this.drawDemoGround();
    this.drawDemoSlingshot(DEMO_GROUND_Y, DEMO_ORIGIN_X, 5);

    const badgeR = this.badge(DEMO_CX, DEMO_GROUND_Y - 20, 'Range: —', color);

    const redraw = () => {
      const v0 = computeLaunchSpeed(this.sliderValues.stiffness, this.sliderValues.pullback, this.sliderValues.mass);
      const cfg: LaunchConfig = {
        launchHeight:     this.sliderValues.height,
        launchAngle:      this.sliderValues.angle,
        elasticStiffness: this.sliderValues.stiffness,
        pullbackDistance: this.sliderValues.pullback,
        mass:             this.sliderValues.mass,
        gravity:          GRAVITY.EARTH,
        dragCoefficient:  this.sliderValues.drag,
        windSpeedX:       this.sliderValues.wind,
        windSpeedY:       0,
      };
      const range = this.drawDemoTrajectory(cfg, color, 0.9, DEMO_GROUND_Y, DEMO_ORIGIN_X, DEMO_SCALE, true);
      badgeR.setText(`Range: ${range.toFixed(1)} m  v₀: ${v0.toFixed(1)} m/s`);
    };

    redraw();

    const sy = DEMO_GROUND_Y + 25;
    const sw = Math.floor((SLIDER_W - 20) / 2);  // half-width with gap

    this.demoSlider('Angle',    '°',    DEMO_X + 20,          sy,      sw, 5,   85,  this.sliderValues.angle,    1,    0xffffff, v => { this.sliderValues.angle    = v; redraw(); });
    this.demoSlider('Height',   'm',    DEMO_X + sw + 36,     sy,      sw, 1,   15,  this.sliderValues.height,   0.5,  0xa0f55b, v => { this.sliderValues.height   = v; redraw(); });
    this.demoSlider('Pullback', 'm',    DEMO_X + 20,          sy + 36, sw, 0.1, 2.0, this.sliderValues.pullback, 0.05, 0xf55bc8, v => { this.sliderValues.pullback  = v; redraw(); });
    this.demoSlider('Stiff.',   'N/m',  DEMO_X + sw + 36,     sy + 36, sw, 10,  700, this.sliderValues.stiffness,10,   0xffcc44, v => { this.sliderValues.stiffness = v; redraw(); });
    this.demoSlider('Mass',     'kg',   DEMO_X + 20,          sy + 72, sw, 1,   20,  this.sliderValues.mass,     1,    0x5bc8f5, v => { this.sliderValues.mass      = v; redraw(); });
    this.demoSlider('Wind',     'm/s',  DEMO_X + sw + 36,     sy + 72, sw, -15, 15,  this.sliderValues.wind,     0.5,  0xff8844, v => { this.sliderValues.wind      = v; redraw(); });
  }
}
