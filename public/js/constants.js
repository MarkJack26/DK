// Core arcade constants for Donkey Kong HD (1981 faithful logical space + 4x HD canvas)

export const LOGICAL_WIDTH = 224;
export const LOGICAL_HEIGHT = 256;
export const HD_SCALE = 4;
export const CANVAS_WIDTH = LOGICAL_WIDTH * HD_SCALE;   // 896
export const CANVAS_HEIGHT = LOGICAL_HEIGHT * HD_SCALE; // 1024

export const FIXED_DT = 1 / 60;
export const GIRDER_THICKNESS = 7;

// Jumpman physics (logical px/s — matched to 1981 US arcade video pacing)
export const PLAYER_WIDTH = 12;
export const PLAYER_HEIGHT = 15;
export const PLAYER_RUN_SPEED = 56;
export const PLAYER_CLIMB_SPEED = 36;
export const PLAYER_JUMP_VY = -146;
export const GRAVITY = 560;
export const MAX_FALL_SPEED = 210;
export const MAX_SAFE_FALL_DROP = 21; // Falling > ~1 jump height to a lower girder is fatal

// Hammer
export const HAMMER_DURATION = 10.0;
export const HAMMER_WARN_TIME = 2.5;
export const HAMMER_REACH_X = 15;
export const HAMMER_REACH_Y = 16;

// Enemies
export const BARREL_RADIUS = 5;
export const BARREL_SPEED_BASE = 56;
export const FIREBALL_SPEED_BASE = 36;
export const PIE_SPEED_BASE = 28;
export const SPRING_GRAVITY = 380;

// Scoring
export const SCORE_JUMP_SINGLE = 100;
export const SCORE_JUMP_DOUBLE = 300;
export const SCORE_SMASH_BARREL = 300;
export const SCORE_SMASH_FIREBALL = 500;
export const SCORE_SMASH_PIE = 500;
export const SCORE_RIVET = 100;
export const BONUS_ITEMS = {
  umbrella: { points: 300, label: '300' },
  purse: { points: 500, label: '500' },
  hat: { points: 800, label: '800' },
};
export const EXTRA_LIFE_SCORE = 7000;
export const STARTING_LIVES = 3;

// Stage IDs & order modes
export const STAGE_25M = '25m';
export const STAGE_50M = '50m';
export const STAGE_75M = '75m';
export const STAGE_100M = '100m';

export const STAGE_INFO = {
  [STAGE_25M]: { id: STAGE_25M, heightLabel: '25 M', title: 'GIRDERS', dkHeightStep: 1 },
  [STAGE_50M]: { id: STAGE_50M, heightLabel: '50 M', title: 'PIE FACTORY', dkHeightStep: 2 },
  [STAGE_75M]: { id: STAGE_75M, heightLabel: '75 M', title: 'ELEVATORS', dkHeightStep: 3 },
  [STAGE_100M]: { id: STAGE_100M, heightLabel: '100 M', title: 'RIVETS', dkHeightStep: 4 },
};

// Progression modes:
// 'us1981' matches original US arcade rotation (L1: 25,100; L2: 25,75,100; L3+: 25,50,75,100).
// 'full4' plays all 4 stages (25m -> 50m -> 75m -> 100m) on every level.
export function getStagesForLevel(level, mode = 'us1981') {
  if (mode === 'us1981') {
    if (level === 1) return [STAGE_25M, STAGE_100M];
    if (level === 2) return [STAGE_25M, STAGE_75M, STAGE_100M];
  }
  return [STAGE_25M, STAGE_50M, STAGE_75M, STAGE_100M];
}

export function getStartingBonus(level) {
  return Math.min(8000, 4000 + level * 1000);
}

// Game states
export const STATE_TITLE = 'title';
export const STATE_INTRO = 'intro';
export const STATE_HOW_HIGH = 'how_high';
export const STATE_PLAYING = 'playing';
export const STATE_DYING = 'dying';
export const STATE_STAGE_CLEAR = 'stage_clear';
export const STATE_FINALE = 'finale';
export const STATE_GAME_OVER = 'game_over';

export const STORAGE_KEY_HIGH_SCORE = 'dk_hd_high_score_v1';
export const STORAGE_KEY_SETTINGS = 'dk_hd_settings_v2';
