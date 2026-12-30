import {
  STAGE_25M,
  STAGE_50M,
  STAGE_75M,
  STAGE_100M,
} from './constants.js';

/**
 * Compute exact Y on a girder segment at coordinate x.
 * Returns null if x is outside [seg.x1, seg.x2].
 */
export function getSegmentY(seg, x) {
  if (x < seg.x1 || x > seg.x2) return null;
  if (seg.x2 === seg.x1) return seg.y1;
  const t = (x - seg.x1) / (seg.x2 - seg.x1);
  return seg.y1 + t * (seg.y2 - seg.y1);
}

/**
 * Return the girder slope dy/dx (positive means slopes down to the right).
 */
export function getSegmentSlope(seg) {
  if (seg.x2 === seg.x1) return 0;
  return (seg.y2 - seg.y1) / (seg.x2 - seg.x1);
}

/**
 * Check if a point x on a girder is blocked by a removed rivet gap.
 */
export function isRivetGapAt(rivets, x, y, tolerance = 6, forEnemy = false) {
  if (!rivets || rivets.length === 0) return false;
  for (const r of rivets) {
    const active = forEnemy ? r.removed : r.gapOpen;
    if (!active) continue;
    if (Math.abs(y - r.y) <= tolerance && x >= r.x - r.halfWidth && x <= r.x + r.halfWidth) {
      return true;
    }
  }
  return false;
}

/**
 * Find the supporting surface (girder segment or active elevator) beneath (x, feetY).
 * `maxDrop` controls how far below `feetY` we look; `maxStepUp` handles walking up slopes.
 */
export function findSupportingSurface(levelData, x, feetY, elevators = [], rivets = [], maxStepUp = 5, maxDrop = 5) {
  let bestY = Infinity;
  let bestSurface = null;

  for (const seg of levelData.girders) {
    if (x < seg.x1 - 1 || x > seg.x2 + 1) continue;
    const clampedX = Math.max(seg.x1, Math.min(seg.x2, x));
    const sy = getSegmentY(seg, clampedX);
    if (sy === null) continue;
    if (isRivetGapAt(rivets, clampedX, sy, 6)) continue;

    const delta = sy - feetY;
    if (delta >= -maxStepUp && delta <= maxDrop && sy < bestY) {
      bestY = sy;
      bestSurface = { type: 'girder', y: sy, segment: seg, vx: seg.conveyorDir || 0 };
    }
  }

  for (const el of elevators) {
    if (x >= el.x - el.halfWidth && x <= el.x + el.halfWidth) {
      const delta = el.y - feetY;
      if (delta >= -maxStepUp - 2 && delta <= maxDrop + 3 && el.y < bestY) {
        bestY = el.y;
        bestSurface = { type: 'elevator', y: el.y, elevator: el, vx: 0, vy: el.vy };
      }
    }
  }

  return bestSurface;
}

/**
 * Find the highest girder surface strictly below `feetY` (for raycasting drops).
 */
export function findSurfaceBelow(levelData, x, feetY, elevators = [], rivets = []) {
  let bestY = Infinity;
  let bestSurface = null;

  for (const seg of levelData.girders) {
    if (x < seg.x1 || x > seg.x2) continue;
    const sy = getSegmentY(seg, x);
    if (sy === null || sy < feetY - 2) continue;
    if (isRivetGapAt(rivets, x, sy, 6)) continue;
    if (sy < bestY) {
      bestY = sy;
      bestSurface = { type: 'girder', y: sy, segment: seg };
    }
  }

  for (const el of elevators) {
    if (x >= el.x - el.halfWidth && x <= el.x + el.halfWidth && el.y >= feetY - 2) {
      if (el.y < bestY) {
        bestY = el.y;
        bestSurface = { type: 'elevator', y: el.y, elevator: el };
      }
    }
  }

  return bestSurface;
}

/**
 * Find a climbable ladder near (x, feetY) for climbing up or down.
 */
