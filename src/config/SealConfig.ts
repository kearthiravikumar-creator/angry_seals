import type { SealConfig } from '../types/GameTypes';

export const SEALS: Record<string, SealConfig> = {
  speedy: {
    id: 'speedy',
    name: 'Speedy Seal',
    mass: 3,
    color: 0x5bc8f5,
    bodyColor: 0x3aa8d8,
  },
  standard: {
    id: 'standard',
    name: 'Standard Seal',
    mass: 6,
    color: 0x7ec8a0,
    bodyColor: 0x5aaa7c,
  },
  chunky: {
    id: 'chunky',
    name: 'Chunky Seal',
    mass: 12,
    color: 0xf5a05b,
    bodyColor: 0xd8803a,
  },
};
