// ═══════════════════════════════════════════════════════════════
//  AchievementSystem.ts
//  Defines all achievements and checks unlock conditions.
//  Call checkAll() after any game event that might unlock one.
//  Returns an array of newly unlocked achievement IDs.
// ═══════════════════════════════════════════════════════════════

import { getSaveSystem } from './SaveSystem';

// ── Achievement definition ──────────────────────────────────────
export interface AchievementDef {
  id:          string;
  name:        string;
  description: string;
  emoji:       string;
  secret:      boolean;   // if true, show as ??? until unlocked
}

// ── All achievements ────────────────────────────────────────────
export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_level',
    name: 'Seal of Approval',
    description: 'Complete your first level.',
    emoji: '🦭',
    secret: false,
  },
  {
    id: 'three_stars',
    name: 'Big Brain Seal',
    description: 'Earn 3 stars on any level.',
    emoji: '🧠',
    secret: false,
  },
  {
    id: 'wind_level',
    name: 'Windbreaker',
    description: 'Complete a wind challenge level.',
    emoji: '💨',
    secret: false,
  },
  {
    id: 'chunky_win',
    name: 'Heavy Hitter',
    description: 'Complete a level using Chunky Seal.',
    emoji: '💪',
    secret: false,
  },
  {
    id: 'moon_unlocked',
    name: 'Space Seal',
    description: 'Unlock the Moon destination.',
    emoji: '🌕',
    secret: false,
  },
  {
    id: 'jupiter_complete',
    name: "Jupiter's Favorite",
    description: 'Complete all Jupiter levels.',
    emoji: '🪐',
    secret: false,
  },
  {
    id: 'first_accessory',
    name: 'Fashionably Sealed',
    description: 'Equip your first accessory.',
    emoji: '👑',
    secret: false,
  },
  {
    id: 'all_18',
    name: 'Seal the Deal',
    description: 'Complete all 18 levels.',
    emoji: '🏆',
    secret: false,
  },
  {
    id: 'perfect_earth',
    name: 'Earthling Elite',
    description: 'Earn 3 stars on all Earth levels.',
    emoji: '🌍',
    secret: false,
  },
  {
    id: 'perfect_moon',
    name: 'Lunar Legend',
    description: 'Earn 3 stars on all Moon levels.',
    emoji: '🌙',
    secret: false,
  },
  {
    id: 'perfect_jupiter',
    name: 'Jupiter Master',
    description: 'Earn 3 stars on all Jupiter levels.',
    emoji: '⚡',
    secret: false,
  },
  {
    id: 'one_launch_win',
    name: 'One Shot, One Seal',
    description: 'Complete any level in a single launch.',
    emoji: '🎯',
    secret: false,
  },
  {
    id: 'ten_launches',
    name: 'Trigger Happy',
    description: 'Fire 10 seals in Seal Lab.',
    emoji: '🚀',
    secret: false,
  },
  {
    id: 'total_stars_18',
    name: 'Rising Star',
    description: 'Earn 18 total stars.',
    emoji: '⭐',
    secret: false,
  },
  {
    id: 'total_stars_36',
    name: 'Star Collector',
    description: 'Earn 36 total stars.',
    emoji: '🌟',
    secret: false,
  },
  {
    id: 'total_stars_54',
    name: 'Perfect Sealer',
    description: 'Earn all 54 stars.',
    emoji: '✨',
    secret: true,
  },
  {
    id: 'speedy_win',
    name: 'Need for Speed',
    description: 'Complete a level using Speedy Seal.',
    emoji: '💨',
    secret: false,
  },
  {
    id: 'elastic_super',
    name: 'Super Stretchy',
    description: 'Complete a level using Super Elastic.',
    emoji: '🏹',
    secret: false,
  },
];

// ── Lookup map ──────────────────────────────────────────────────
export const ACHIEVEMENT_MAP = new Map<string, AchievementDef>(
  ACHIEVEMENTS.map(a => [a.id, a])
);