export function findClimbableLadder(ladders, x, feetY, direction, slidingOffsetFn = null, toleranceX = 6) {
  for (const lad of ladders) {
    if (lad.broken) continue;
    if (Math.abs(x - lad.x) > toleranceX) continue;

    const topY = lad.sliding ? lad.topY + (slidingOffsetFn ? slidingOffsetFn(lad) : 0) : lad.topY;
    const bottomY = lad.bottomY;
    // If sliding ladder hasn't extended all the way down yet, its effective bottom is topY + lad.length
    const effectiveBottomY = lad.sliding && slidingOffsetFn
      ? Math.min(lad.bottomY, lad.topY + lad.height + slidingOffsetFn(lad))
      : bottomY;

    if (direction < 0) {
      // Climbing UP: player feet are at or near bottomY..topY+2, and ladder actually reaches down to player
      if (feetY >= topY + 2 && feetY <= effectiveBottomY + 5) {
        return { ladder: lad, topY, bottomY: effectiveBottomY };
      }
    } else if (direction > 0) {
      // Climbing DOWN: player feet are at topY (or already inside ladder) above bottomY - 2
      if (feetY >= topY - 4 && feetY <= effectiveBottomY - 2) {
        return { ladder: lad, topY, bottomY: effectiveBottomY };
      }
    }
  }
  return null;
}

/**
 * Build fresh stage definition for a given stage ID.
 */
export function createStageLayout(stageId) {
  switch (stageId) {
    case STAGE_25M:
      return build25m();
    case STAGE_50M:
      return build50m();
    case STAGE_75M:
      return build75m();
    case STAGE_100M:
      return build100m();
    default:
      return build25m();
  }
}

function build25m() {
  return {
    id: STAGE_25M,
    theme: 'classic',
    girderColor: '#d9386a',
    girderHighlight: '#ff7096',
    ladderColor: '#40d9ff',
    playerSpawn: { x: 52, y: 248, facing: 1 },
    dk: { x: 34, y: 80, width: 32, height: 28, facing: 1 },
    pauline: { x: 108, y: 52, winZone: { x1: 88, x2: 144, y: 52 } },
    oilDrum: { x: 20, y: 248, alwaysLit: false },
    girders: [
      // Tier 0 (bottom)
      { id: 't0a', tier: 0, x1: 0, y1: 248, x2: 112, y2: 248 },
      { id: 't0b', tier: 0, x1: 112, y1: 248, x2: 224, y2: 241 },
      // Tier 1 (slopes down right)
      { id: 't1', tier: 1, x1: 0, y1: 210, x2: 208, y2: 216 },
      // Tier 2 (slopes up right)
      { id: 't2', tier: 2, x1: 16, y1: 184, x2: 224, y2: 175 },
      // Tier 3 (slopes down right)
      { id: 't3', tier: 3, x1: 0, y1: 141, x2: 208, y2: 149 },
      // Tier 4 (slopes up right)
      { id: 't4', tier: 4, x1: 16, y1: 116, x2: 224, y2: 108 },
      // Tier 5 (DK's tier)
      { id: 't5a', tier: 5, x1: 0, y1: 80, x2: 136, y2: 80 },
      { id: 't5b', tier: 5, x1: 136, y1: 80, x2: 208, y2: 84 },
      // Pauline platform
      { id: 'pauline', tier: 6, x1: 88, y1: 52, x2: 144, y2: 52 },
    ],
    ladders: [
      // Tier 0 -> 1
      { x: 88, topY: 213, bottomY: 248, broken: true, gapTop: 224, gapBottom: 237 },
      { x: 184, topY: 215, bottomY: 243, broken: false },
      // Tier 1 -> 2
      { x: 40, topY: 183, bottomY: 211, broken: false },
      { x: 104, topY: 180, bottomY: 213, broken: false },
      // Tier 2 -> 3
      { x: 72, topY: 144, bottomY: 182, broken: true, gapTop: 156, gapBottom: 169 },
      { x: 120, topY: 146, bottomY: 180, broken: false },
      { x: 184, topY: 148, bottomY: 177, broken: false },
      // Tier 3 -> 4
      { x: 40, topY: 115, bottomY: 143, broken: false },
      { x: 88, topY: 113, bottomY: 144, broken: false },
      { x: 168, topY: 110, bottomY: 147, broken: true, gapTop: 123, gapBottom: 135 },
      // Tier 4 -> 5
      { x: 96, topY: 80, bottomY: 113, broken: true, gapTop: 91, gapBottom: 103 },
      { x: 184, topY: 83, bottomY: 110, broken: false },
      // Tier 5 -> Pauline
      { x: 132, topY: 52, bottomY: 80, broken: false },
    ],
    hammers: [
      { id: 'h1', x: 10, y: 121 },
      { id: 'h2', x: 172, y: 195 },
    ],
    bonusItems: [],
    conveyors: [],
    elevatorShafts: [],
    rivets: [],
    fireballSpawns: [],
  };
}

