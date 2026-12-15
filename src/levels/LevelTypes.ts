// ═══════════════════════════════════════════════════════════════
//  LevelTypes.ts — data structures for all 18 campaign levels
// ═══════════════════════════════════════════════════════════════

import type { Destination, SealType, ElasticType } from '../types/GameTypes';

// ── A rectangular building block ───────────────────────────────
export interface Block {
  x:      number;   // metres from slingshot
  y:      number;   // metres above ground (bottom of block)
  w:      number;   // width  in metres
  h:      number;   // height in metres
  color:  number;   // hex fill colour
  hp:     number;   // hit points (1 = one hit destroys)
}

// ── An orca target ─────────────────────────────────────────────
export interface OrcaTarget {
  id:   number;
  x:    number;   // metres from slingshot
  y:    number;   // metres above ground (centre)
  r:    number;   // radius in metres
}

// ── Star threshold ─────────────────────────────────────────────
export interface StarThreshold {
  stars:         1 | 2 | 3;
  description:   string;
  // Condition type
  type:          'complete' | 'launches_max' | 'all_orcas_one_launch';
  launchesMax?:  number;   // used when type === 'launches_max'
}

// ── Default physics overrides for a level ──────────────────────
// Values not set here use the player's current slider values.
export interface LevelPhysicsHints {
  recommendedSeal?:    SealType;
  recommendedElastic?: ElasticType;
  recommendedAngle?:   number;   // degrees
  lockedGravity:       number;   // always locked to destination gravity
  windSpeedX?:         number;   // if set, pre-fills wind slider
  dragCoefficient?:    number;   // if set, pre-fills drag slider
}

// ── Full level definition ───────────────────────────────────────
export interface LevelDef {
  id:           number;
  name:         string;
  destination:  Destination;
  difficulty:   1 | 2 | 3 | 4 | 5;
  description:  string;           // shown on level start card
  objective:    string;           // shown in HUD
  maxLaunches:  number;
  blocks:       Block[];
  orcas:        OrcaTarget[];
  stars:        StarThreshold[];  // index 0=1star, 1=2star, 2=3star
  physics:      LevelPhysicsHints;
}
