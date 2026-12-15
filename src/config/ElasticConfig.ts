import type { ElasticConfig } from '../types/GameTypes';

export const ELASTICS: Record<string, ElasticConfig> = {
  soft: {
    id: 'soft',
    name: 'Soft Elastic',
    stiffness: 50,
    color: 0xffccaa,
  },
  standard: {
    id: 'standard',
    name: 'Standard Elastic',
    stiffness: 150,
    color: 0xffaa55,
  },
  strong: {
    id: 'strong',
    name: 'Strong Elastic',
    stiffness: 350,
    color: 0xff7722,
  },
  super: {
    id: 'super',
    name: 'Super Elastic',
    stiffness: 700,
    color: 0xff3300,
  },
};
