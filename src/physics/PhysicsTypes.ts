// ═══════════════════════════════════════════════════════════════
//  PhysicsTypes.ts
//
//  All types used by the physics engine and anything that talks
//  to it.  This file has zero runtime dependencies — it is pure
//  TypeScript type declarations.
// ═══════════════════════════════════════════════════════════════

// ── Input: everything the engine needs to know about a launch ──
export interface LaunchConfig {
  // Initial conditions
  launchHeight:     number;   // y₀  — metres above ground
  launchAngle:      number;   // θ   — degrees from horizontal (0–90)

  // Elastic / launcher
  elasticStiffness: number;   // k   — spring constant in N/m
  pullbackDistance: number;   // x   — metres pulled back (0.1–2.0)

  // Projectile
  mass:             number;   // m   — kilograms

  // Environment
  gravity:          number;   // g   — m/s² (positive = downward)
  dragCoefficient:  number;   // c   — kg/s  (linear drag model)
  windSpeedX:       number;   // vwx — m/s, positive = tailwind (rightward)
  windSpeedY:       number;   // vwy — m/s, positive = updraft
}

// ── Snapshot of the projectile at one instant in time ──────────
export interface ProjectileState {
  x:    number;   // metres from launch point (horizontal)
  y:    number;   // metres above ground
  vx:   number;   // horizontal velocity m/s
  vy:   number;   // vertical velocity   m/s
  t:    number;   // elapsed time        seconds
  ax:   number;   // horizontal accel    m/s²  (last step)
  ay:   number;   // vertical accel      m/s²  (last step)
  speed: number;  // |v|                 m/s
}

// ── A single point on a trajectory curve ───────────────────────
export interface TrajectoryPoint {
  x: number;   // metres
  y: number;   // metres
  t: number;   // seconds
}

// ── Full trajectory result ──────────────────────────────────────
export interface TrajectoryResult {
  points:        TrajectoryPoint[];
  landingX:      number;   // metres — where it hits y=0
  landingT:      number;   // seconds — total flight time
  maxHeight:     number;   // metres — peak y
  maxHeightT:    number;   // seconds — time of peak
  launchSpeed:   number;   // m/s
  launchAngleRad: number;  // radians
}

// ── Live dashboard snapshot (emitted every frame during flight) ─
export interface PhysicsDashboard {
  time:          number;   // s
  posX:          number;   // m from launch
  posY:          number;   // m above ground
  velX:          number;   // m/s
  velY:          number;   // m/s
  speed:         number;   // m/s
  accelX:        number;   // m/s²
  accelY:        number;   // m/s²
  launchSpeed:   number;   // m/s   (constant after launch)
  launchAngle:   number;   // degrees
  range:         number;   // m — horizontal distance so far
  kineticEnergy: number;   // J = ½mv²
  elasticEnergy: number;   // J = ½kx²  (constant, pre-launch)
}

// ── Integration mode ────────────────────────────────────────────
export type IntegrationMode = 'analytic' | 'numerical';
