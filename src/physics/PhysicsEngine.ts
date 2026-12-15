// ═══════════════════════════════════════════════════════════════
//  PhysicsEngine.ts
//
//  The central physics simulation for Angry Seals.
//  Used identically by Free Play (Seal Lab) and Campaign (Seal Quest).
//  Has zero dependency on Phaser or any rendering code.
//
//  ── MODEL SUMMARY ──────────────────────────────────────────────
//
//  1. LAUNCH VELOCITY
//     Elastic potential energy fully converts to kinetic energy:
//       E = ½kx²  →  ½mv₀² = ½kx²  →  v₀ = x√(k/m)
//     Components:
//       v₀ₓ = v₀ · cos(θ)
//       v₀ᵧ = v₀ · sin(θ)
//
//  2. ANALYTIC MODE  (drag = 0, wind = 0)
//     Closed-form projectile motion:
//       x(t) = x₀ + v₀ₓ · t
//       y(t) = y₀ + v₀ᵧ · t − ½g · t²
//       vₓ(t) = v₀ₓ               (constant)
//       vᵧ(t) = v₀ᵧ − g · t
//
//  3. NUMERICAL MODE  (drag > 0 OR wind ≠ 0)
//     Semi-implicit Euler integration, fixed timestep dt = 1/240 s.
//     Drag force is linear and acts on velocity relative to the air:
//       v_rel = v − v_wind
//       F_drag = −c · v_rel        (vector)
//       a_drag = F_drag / m = −(c/m) · v_rel
//     Full acceleration at each step:
//       aₓ = −(c/m)(vₓ − vwₓ)
//       aᵧ = −g − (c/m)(vᵧ − vwᵧ)
//     Integration (semi-implicit Euler — velocity updated first):
//       vₓ += aₓ · dt
//       vᵧ += aᵧ · dt
//       x  += vₓ · dt
//       y  += vᵧ · dt
//
//  4. UNITS
//     All internal values are SI: metres, seconds, kilograms,
//     Newtons, Joules.  Rendering scale (px/m) lives in the scene.
//
// ═══════════════════════════════════════════════════════════════

import type {
  LaunchConfig,
  ProjectileState,
  TrajectoryResult,
  TrajectoryPoint,
  PhysicsDashboard,
  IntegrationMode,
} from './PhysicsTypes';

// ── Integration constants ───────────────────────────────────────
const DT          = 1 / 240;   // fixed timestep (seconds) — 240 steps/s
const MAX_STEPS   = 72_000;    // 300 seconds max flight time
const MIN_Y       = -0.01;     // treat anything below this as "landed"

// ── Numerical threshold: below this, treat as zero ─────────────
const DRAG_THRESHOLD = 1e-6;
const WIND_THRESHOLD = 1e-6;

// ═══════════════════════════════════════════════════════════════
//  Utility helpers
// ═══════════════════════════════════════════════════════════════

/** Degrees to radians */
function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Clamp a value between lo and hi */
function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

// ═══════════════════════════════════════════════════════════════
//  Launch velocity
// ═══════════════════════════════════════════════════════════════

/**
 * Compute launch speed from elastic potential energy.
 *
 *   E = ½kx²  →  ½mv₀² = ½kx²  →  v₀ = x · √(k / m)
 *
 * @param k  Spring stiffness  (N/m)
 * @param x  Pullback distance (m)
 * @param m  Projectile mass   (kg)
 * @returns  Launch speed      (m/s)
 */
export function computeLaunchSpeed(k: number, x: number, m: number): number {
  if (m <= 0) throw new RangeError('Mass must be positive');
  if (k <= 0) throw new RangeError('Stiffness must be positive');
  if (x < 0)  throw new RangeError('Pullback distance cannot be negative');
  return x * Math.sqrt(k / m);
}

/**
 * Compute elastic potential energy stored in the slingshot.
 *
 *   E = ½kx²
 *
 * @param k  Spring stiffness  (N/m)
 * @param x  Pullback distance (m)
 * @returns  Energy            (J)
 */
export function computeElasticEnergy(k: number, x: number): number {
  return 0.5 * k * x * x;
}

/**
 * Compute kinetic energy of the projectile.
 *
 *   KE = ½mv²
 *
 * @param m  Mass  (kg)
 * @param v  Speed (m/s)
 * @returns  KE    (J)
 */
export function computeKineticEnergy(m: number, v: number): number {
  return 0.5 * m * v * v;
}

// ═══════════════════════════════════════════════════════════════
//  Mode selection
// ═══════════════════════════════════════════════════════════════

/**
 * Decide whether to use analytic or numerical integration.
 * Analytic is exact and fast; numerical handles drag and wind.
 */
export function selectIntegrationMode(cfg: LaunchConfig): IntegrationMode {
  const hasDrag = Math.abs(cfg.dragCoefficient) > DRAG_THRESHOLD;
  const hasWind = Math.abs(cfg.windSpeedX) > WIND_THRESHOLD
               || Math.abs(cfg.windSpeedY) > WIND_THRESHOLD;
  return hasDrag || hasWind ? 'numerical' : 'analytic';
}

