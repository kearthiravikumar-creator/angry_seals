// ═══════════════════════════════════════════════════════════════
//  AccessoryConfig.ts
//  All cosmetic accessories for the Seal Salon.
//  Accessories are purely visual — they never affect physics.
//
//  Unlock conditions:
//    'default'   → always available
//    'stars_N'   → requires N total campaign stars
//    'level_N'   → requires level N completed
//    'dest_moon' → requires Moon destination unlocked
//    'dest_jup'  → requires Jupiter destination unlocked
//    'all18'     → requires all 18 levels completed
// ═══════════════════════════════════════════════════════════════

export type AccessoryCategory = 'headwear' | 'face' | 'clothing' | 'special';

export interface AccessoryDef {
  id:        string;
  name:      string;
  category:  AccessoryCategory;
  emoji:     string;           // displayed in the picker
  color:     number;           // accent colour for the tile
  unlock:    string;           // unlock condition key
  unlockDesc: string;          // human-readable unlock hint
}

export const ACCESSORIES: AccessoryDef[] = [

  // ── HEADWEAR ──────────────────────────────────────────────────
  { id:'crown',       name:'Crown',          category:'headwear', emoji:'👑', color:0xf5e05b,
    unlock:'default',    unlockDesc:'Always available' },
  { id:'beanie',      name:'Beanie',         category:'headwear', emoji:'🧢', color:0x5bc8f5,
    unlock:'default',    unlockDesc:'Always available' },
  { id:'pirate_hat',  name:'Pirate Hat',     category:'headwear', emoji:'🏴‍☠️', color:0x333333,
    unlock:'stars_5',    unlockDesc:'Earn 5 stars' },
  { id:'helmet',      name:'Helmet',         category:'headwear', emoji:'⛑️',  color:0xff8844,
    unlock:'stars_10',   unlockDesc:'Earn 10 stars' },
  { id:'space_helmet',name:'Space Helmet',   category:'headwear', emoji:'🪐', color:0x8c8cff,
    unlock:'dest_moon',  unlockDesc:'Unlock the Moon' },
  { id:'top_hat',     name:'Top Hat',        category:'headwear', emoji:'🎩', color:0x222222,
    unlock:'stars_20',   unlockDesc:'Earn 20 stars' },
  { id:'viking_helm', name:'Viking Helmet',  category:'headwear', emoji:'⚔️',  color:0xc0c0c0,
    unlock:'stars_30',   unlockDesc:'Earn 30 stars' },
  { id:'golden_crown',name:'Golden Crown',   category:'headwear', emoji:'✨', color:0xffd700,
    unlock:'all18',      unlockDesc:'Complete all 18 levels' },

  // ── FACE ──────────────────────────────────────────────────────
  { id:'sunglasses',  name:'Sunglasses',     category:'face', emoji:'🕶️',  color:0x333333,
    unlock:'default',    unlockDesc:'Always available' },
  { id:'goggles',     name:'Goggles',        category:'face', emoji:'🥽',  color:0x44aaff,
    unlock:'stars_5',    unlockDesc:'Earn 5 stars' },
  { id:'eyepatch',    name:'Eyepatch',       category:'face', emoji:'🏴‍☠️', color:0x222222,
    unlock:'level_3',    unlockDesc:'Complete Level 3' },
  { id:'big_eyes',    name:'Big Eyes',       category:'face', emoji:'👀',  color:0xffffff,
    unlock:'stars_15',   unlockDesc:'Earn 15 stars' },
  { id:'monocle',     name:'Monocle',        category:'face', emoji:'🧐',  color:0xf5e05b,
    unlock:'stars_25',   unlockDesc:'Earn 25 stars' },

  // ── CLOTHING ──────────────────────────────────────────────────
  { id:'scarf',       name:'Scarf',          category:'clothing', emoji:'🧣', color:0xff5555,
    unlock:'default',    unlockDesc:'Always available' },
  { id:'bowtie',      name:'Bow Tie',        category:'clothing', emoji:'🎀', color:0xff88cc,
    unlock:'default',    unlockDesc:'Always available' },
  { id:'cape',        name:'Cape',           category:'clothing', emoji:'🦸', color:0x8844ff,
    unlock:'stars_10',   unlockDesc:'Earn 10 stars' },
  { id:'lab_coat',    name:'Lab Coat',       category:'clothing', emoji:'🥼', color:0xffffff,
    unlock:'level_6',    unlockDesc:'Complete Level 6' },
  { id:'space_suit',  name:'Space Suit',     category:'clothing', emoji:'👨‍🚀', color:0xaaaaff,
    unlock:'dest_moon',  unlockDesc:'Unlock the Moon' },
  { id:'lava_suit',   name:'Lava Suit',      category:'clothing', emoji:'🌋', color:0xff4400,
    unlock:'dest_jup',   unlockDesc:'Unlock Jupiter' },
  { id:'golden_cape', name:'Golden Cape',    category:'clothing', emoji:'🌟', color:0xffd700,
    unlock:'stars_40',   unlockDesc:'Earn 40 stars' },

  // ── SPECIAL ───────────────────────────────────────────────────
  { id:'star_trail',  name:'Star Trail',     category:'special', emoji:'⭐', color:0xf5e05b,
    unlock:'stars_8',    unlockDesc:'Earn 8 stars' },
  { id:'bubble',      name:'Bubble',         category:'special', emoji:'💧', color:0x88ddff,
    unlock:'level_9',    unlockDesc:'Complete Level 9' },
  { id:'fire',        name:'Fire Aura',      category:'special', emoji:'🔥', color:0xff6600,
    unlock:'stars_18',   unlockDesc:'Earn 18 stars' },
  { id:'lightning',   name:'Lightning',      category:'special', emoji:'⚡', color:0xffff44,
    unlock:'dest_jup',   unlockDesc:'Unlock Jupiter' },
  { id:'rainbow',     name:'Rainbow',        category:'special', emoji:'🌈', color:0xff88ff,
    unlock:'all18',      unlockDesc:'Complete all 18 levels' },
];

export const ACCESSORY_CATEGORIES: { id: AccessoryCategory; label: string; emoji: string }[] = [
  { id:'headwear', label:'HEADWEAR',  emoji:'👑' },
  { id:'face',     label:'FACE',      emoji:'🕶️' },
  { id:'clothing', label:'CLOTHING',  emoji:'🧣' },
  { id:'special',  label:'SPECIAL',   emoji:'✨' },
];

export function getAccessoriesByCategory(cat: AccessoryCategory): AccessoryDef[] {
  return ACCESSORIES.filter(a => a.category === cat);
}

export function getAccessory(id: string): AccessoryDef | undefined {
  return ACCESSORIES.find(a => a.id === id);
}

/** Check if an accessory is unlocked given current save state */
export function isAccessoryUnlocked(
  def: AccessoryDef,
  totalStars: number,
  completedLevels: Set<number>,
  moonUnlocked: boolean,
  jupiterUnlocked: boolean,
  all18Complete: boolean,
): boolean {
  const u = def.unlock;
  if (u === 'default')   return true;
  if (u === 'all18')     return all18Complete;
  if (u === 'dest_moon') return moonUnlocked;
  if (u === 'dest_jup')  return jupiterUnlocked;
  if (u.startsWith('stars_'))  return totalStars >= parseInt(u.split('_')[1]);
  if (u.startsWith('level_'))  return completedLevels.has(parseInt(u.split('_')[1]));
  return false;
}