function build50m() {
  return {
    id: STAGE_50M,
    theme: 'factory',
    girderColor: '#c93b5b',
    girderHighlight: '#ff758f',
    ladderColor: '#4be8ff',
    playerSpawn: { x: 46, y: 248, facing: 1 },
    dk: { x: 38, y: 88, width: 32, height: 28, facing: 1 },
    pauline: { x: 108, y: 52, winZone: { x1: 88, x2: 144, y: 52 } },
    oilDrum: { x: 112, y: 168, alwaysLit: true },
    girders: [
      // Tier 0
      { id: 't0', tier: 0, x1: 0, y1: 248, x2: 224, y2: 248 },
      // Tier 1 (conveyor halves + center hub)
      { id: 't1_l', tier: 1, x1: 0, y1: 208, x2: 104, y2: 208, conveyorId: 'c1_l' },
      { id: 't1_c', tier: 1, x1: 104, y1: 208, x2: 120, y2: 208 },
      { id: 't1_r', tier: 1, x1: 120, y1: 208, x2: 224, y2: 208, conveyorId: 'c1_r' },
      // Tier 2 (outer ledges + center oil drum platform)
      { id: 't2_l', tier: 2, x1: 0, y1: 168, x2: 56, y2: 168 },
      { id: 't2_c', tier: 2, x1: 72, y1: 168, x2: 152, y2: 168 },
      { id: 't2_r', tier: 2, x1: 168, y1: 168, x2: 224, y2: 168 },
      // Tier 3 (conveyor halves + center hub)
      { id: 't3_l', tier: 3, x1: 0, y1: 128, x2: 104, y2: 128, conveyorId: 'c3_l' },
      { id: 't3_c', tier: 3, x1: 104, y1: 128, x2: 120, y2: 128 },
      { id: 't3_r', tier: 3, x1: 120, y1: 128, x2: 224, y2: 128, conveyorId: 'c3_r' },
      // Tier 4 (DK deck)
      { id: 't4', tier: 4, x1: 0, y1: 88, x2: 224, y2: 88 },
      // Pauline
      { id: 'pauline', tier: 5, x1: 88, y1: 52, x2: 144, y2: 52 },
    ],
    ladders: [
      // Tier 0 -> 1
      { x: 24, topY: 208, bottomY: 248, broken: false },
      { x: 112, topY: 208, bottomY: 248, broken: false },
      { x: 200, topY: 208, bottomY: 248, broken: false },
      // Tier 1 -> 2
      { x: 36, topY: 168, bottomY: 208, broken: false },
      { x: 84, topY: 168, bottomY: 208, broken: false },
      { x: 140, topY: 168, bottomY: 208, broken: false },
      { x: 188, topY: 168, bottomY: 208, broken: false },
      // Tier 2 -> 3
      { x: 24, topY: 128, bottomY: 168, broken: false },
      { x: 80, topY: 128, bottomY: 168, broken: false },
      { x: 144, topY: 128, bottomY: 168, broken: false },
      { x: 200, topY: 128, bottomY: 168, broken: false },
      // Tier 3 -> 4 (retracting/sliding ladders)
      { x: 24, topY: 88, bottomY: 128, broken: false, sliding: true, height: 40, phase: 0 },
      { x: 200, topY: 88, bottomY: 128, broken: false, sliding: true, height: 40, phase: Math.PI },
      // Tier 4 -> Pauline
      { x: 132, topY: 52, bottomY: 88, broken: false },
    ],
    conveyors: [
      { id: 'c1_l', x1: 0, x2: 104, y: 208, baseDir: 1, speed: 18, pulleyX: 112 },
      { id: 'c1_r', x1: 120, x2: 224, y: 208, baseDir: -1, speed: 18, pulleyX: 112 },
      { id: 'c3_l', x1: 0, x2: 104, y: 128, baseDir: -1, speed: 19, pulleyX: 112 },
      { id: 'c3_r', x1: 120, x2: 224, y: 128, baseDir: 1, speed: 19, pulleyX: 112 },
    ],
    hammers: [
      { id: 'h1', x: 112, y: 188 },
      { id: 'h2', x: 40, y: 108 },
    ],
    bonusItems: [
      { id: 'b1', type: 'purse', x: 14, y: 168 },
      { id: 'b2', type: 'umbrella', x: 210, y: 168 },
      { id: 'b3', type: 'hat', x: 176, y: 88 },
    ],
    elevatorShafts: [],
    rivets: [],
    fireballSpawns: [
      { x: 112, y: 168 },
    ],
  };
}

