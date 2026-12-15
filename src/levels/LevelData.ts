// ═══════════════════════════════════════════════════════════════
//  LevelData.ts — all 18 campaign level definitions
//
//  Coordinate system:
//    x = metres rightward from slingshot base
//    y = metres above ground
//  Slingshot fires from x=0, y=launchHeight (set by player).
//
//  Each destination's gravity is locked:
//    Earth   9.81 m/s²   levels 1–6
//    Moon    1.62 m/s²   levels 7–12
//    Jupiter 24.79 m/s²  levels 13–18
// ═══════════════════════════════════════════════════════════════

import type { LevelDef } from './LevelTypes';
import { GRAVITY } from '../config/PhysicsConstants';

// ── Colour palette ──────────────────────────────────────────────
const C = {
  BRICK:   0xc0392b,
  STONE:   0x7f8c8d,
  WOOD:    0x8b6914,
  METAL:   0x2c3e50,
  ICE:     0x85c1e9,
  CRATER:  0x9b9b9b,
  LAVA:    0xe74c3c,
  GLASS:   0xaed6f1,
  ORCA:    0x1a1a2e,
};

const LEVELS: LevelDef[] = [

  // ════════════════════════════════════════════
  //  EARTH  —  Levels 1–6
  // ════════════════════════════════════════════

  {
    id: 1, name: 'Seal School', destination: 'earth', difficulty: 1,
    description: 'Your first launch! Hit the orca hiding behind the wall.',
    objective: 'Defeat all orcas',
    maxLaunches: 5,
    blocks: [
      { x: 10, y: 0, w: 1.2, h: 4, color: C.BRICK, hp: 2 },
    ],
    orcas: [
      { id: 1, x: 12, y: 1.5, r: 1 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 3 or fewer launches', type: 'launches_max', launchesMax: 3 },
      { stars: 3, description: 'Finish in 1 launch',            type: 'launches_max', launchesMax: 1 },
    ],
    physics: { lockedGravity: GRAVITY.EARTH, recommendedSeal: 'standard', recommendedElastic: 'standard' },
  },

  {
    id: 2, name: 'Higher Ground', destination: 'earth', difficulty: 1,
    description: 'The orca is perched on top of a tall tower. Aim high!',
    objective: 'Defeat all orcas',
    maxLaunches: 4,
    blocks: [
      { x: 9,  y: 0, w: 2,   h: 1,   color: C.STONE, hp: 1 },
      { x: 10, y: 1, w: 1.2, h: 5,   color: C.BRICK, hp: 3 },
      { x: 10, y: 6, w: 2,   h: 0.8, color: C.WOOD,  hp: 1 },
    ],
    orcas: [
      { id: 1, x: 10, y: 7.3, r: 0.9 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 2 or fewer launches', type: 'launches_max', launchesMax: 2 },
      { stars: 3, description: 'Finish in 1 launch',            type: 'launches_max', launchesMax: 1 },
    ],
    physics: { lockedGravity: GRAVITY.EARTH, recommendedSeal: 'standard', recommendedElastic: 'standard' },
  },

  {
    id: 3, name: 'Pullback Panic', destination: 'earth', difficulty: 2,
    description: 'Two orcas spread wide. You need power — pull back further!',
    objective: 'Defeat all orcas',
    maxLaunches: 4,
    blocks: [
      { x: 8,  y: 0, w: 1,   h: 3, color: C.WOOD,  hp: 2 },
      { x: 15, y: 0, w: 1,   h: 3, color: C.BRICK, hp: 2 },
      { x: 15, y: 3, w: 2,   h: 1, color: C.STONE, hp: 1 },
    ],
    orcas: [
      { id: 1, x: 8.5,  y: 3.5, r: 0.9 },
      { id: 2, x: 16.5, y: 1.5, r: 0.9 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 3 or fewer launches', type: 'launches_max', launchesMax: 3 },
      { stars: 3, description: 'Defeat both orcas in 1 launch',  type: 'all_orcas_one_launch' },
    ],
    physics: { lockedGravity: GRAVITY.EARTH, recommendedSeal: 'standard', recommendedElastic: 'strong' },
  },

  {
    id: 4, name: 'Heavy Hitters', destination: 'earth', difficulty: 2,
    description: 'Thick walls! You need a heavy seal to smash through.',
    objective: 'Defeat all orcas',
    maxLaunches: 4,
    blocks: [
      { x: 9,  y: 0, w: 1.5, h: 2,   color: C.METAL, hp: 3 },
      { x: 10.5, y: 0, w: 1.5, h: 2, color: C.METAL, hp: 3 },
      { x: 9,  y: 2, w: 3,   h: 0.8, color: C.STONE, hp: 2 },
      { x: 13, y: 0, w: 1.2, h: 3,   color: C.BRICK, hp: 2 },
    ],
    orcas: [
      { id: 1, x: 10.5, y: 3.2, r: 1 },
      { id: 2, x: 14,   y: 3.5, r: 0.9 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 2 or fewer launches', type: 'launches_max', launchesMax: 2 },
      { stars: 3, description: 'Finish in 1 launch',            type: 'launches_max', launchesMax: 1 },
    ],
    physics: { lockedGravity: GRAVITY.EARTH, recommendedSeal: 'chunky', recommendedElastic: 'strong' },
  },

  {
    id: 5, name: 'Wind Trouble', destination: 'earth', difficulty: 3,
    description: 'A strong headwind pushes your seal back. Compensate!',
    objective: 'Defeat all orcas',
    maxLaunches: 5,
    blocks: [
      { x: 12, y: 0, w: 1.2, h: 4, color: C.WOOD,  hp: 2 },
      { x: 16, y: 0, w: 1.2, h: 2, color: C.BRICK, hp: 2 },
      { x: 15, y: 2, w: 2.4, h: 1, color: C.STONE, hp: 1 },
    ],
    orcas: [
      { id: 1, x: 12.6, y: 4.5, r: 0.9 },
      { id: 2, x: 16.2, y: 3.5, r: 0.9 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 3 or fewer launches', type: 'launches_max', launchesMax: 3 },
      { stars: 3, description: 'Finish with 2 or fewer launches', type: 'launches_max', launchesMax: 2 },
    ],
    physics: { lockedGravity: GRAVITY.EARTH, windSpeedX: -6, recommendedElastic: 'strong' },
  },

  {
    id: 6, name: 'Elastic Showdown', destination: 'earth', difficulty: 3,
    description: 'Three orcas in a fortress. Only the right elastic will reach them all.',
    objective: 'Defeat all orcas',
    maxLaunches: 5,
    blocks: [
      { x: 8,  y: 0, w: 0.8, h: 5, color: C.BRICK,  hp: 3 },
      { x: 10, y: 0, w: 0.8, h: 5, color: C.BRICK,  hp: 3 },
      { x: 8,  y: 5, w: 2.8, h: 0.8, color: C.STONE, hp: 2 },
      { x: 13, y: 0, w: 1,   h: 3, color: C.METAL,  hp: 2 },
      { x: 17, y: 0, w: 1,   h: 2, color: C.WOOD,   hp: 1 },
    ],
    orcas: [
      { id: 1, x: 9,    y: 6.2, r: 0.9 },
      { id: 2, x: 13.5, y: 3.5, r: 0.9 },
      { id: 3, x: 17.5, y: 2.5, r: 0.9 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 4 or fewer launches', type: 'launches_max', launchesMax: 4 },
      { stars: 3, description: 'Finish with 2 or fewer launches', type: 'launches_max', launchesMax: 2 },
    ],
    physics: { lockedGravity: GRAVITY.EARTH, recommendedElastic: 'super', recommendedSeal: 'speedy' },
  },

  // ════════════════════════════════════════════
  //  MOON  —  Levels 7–12
  // ════════════════════════════════════════════

  {
    id: 7, name: 'Lunar Launch', destination: 'moon', difficulty: 2,
    description: 'Welcome to the Moon! Low gravity — your seal will fly much further.',
    objective: 'Defeat all orcas',
    maxLaunches: 4,
    blocks: [
      { x: 18, y: 0, w: 1.2, h: 3, color: C.CRATER, hp: 2 },
    ],
    orcas: [
      { id: 1, x: 19, y: 3.5, r: 1 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 2 or fewer launches', type: 'launches_max', launchesMax: 2 },
      { stars: 3, description: 'Finish in 1 launch',            type: 'launches_max', launchesMax: 1 },
    ],
    physics: { lockedGravity: GRAVITY.MOON, recommendedSeal: 'standard', recommendedElastic: 'soft' },
  },

  {
    id: 8, name: 'Moonshot', destination: 'moon', difficulty: 2,
    description: 'The orca is hiding far away. Only low gravity can get you there.',
    objective: 'Defeat all orcas',
    maxLaunches: 3,
    blocks: [
      { x: 22, y: 0, w: 2,   h: 1,   color: C.CRATER, hp: 1 },
      { x: 23, y: 1, w: 1.2, h: 2,   color: C.STONE,  hp: 2 },
      { x: 23, y: 3, w: 2.4, h: 0.8, color: C.CRATER, hp: 1 },
    ],
    orcas: [
      { id: 1, x: 23, y: 4.2, r: 1 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',   type: 'complete' },
      { stars: 2, description: 'Finish in 2 launches', type: 'launches_max', launchesMax: 2 },
      { stars: 3, description: 'Finish in 1 launch',  type: 'launches_max', launchesMax: 1 },
    ],
    physics: { lockedGravity: GRAVITY.MOON, recommendedElastic: 'standard' },
  },

  {
    id: 9, name: 'Floating Fatties', destination: 'moon', difficulty: 3,
    description: 'Heavy seals barely slow down on the Moon. Use Chunky for maximum destruction!',
    objective: 'Defeat all orcas',
    maxLaunches: 4,
    blocks: [
      { x: 14, y: 0, w: 1,   h: 4, color: C.ICE,     hp: 1 },
      { x: 15, y: 0, w: 1,   h: 4, color: C.ICE,     hp: 1 },
      { x: 14, y: 4, w: 2.5, h: 1, color: C.CRATER,  hp: 2 },
      { x: 18, y: 0, w: 1.5, h: 3, color: C.STONE,   hp: 2 },
    ],
    orcas: [
      { id: 1, x: 15, y: 5.5, r: 1 },
      { id: 2, x: 19, y: 3.5, r: 1 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 2 or fewer launches', type: 'launches_max', launchesMax: 2 },
      { stars: 3, description: 'Defeat both orcas in 1 launch',  type: 'all_orcas_one_launch' },
    ],
    physics: { lockedGravity: GRAVITY.MOON, recommendedSeal: 'chunky', recommendedElastic: 'standard' },
  },

  {
    id: 10, name: 'Elastic Overload', destination: 'moon', difficulty: 3,
    description: 'Super elastic + Moon gravity = your seal will travel enormous distances.',
    objective: 'Defeat all orcas',
    maxLaunches: 3,
    blocks: [
      { x: 28, y: 0, w: 1.5, h: 3,   color: C.METAL,  hp: 3 },
      { x: 29.5, y: 0, w: 1.5, h: 3, color: C.METAL,  hp: 3 },
      { x: 28, y: 3,   w: 3,   h: 1,  color: C.STONE, hp: 2 },
    ],
    orcas: [
      { id: 1, x: 29, y: 4.5, r: 1 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',   type: 'complete' },
      { stars: 2, description: 'Finish in 2 launches', type: 'launches_max', launchesMax: 2 },
      { stars: 3, description: 'Finish in 1 launch',  type: 'launches_max', launchesMax: 1 },
    ],
    physics: { lockedGravity: GRAVITY.MOON, recommendedElastic: 'super', recommendedSeal: 'speedy' },
  },

  {
    id: 11, name: 'Lunar Winds', destination: 'moon', difficulty: 4,
    description: 'Solar winds on the Moon! Low gravity AND wind drift makes this tricky.',
    objective: 'Defeat all orcas',
    maxLaunches: 5,
    blocks: [
      { x: 16, y: 0, w: 1,   h: 3, color: C.CRATER, hp: 2 },
      { x: 20, y: 0, w: 1,   h: 2, color: C.ICE,    hp: 1 },
      { x: 19, y: 2, w: 2.5, h: 1, color: C.STONE,  hp: 2 },
    ],
    orcas: [
      { id: 1, x: 16.5, y: 3.5, r: 0.9 },
      { id: 2, x: 20.5, y: 3.5, r: 0.9 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 3 or fewer launches', type: 'launches_max', launchesMax: 3 },
      { stars: 3, description: 'Finish with 2 or fewer launches', type: 'launches_max', launchesMax: 2 },
    ],
    physics: { lockedGravity: GRAVITY.MOON, windSpeedX: 5, dragCoefficient: 0.2 },
  },

  {
    id: 12, name: 'Moon Mayhem', destination: 'moon', difficulty: 5,
    description: 'Three orcas, complex structures, low gravity. The ultimate Moon challenge.',
    objective: 'Defeat all orcas',
    maxLaunches: 6,
    blocks: [
      { x: 10, y: 0, w: 1,   h: 4, color: C.METAL,  hp: 3 },
      { x: 11, y: 0, w: 1,   h: 4, color: C.METAL,  hp: 3 },
      { x: 10, y: 4, w: 2.5, h: 1, color: C.CRATER, hp: 2 },
      { x: 16, y: 0, w: 1,   h: 2, color: C.ICE,    hp: 1 },
      { x: 15, y: 2, w: 2.5, h: 1, color: C.STONE,  hp: 2 },
      { x: 21, y: 0, w: 2,   h: 3, color: C.BRICK,  hp: 2 },
    ],
    orcas: [
      { id: 1, x: 11,   y: 5.5, r: 1 },
      { id: 2, x: 16.5, y: 3.5, r: 0.9 },
      { id: 3, x: 22,   y: 3.5, r: 1 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 4 or fewer launches', type: 'launches_max', launchesMax: 4 },
      { stars: 3, description: 'Finish with 2 or fewer launches', type: 'launches_max', launchesMax: 2 },
    ],
    physics: { lockedGravity: GRAVITY.MOON, recommendedElastic: 'strong' },
  },

  // ════════════════════════════════════════════
  //  JUPITER  —  Levels 13–18
  // ════════════════════════════════════════════

  {
    id: 13, name: 'Gravity Gets Serious', destination: 'jupiter', difficulty: 2,
    description: 'Jupiter\'s gravity is brutal. Your seal drops fast — aim steep!',
    objective: 'Defeat all orcas',
    maxLaunches: 4,
    blocks: [
      { x: 6, y: 0, w: 1.2, h: 3, color: C.LAVA,  hp: 2 },
    ],
    orcas: [
      { id: 1, x: 6.6, y: 3.5, r: 1 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',   type: 'complete' },
      { stars: 2, description: 'Finish in 2 launches', type: 'launches_max', launchesMax: 2 },
      { stars: 3, description: 'Finish in 1 launch',  type: 'launches_max', launchesMax: 1 },
    ],
    physics: { lockedGravity: GRAVITY.JUPITER, recommendedElastic: 'super', recommendedSeal: 'speedy' },
  },

  {
    id: 14, name: 'Falling Fast', destination: 'jupiter', difficulty: 3,
    description: 'Short range only. High launch angle is your friend here.',
    objective: 'Defeat all orcas',
    maxLaunches: 4,
    blocks: [
      { x: 5,   y: 0, w: 0.8, h: 2,   color: C.LAVA,  hp: 2 },
      { x: 5.8, y: 0, w: 0.8, h: 2,   color: C.LAVA,  hp: 2 },
      { x: 5,   y: 2, w: 1.8, h: 0.8, color: C.METAL, hp: 2 },
      { x: 8,   y: 0, w: 1.5, h: 2,   color: C.STONE, hp: 2 },
    ],
    orcas: [
      { id: 1, x: 5.9, y: 3.3, r: 0.9 },
      { id: 2, x: 8.8, y: 2.5, r: 0.9 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 2 or fewer launches', type: 'launches_max', launchesMax: 2 },
      { stars: 3, description: 'Defeat both orcas in 1 launch',  type: 'all_orcas_one_launch' },
    ],
    physics: { lockedGravity: GRAVITY.JUPITER, recommendedElastic: 'super' },
  },

  {
    id: 15, name: 'Mass Destruction', destination: 'jupiter', difficulty: 3,
    description: 'High gravity + heavy seal = unstoppable. Smash everything!',
    objective: 'Defeat all orcas',
    maxLaunches: 4,
    blocks: [
      { x: 6,  y: 0, w: 2.5, h: 1.5, color: C.METAL, hp: 3 },
      { x: 7,  y: 1.5, w: 1, h: 2,   color: C.BRICK, hp: 2 },
      { x: 10, y: 0, w: 1.2, h: 3,   color: C.LAVA,  hp: 2 },
    ],
    orcas: [
      { id: 1, x: 7,    y: 4,   r: 1 },
      { id: 2, x: 10.6, y: 3.5, r: 0.9 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 2 or fewer launches', type: 'launches_max', launchesMax: 2 },
      { stars: 3, description: 'Finish in 1 launch',            type: 'launches_max', launchesMax: 1 },
    ],
    physics: { lockedGravity: GRAVITY.JUPITER, recommendedSeal: 'chunky', recommendedElastic: 'super' },
  },

  {
    id: 16, name: 'Elastic Extremes', destination: 'jupiter', difficulty: 4,
    description: 'Only Super Elastic can overcome Jupiter\'s gravity. Soft elastic won\'t get you there.',
    objective: 'Defeat all orcas',
    maxLaunches: 4,
    blocks: [
      { x: 8,  y: 0, w: 1,   h: 2, color: C.METAL, hp: 3 },
      { x: 9,  y: 0, w: 1,   h: 2, color: C.METAL, hp: 3 },
      { x: 8,  y: 2, w: 2.5, h: 1, color: C.STONE, hp: 2 },
      { x: 12, y: 0, w: 1.2, h: 3, color: C.LAVA,  hp: 2 },
    ],
    orcas: [
      { id: 1, x: 9,    y: 3.5, r: 1 },
      { id: 2, x: 12.6, y: 3.5, r: 0.9 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 2 or fewer launches', type: 'launches_max', launchesMax: 2 },
      { stars: 3, description: 'Finish in 1 launch',            type: 'launches_max', launchesMax: 1 },
    ],
    physics: { lockedGravity: GRAVITY.JUPITER, recommendedElastic: 'super', recommendedSeal: 'speedy' },
  },

  {
    id: 17, name: 'Against the Wind', destination: 'jupiter', difficulty: 4,
    description: 'High gravity AND a headwind. Every shot needs careful planning.',
    objective: 'Defeat all orcas',
    maxLaunches: 5,
    blocks: [
      { x: 7,  y: 0, w: 1,   h: 3, color: C.BRICK, hp: 2 },
      { x: 10, y: 0, w: 1,   h: 2, color: C.LAVA,  hp: 2 },
      { x: 9,  y: 2, w: 2.5, h: 1, color: C.METAL, hp: 2 },
    ],
    orcas: [
      { id: 1, x: 7.5,  y: 3.5, r: 0.9 },
      { id: 2, x: 10.5, y: 3.5, r: 0.9 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 3 or fewer launches', type: 'launches_max', launchesMax: 3 },
      { stars: 3, description: 'Finish with 2 or fewer launches', type: 'launches_max', launchesMax: 2 },
    ],
    physics: { lockedGravity: GRAVITY.JUPITER, windSpeedX: -8, recommendedElastic: 'super' },
  },

  {
    id: 18, name: 'Sealpocalypse', destination: 'jupiter', difficulty: 5,
    description: 'The final challenge. Three orcas in a fortified Jupiter base. Good luck.',
    objective: 'Defeat all orcas',
    maxLaunches: 6,
    blocks: [
      { x: 6,  y: 0, w: 1,   h: 4,   color: C.METAL, hp: 4 },
      { x: 7,  y: 0, w: 1,   h: 4,   color: C.METAL, hp: 4 },
      { x: 6,  y: 4, w: 2.5, h: 1,   color: C.LAVA,  hp: 3 },
      { x: 10, y: 0, w: 1.5, h: 3,   color: C.BRICK, hp: 2 },
      { x: 10, y: 3, w: 2,   h: 0.8, color: C.STONE, hp: 2 },
      { x: 13, y: 0, w: 2,   h: 2,   color: C.METAL, hp: 3 },
    ],
    orcas: [
      { id: 1, x: 6.5, y: 5.5, r: 1 },
      { id: 2, x: 11,  y: 4.3, r: 0.9 },
      { id: 3, x: 14,  y: 2.5, r: 1 },
    ],
    stars: [
      { stars: 1, description: 'Defeat all orcas',              type: 'complete' },
      { stars: 2, description: 'Finish with 4 or fewer launches', type: 'launches_max', launchesMax: 4 },
      { stars: 3, description: 'Finish with 2 or fewer launches', type: 'launches_max', launchesMax: 2 },
    ],
    physics: { lockedGravity: GRAVITY.JUPITER, recommendedElastic: 'super', recommendedSeal: 'chunky' },
  },
];

export function getLevel(id: number): LevelDef {
  const level = LEVELS.find(l => l.id === id);
  if (!level) throw new Error(`Level ${id} not found`);
  return level;
}

export function getAllLevels(): LevelDef[] {
  return LEVELS;
}