// ═══════════════════════════════════════════════════════════════
//  Initial state builder
// ═══════════════════════════════════════════════════════════════

function buildInitialState(cfg: LaunchConfig): ProjectileState {
  const v0    = computeLaunchSpeed(cfg.elasticStiffness, cfg.pullbackDistance, cfg.mass);
  const theta = toRad(clamp(cfg.launchAngle, 0, 90));
  const vx    = v0 * Math.cos(theta);
  const vy    = v0 * Math.sin(theta);

  return {
    x:     0,
    y:     cfg.launchHeight,
    vx,
    vy,
    t:     0,
    ax:    0,
    ay:    -cfg.gravity,
    speed: v0,
  };
}

// ═══════════════════════════════════════════════════════════════
//  Analytic solver
//  Exact closed-form solution for drag=0, wind=0.
// ═══════════════════════════════════════════════════════════════

function analyticStep(state: ProjectileState, cfg: LaunchConfig, dt: number): ProjectileState {
  const { x, y, vx, vy, t } = state;
  const g = cfg.gravity;

  const newVy = vy - g * dt;
  const newX  = x  + vx  * dt;
  const newY  = y  + vy  * dt - 0.5 * g * dt * dt;
  const newT  = t  + dt;
  const speed = Math.sqrt(vx * vx + newVy * newVy);

  return {
    x: newX,
    y: newY,
    vx,
    vy:    newVy,
    t:     newT,
    ax:    0,
    ay:    -g,
    speed,
  };
}

// ═══════════════════════════════════════════════════════════════
//  Numerical solver (semi-implicit Euler)
//  Handles drag and wind accurately.
// ═══════════════════════════════════════════════════════════════

function numericalStep(state: ProjectileState, cfg: LaunchConfig, dt: number): ProjectileState {
  const { x, y, t } = state;
  let { vx, vy }    = state;

  const g    = cfg.gravity;
  const c    = cfg.dragCoefficient;
  const cm   = c / cfg.mass;         // drag-to-mass ratio
  const vwx  = cfg.windSpeedX;
  const vwy  = cfg.windSpeedY;

  // Relative velocity (projectile velocity minus air velocity)
  const vrx = vx - vwx;
  const vry = vy - vwy;

  // Acceleration from drag (opposes relative motion)
  const ax = -cm * vrx;
  const ay = -g - cm * vry;

  // Semi-implicit Euler: update velocity first, then position
  vx += ax * dt;
  vy += ay * dt;

  const newX  = x  + vx * dt;
  const newY  = y  + vy * dt;
  const speed = Math.sqrt(vx * vx + vy * vy);

  return {
    x:  newX,
    y:  newY,
    vx,
    vy,
    t:  t + dt,
    ax,
    ay,
    speed,
  };
}

// ═══════════════════════════════════════════════════════════════
//  Single-step dispatcher
// ═══════════════════════════════════════════════════════════════

function step(
  state: ProjectileState,
  cfg:   LaunchConfig,
  mode:  IntegrationMode,
  dt:    number,
): ProjectileState {
  return mode === 'analytic'
    ? analyticStep(state, cfg, dt)
    : numericalStep(state, cfg, dt);
}

// ═══════════════════════════════════════════════════════════════
//  Landing interpolation
//  Given two states that straddle y=0, find the exact x and t
//  of landing using linear interpolation.
// ═══════════════════════════════════════════════════════════════

function interpolateLanding(prev: ProjectileState, curr: ProjectileState): { x: number; t: number } {
  // Fraction of the last step where y crosses zero
  const frac = prev.y / (prev.y - curr.y);
  return {
    x: prev.x + frac * (curr.x - prev.x),
    t: prev.t + frac * (curr.t - prev.t),
  };
}

// ═══════════════════════════════════════════════════════════════
//  Full trajectory computation
// ═══════════════════════════════════════════════════════════════

/**
 * Simulate the complete flight path from launch to landing.
 *
 * @param cfg   All physics parameters for this launch
 * @param maxPoints  Cap on stored trajectory points (for rendering).
 *                   0 = store every step (use for tests only).
 * @returns TrajectoryResult with points array and summary stats
 */