function build75m() {
  return {
    id: STAGE_75M,
    theme: 'elevators',
    girderColor: '#d9386a',
    girderHighlight: '#ff7096',
    ladderColor: '#40d9ff',
    playerSpawn: { x: 24, y: 232, facing: 1 },
    dk: { x: 30, y: 88, width: 32, height: 28, facing: 1 },
    pauline: { x: 108, y: 52, winZone: { x1: 88, x2: 144, y: 52 } },
    oilDrum: null,
    girders: [
      // Left platforms
      { id: 'l_low', tier: 0, x1: 8, y1: 232, x2: 56, y2: 232 },
      { id: 'l_mid', tier: 1, x1: 8, y1: 176, x2: 52, y2: 176 },
      // Center island platforms
      { id: 'c_low', tier: 1, x1: 96, y1: 212, x2: 132, y2: 212 },
      { id: 'c_mid', tier: 2, x1: 96, y1: 168, x2: 132, y2: 168 },
      { id: 'c_high', tier: 3, x1: 96, y1: 128, x2: 132, y2: 128 },
      // Right stepped platforms
      { id: 'r_low', tier: 0, x1: 168, y1: 224, x2: 216, y2: 224 },
      { id: 'r_mid1', tier: 1, x1: 168, y1: 188, x2: 216, y2: 188 },
      { id: 'r_mid2', tier: 2, x1: 168, y1: 152, x2: 216, y2: 152 },
      { id: 'r_high', tier: 3, x1: 168, y1: 116, x2: 216, y2: 116 },
      // Top girders (DK + right top bridge)
      { id: 'top_dk', tier: 4, x1: 0, y1: 88, x2: 156, y2: 88 },
      { id: 'top_r', tier: 4, x1: 168, y1: 88, x2: 216, y2: 88 },
      // Pauline
      { id: 'pauline', tier: 5, x1: 88, y1: 52, x2: 144, y2: 52 },
    ],
    ladders: [
      // Left ladder
      { x: 24, topY: 176, bottomY: 232, broken: false },
      // Center island ladders
      { x: 104, topY: 168, bottomY: 212, broken: false },
      { x: 122, topY: 128, bottomY: 168, broken: false },
      // Right ladders
      { x: 204, topY: 188, bottomY: 224, broken: false },
      { x: 180, topY: 152, bottomY: 188, broken: false },
      { x: 204, topY: 116, bottomY: 152, broken: false },
      { x: 196, topY: 88, bottomY: 116, broken: false },
      // Top DK girder -> Pauline
      { x: 132, topY: 52, bottomY: 88, broken: false },
    ],
    elevatorShafts: [
      { id: 'el_up', x: 74, halfWidth: 10, dir: -1, speed: 24, minY: 96, maxY: 256, count: 2 },
      { id: 'el_dn', x: 150, halfWidth: 10, dir: 1, speed: 24, minY: 96, maxY: 256, count: 2 },
    ],
    springConfig: {
      startX: 52,
      startY: 88,
      fallX: 162,
    },
    hammers: [],
    bonusItems: [
      { id: 'b1', type: 'purse', x: 24, y: 176 },
      { id: 'b2', type: 'umbrella', x: 114, y: 168 },
      { id: 'b3', type: 'hat', x: 188, y: 188 },
    ],
    conveyors: [],
    rivets: [],
    fireballSpawns: [
      { x: 114, y: 212 },
      { x: 192, y: 224 },
    ],
  };
}

