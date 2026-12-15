import type { DestinationConfig } from '../types/GameTypes';

// Gravity values in m/s²
export const GRAVITY = {
  EARTH:   9.81,
  MOON:    1.62,
  JUPITER: 24.79,
} as const;

export const DESTINATIONS: Record<string, DestinationConfig> = {
  earth: {
    id: 'earth',
    name: 'Earth',
    gravity: GRAVITY.EARTH,
    bgColor: 0x87ceeb,
    groundColor: 0x4a7c3f,
    levelRange: [1, 6],
  },
  moon: {
    id: 'moon',
    name: 'The Moon',
    gravity: GRAVITY.MOON,
    bgColor: 0x1a1a2e,
    groundColor: 0x8c8c8c,
    levelRange: [7, 12],
  },
  jupiter: {
    id: 'jupiter',
    name: 'Jupiter',
    gravity: GRAVITY.JUPITER,
    bgColor: 0x8b4513,
    groundColor: 0xcd853f,
    levelRange: [13, 18],
  },
};

// Physics slider defaults and ranges
export const PHYSICS_DEFAULTS = {
  launchHeight:    5,    // metres
  pullbackDistance: 1.0, // metres
  dragCoefficient: 0.1,  // kg/s
  windSpeed:       0,    // m/s  (negative = headwind)
};

export const PHYSICS_RANGES = {
  launchHeight:     { min: 1,   max: 15  },
  pullbackDistance: { min: 0.1, max: 2.0 },
  dragCoefficient:  { min: 0,   max: 2.0 },
  windSpeed:        { min: -15, max: 15  },
};