export function computeTrajectory(cfg: LaunchConfig, maxPoints = 300): TrajectoryResult {
  const mode    = selectIntegrationMode(cfg);
  let   state   = buildInitialState(cfg);

  const v0      = state.speed;
  const theta   = toRad(clamp(cfg.launchAngle, 0, 90));

  const points:  TrajectoryPoint[] = [];
  let maxHeight  = state.y;
  let maxHeightT = 0;

  // How often to record a point (sub-sample to keep array small)
  // We always record the first and last; in between we sample every N steps.
  const totalStepsEstimate = Math.min(MAX_STEPS, 10_000);
  const sampleEvery = maxPoints > 0
    ? Math.max(1, Math.floor(totalStepsEstimate / maxPoints))
    : 1;

  let stepCount = 0;

  // Always record launch position
  points.push({ x: state.x, y: state.y, t: state.t });

  while (state.y >= MIN_Y && stepCount < MAX_STEPS) {
    const prev = state;
    state      = step(state, cfg, mode, DT);
    stepCount++;

    // Track peak
    if (state.y > maxHeight) {
      maxHeight  = state.y;
      maxHeightT = state.t;
    }

    // Sub-sample for rendering
    if (stepCount % sampleEvery === 0) {
      points.push({ x: state.x, y: state.y, t: state.t });
    }

    // Landing detected: y crossed below MIN_Y
    if (state.y < MIN_Y) {
      const landing = interpolateLanding(prev, state);
      // Replace last point with the precise landing point
      points.push({ x: landing.x, y: 0, t: landing.t });
      return {
        points,
        landingX:      landing.x,
        landingT:      landing.t,
        maxHeight,
        maxHeightT,
        launchSpeed:   v0,
        launchAngleRad: theta,
      };
    }
  }

  // Fallback if MAX_STEPS reached (should not happen in practice)
  return {
    points,
    landingX:      state.x,
    landingT:      state.t,
    maxHeight,
    maxHeightT,
    launchSpeed:   v0,
    launchAngleRad: theta,
  };
}

// ═══════════════════════════════════════════════════════════════
//  Live simulation stepper
//  Used during actual gameplay — called every game frame.
//  Returns the next ProjectileState given the current one.
// ═══════════════════════════════════════════════════════════════

export class LiveSimulation {
  private state:  ProjectileState;
  private cfg:    LaunchConfig;
  private mode:   IntegrationMode;
  private landed: boolean = false;

  // Public read-only access
  get currentState(): ProjectileState { return this.state; }
  get isLanded():     boolean          { return this.landed; }
  get launchSpeed():  number           { return this.initialSpeed; }

  private initialSpeed: number;

  constructor(cfg: LaunchConfig) {
    this.cfg          = cfg;
    this.mode         = selectIntegrationMode(cfg);
    this.state        = buildInitialState(cfg);
    this.initialSpeed = this.state.speed;
  }

  /**
   * Advance the simulation by one fixed timestep.
   * Call this once per game frame, or in a loop to catch up.
   * @returns the new state, or null if already landed
   */
  tick(): ProjectileState | null {
    if (this.landed) return null;

    const prev   = this.state;
    this.state   = step(this.state, this.cfg, this.mode, DT);

    if (this.state.y < MIN_Y) {
      // Interpolate precise landing
      const landing = interpolateLanding(prev, this.state);
      this.state    = { ...this.state, x: landing.x, y: 0, t: landing.t };
      this.landed   = true;
    }

    return this.state;
  }

  /**
   * Run multiple ticks to advance by a wall-clock delta time.
   * Useful when the game frame rate is not exactly 1/240 s.
   * @param elapsed  Seconds since last call (capped at 0.1 s to prevent spiral)
   */
  tickElapsed(elapsed: number): ProjectileState {
    const capped = Math.min(elapsed, 0.1);
    const steps  = Math.round(capped / DT);
    for (let i = 0; i < steps && !this.landed; i++) {
      this.tick();
    }
    return this.state;
  }

  /** Build the physics dashboard snapshot for the current state */
  getDashboard(): PhysicsDashboard {
    const s   = this.state;
    const cfg = this.cfg;
    return {
      time:          s.t,
      posX:          s.x,
      posY:          s.y,
      velX:          s.vx,
      velY:          s.vy,
      speed:         s.speed,
      accelX:        s.ax,
      accelY:        s.ay,
      launchSpeed:   this.initialSpeed,
      launchAngle:   cfg.launchAngle,
      range:         s.x,
      kineticEnergy: computeKineticEnergy(cfg.mass, s.speed),
      elasticEnergy: computeElasticEnergy(cfg.elasticStiffness, cfg.pullbackDistance),
    };
  }
}

// ═══════════════════════════════════════════════════════════════
//  Convenience: analytic peak height and time (drag=0, wind=0)
//  Used by the Science section for formula illustration.
// ═══════════════════════════════════════════════════════════════

/**
 * Analytic time to reach peak height (vᵧ = 0):
 *   t_peak = v₀ᵧ / g
 */
export function analyticPeakTime(v0y: number, g: number): number {
  return v0y / g;
}

/**
 * Analytic peak height:
 *   y_max = y₀ + v₀ᵧ²/(2g)
 */
export function analyticPeakHeight(y0: number, v0y: number, g: number): number {
  return y0 + (v0y * v0y) / (2 * g);
}

/**
 * Analytic range on flat ground (y₀ > 0 case requires numerical root;
 * this gives the simpler y₀=0 version for educational reference):
 *   R = v₀² · sin(2θ) / g
 */
export function analyticRange(v0: number, angleDeg: number, g: number): number {
  const theta = toRad(angleDeg);
  return (v0 * v0 * Math.sin(2 * theta)) / g;
}