function build100m() {
  return {
    id: STAGE_100M,
    theme: 'rivets',
    girderColor: '#2d7ff9',
    girderHighlight: '#73b3ff',
    ladderColor: '#ffd447',
    playerSpawn: { x: 28, y: 248, facing: 1 },
    dk: { x: 112, y: 88, width: 34, height: 28, facing: 1, centered: true },
    pauline: { x: 108, y: 52, winZone: null }, // Win by removing all 8 rivets!
    oilDrum: null,
    girders: [
      { id: 't0', tier: 0, x1: 8, y1: 248, x2: 216, y2: 248 },
      { id: 't1', tier: 1, x1: 16, y1: 208, x2: 208, y2: 208 },
      { id: 't2', tier: 2, x1: 24, y1: 168, x2: 200, y2: 168 },
      { id: 't3', tier: 3, x1: 32, y1: 128, x2: 192, y2: 128 },
      { id: 't4', tier: 4, x1: 40, y1: 88, x2: 184, y2: 88 },
      { id: 'pauline', tier: 5, x1: 88, y1: 52, x2: 144, y2: 52 },
    ],
    ladders: [
      // Tier 0 -> 1
      { x: 20, topY: 208, bottomY: 248, broken: false },
      { x: 112, topY: 208, bottomY: 248, broken: false },
      { x: 204, topY: 208, bottomY: 248, broken: false },
      // Tier 1 -> 2
      { x: 28, topY: 168, bottomY: 208, broken: false },
      { x: 92, topY: 168, bottomY: 208, broken: false },
      { x: 132, topY: 168, bottomY: 208, broken: false },
      { x: 196, topY: 168, bottomY: 208, broken: false },
      // Tier 2 -> 3
      { x: 36, topY: 128, bottomY: 168, broken: false },
      { x: 112, topY: 128, bottomY: 168, broken: false },
      { x: 188, topY: 128, bottomY: 168, broken: false },
      // Tier 3 -> 4
      { x: 44, topY: 88, bottomY: 128, broken: false },
      { x: 180, topY: 88, bottomY: 128, broken: false },
    ],
    rivets: [
      { id: 'r1', x: 64, y: 208, halfWidth: 6, removed: false },
      { id: 'r2', x: 160, y: 208, halfWidth: 6, removed: false },
      { id: 'r3', x: 64, y: 168, halfWidth: 6, removed: false },
      { id: 'r4', x: 160, y: 168, halfWidth: 6, removed: false },
      { id: 'r5', x: 64, y: 128, halfWidth: 6, removed: false },
      { id: 'r6', x: 160, y: 128, halfWidth: 6, removed: false },
      { id: 'r7', x: 64, y: 88, halfWidth: 6, removed: false },
      { id: 'r8', x: 160, y: 88, halfWidth: 6, removed: false },
    ],
    hammers: [
      { id: 'h1', x: 112, y: 148 },
      { id: 'h2', x: 184, y: 188 },
    ],
    bonusItems: [
      { id: 'b1', type: 'umbrella', x: 40, y: 168 },
      { id: 'b2', type: 'purse', x: 184, y: 168 },
      { id: 'b3', type: 'hat', x: 112, y: 208 },
    ],
    conveyors: [],
    elevatorShafts: [],
    fireballSpawns: [
      { x: 188, y: 208 },
      { x: 40, y: 128 },
      { x: 180, y: 128 },
    ],
  };
}