// ── Context passed to checkAll ──────────────────────────────────
export interface AchievementContext {
  // After completing a level:
  levelJustCompleted?: number;
  starsJustEarned?:    number;
  sealUsed?:           'speedy' | 'standard' | 'chunky';
  elasticUsed?:        'soft' | 'standard' | 'strong' | 'super';
  launchesUsed?:       number;

  // From Seal Lab:
  labLaunchCount?:     number;

  // From Seal Salon:
  accessoryEquipped?:  boolean;
}

// ── Main checker ────────────────────────────────────────────────
/**
 * Check all achievement conditions and unlock any that are newly met.
 * Returns the IDs of achievements unlocked in this call (empty = none).
 */
export function checkAchievements(ctx: AchievementContext): string[] {
  const save     = getSaveSystem();
  const campaign = save.getCampaign();
  const newly: string[] = [];

  function tryUnlock(id: string): void {
    if (!save.hasAchievement(id) && save.unlockAchievement(id)) {
      newly.push(id);
    }
  }

  const completed    = campaign.levelsCompleted;
  const totalStars   = campaign.totalStars;
  const completedIds = Object.entries(completed)
    .filter(([, v]) => v.completed)
    .map(([k]) => Number(k));

  // ── First level ──────────────────────────────────────────────
  if (completedIds.length >= 1) tryUnlock('first_level');

  // ── 3 stars on any level ─────────────────────────────────────
  if (Object.values(completed).some(l => l.stars === 3)) tryUnlock('three_stars');

  // ── Wind challenge (levels 5, 11, 17) ────────────────────────
  if ([5, 11, 17].some(id => completed[id]?.completed)) tryUnlock('wind_level');

  // ── Chunky seal win ──────────────────────────────────────────
  if (ctx.sealUsed === 'chunky' && ctx.levelJustCompleted != null) tryUnlock('chunky_win');

  // ── Speedy seal win ──────────────────────────────────────────
  if (ctx.sealUsed === 'speedy' && ctx.levelJustCompleted != null) tryUnlock('speedy_win');

  // ── Super elastic win ────────────────────────────────────────
  if (ctx.elasticUsed === 'super' && ctx.levelJustCompleted != null) tryUnlock('elastic_super');

  // ── Moon unlocked (level 6 complete) ─────────────────────────
  if (completed[6]?.completed) tryUnlock('moon_unlocked');

  // ── Jupiter all complete (levels 13–18) ──────────────────────
  if ([13,14,15,16,17,18].every(id => completed[id]?.completed)) tryUnlock('jupiter_complete');

  // ── All 18 complete ──────────────────────────────────────────
  if (completedIds.length >= 18) tryUnlock('all_18');

  // ── Perfect destinations ─────────────────────────────────────
  if ([1,2,3,4,5,6]  .every(id => completed[id]?.stars === 3)) tryUnlock('perfect_earth');
  if ([7,8,9,10,11,12].every(id => completed[id]?.stars === 3)) tryUnlock('perfect_moon');
  if ([13,14,15,16,17,18].every(id => completed[id]?.stars === 3)) tryUnlock('perfect_jupiter');

  // ── One launch win ───────────────────────────────────────────
  if (ctx.launchesUsed === 1 && ctx.levelJustCompleted != null) tryUnlock('one_launch_win');

  // ── Seal Lab launches ────────────────────────────────────────
  if ((ctx.labLaunchCount ?? 0) >= 10) tryUnlock('ten_launches');

  // ── Accessory equipped ───────────────────────────────────────
  if (ctx.accessoryEquipped) tryUnlock('first_accessory');

  // ── Star milestones ──────────────────────────────────────────
  if (totalStars >= 18) tryUnlock('total_stars_18');
  if (totalStars >= 36) tryUnlock('total_stars_36');
  if (totalStars >= 54) tryUnlock('total_stars_54');

  return newly;
}
