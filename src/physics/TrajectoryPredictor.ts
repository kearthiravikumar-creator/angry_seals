// ═══════════════════════════════════════════════════════════════
//  TrajectoryPredictor.ts
//
//  Thin wrapper around computeTrajectory that converts the raw
//  physics output (metres) into screen pixel coordinates for
//  Phaser to draw.
//
//  Keeping the conversion here means scenes never have to know
//  about metres — they just ask for pixel arrays.
//
//  The prediction uses THE SAME code path as the live simulation,
//  so the dotted preview line always matches actual flight.
// ═══════════════════════════════════════════════════════════════

import { computeTrajectory } from './PhysicsEngine';
import type { LaunchConfig, TrajectoryPoint, TrajectoryResult } from './PhysicsTypes';

// ── Coordinate conversion helpers ──────────────────────────────

/**
 * Convert a physics x-position (metres from slingshot) to a
 * canvas pixel x-coordinate.
 *
 * @param xMetres   Horizontal distance from launch point (m)
 * @param originPx  Pixel x of the slingshot base
 * @param scale     Pixels per metre
 */
export function metresToPixelsX(xMetres: number, originPx: number, scale: number): number {
  return originPx + xMetres * scale;
}

/**
 * Convert a physics y-position (metres above ground) to a
 * canvas pixel y-coordinate.
 *
 * Canvas y increases downward, physics y increases upward,
 * so we subtract.
 *
 * @param yMetres   Height above ground (m)
 * @param groundPx  Pixel y of the ground line
 * @param scale     Pixels per metre
 */
export function metresToPixelsY(yMetres: number, groundPx: number, scale: number): number {
  return groundPx - yMetres * scale;
}

// ── Screen point ────────────────────────────────────────────────
export interface ScreenPoint {
  x: number;   // pixels
  y: number;   // pixels
  t: number;   // seconds (kept for dashboard labelling)
}

// ── Render config ───────────────────────────────────────────────
export interface RenderConfig {
  originX:  number;   // pixel x of slingshot launch point
  groundY:  number;   // pixel y of the ground
  scale:    number;   // pixels per metre  (e.g. 40)
}

// ═══════════════════════════════════════════════════════════════
//  Main export
// ═══════════════════════════════════════════════════════════════

export interface PredictionResult {
  screenPoints:  ScreenPoint[];
  raw:           TrajectoryResult;    // full physics data, metres
}

/**
 * Compute a trajectory and return both raw physics data (metres)
 * and screen-pixel points ready for Phaser Graphics.
 *
 * @param cfg         Physics launch config
 * @param render      Coordinate mapping (origin, ground, scale)
 * @param maxPoints   How many points to sample (default 200)
 */
export function predictTrajectory(
  cfg:       LaunchConfig,
  render:    RenderConfig,
  maxPoints: number = 200,
): PredictionResult {
  const raw = computeTrajectory(cfg, maxPoints);

  const screenPoints: ScreenPoint[] = raw.points
    .filter(p => p.y >= -0.5)   // skip points far below ground
    .map((p: TrajectoryPoint) => ({
      x: metresToPixelsX(p.x, render.originX, render.scale),
      y: metresToPixelsY(p.y, render.groundY, render.scale),
      t: p.t,
    }));

  return { screenPoints, raw };
}

/**
 * Draw the trajectory as a dotted line on a Phaser Graphics object.
 * Call this every frame (or whenever settings change) after clearing
 * the graphics object first.
 *
 * @param graphics    Phaser.GameObjects.Graphics to draw onto
 * @param points      Screen points from predictTrajectory
 * @param color       Hex colour (e.g. 0xffffff)
 * @param alpha       Opacity 0–1
 * @param dotRadius   Radius of each dot in pixels
 * @param dotSpacing  Draw one dot every N points (1 = every point)
 */
export function drawTrajectory(
  graphics:   { fillStyle(color: number, alpha: number): void; fillCircle(x: number, y: number, r: number): void },
  points:     ScreenPoint[],
  color:      number = 0xffffff,
  alpha:      number = 0.7,
  dotRadius:  number = 3,
  dotSpacing: number = 2,
): void {
  graphics.fillStyle(color, alpha);
  for (let i = 0; i < points.length; i += dotSpacing) {
    const p = points[i];
    graphics.fillCircle(p.x, p.y, dotRadius);
  }
}
