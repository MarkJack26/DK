import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FIXED_DT,
  STAGE_25M,
  STAGE_50M,
  STAGE_75M,
  STAGE_100M,
  STATE_PLAYING,
  STATE_DYING,
  STATE_STAGE_CLEAR,
  STATE_FINALE,
  STATE_GAME_OVER,
  getStagesForLevel,
} from '../public/js/constants.js';
import { createStageLayout, findSupportingSurface, findClimbableLadder } from '../public/js/levels.js';
import { DonkeyKongEngine } from '../public/js/engine.js';

function stepFrames(engine, count, inputFn = () => ({})) {
  for (let i = 0; i < count; i++) {
    engine.step(FIXED_DT, inputFn(i));
  }
}

test('Stage progression modes match Full 4-stage and 1981 US arcade rotation', () => {
  assert.deepEqual(getStagesForLevel(1, 'full4'), [STAGE_25M, STAGE_50M, STAGE_75M, STAGE_100M]);
  assert.deepEqual(getStagesForLevel(1, 'us1981'), [STAGE_25M, STAGE_100M]);
  assert.deepEqual(getStagesForLevel(2, 'us1981'), [STAGE_25M, STAGE_75M, STAGE_100M]);
  assert.deepEqual(getStagesForLevel(3, 'us1981'), [STAGE_25M, STAGE_50M, STAGE_75M, STAGE_100M]);
});

test('All 4 stage layouts have valid player spawns on solid surfaces', () => {
  for (const stageId of [STAGE_25M, STAGE_50M, STAGE_75M, STAGE_100M]) {
    const layout = createStageLayout(stageId);
    const surf = findSupportingSurface(layout, layout.playerSpawn.x, layout.playerSpawn.y);
    assert.ok(surf, `Spawn on ${stageId} must rest on a surface`);
    assert.ok(Math.abs(surf.y - layout.playerSpawn.y) < 1, `Spawn Y matches surface on ${stageId}`);
  }
});

test('Jumpman runs, climbs full ladders, and rejects broken ladders', () => {
  const engine = new DonkeyKongEngine({ rng: () => 0.99 });
  engine.startNewGame({ startStage: STAGE_25M, skipIntro: true });

  // Broken ladder at x=88 should NOT be climbable
  assert.equal(findClimbableLadder(engine.layout.ladders, 88, 248, -1), null);

  // Full ladder at x=184 should be climbable upward from Tier 0
  engine.player.x = 184;
  engine.player.y = 243.5;
  stepFrames(engine, 1, () => ({ up: true }));
  assert.equal(engine.player.climbing, true);

  // Climb all the way to Tier 1
  stepFrames(engine, 65, () => ({ up: true }));
  assert.equal(engine.player.climbing, false);
  assert.equal(engine.player.onGround, true);
  assert.ok(engine.player.y < 220, 'Jumpman reached Tier 1');
});

test('Jumpman scores +100 jumping a barrel and +300 jumping two hazards', () => {
  const engine = new DonkeyKongEngine({ rng: () => 0.99 });
  engine.startNewGame({ startStage: STAGE_25M, skipIntro: true });
  engine.player.x = 80;
  engine.player.y = 248;

  // Place a barrel ~16px ahead under Jumpman's upcoming jump apex
  engine.barrels.push({
    id: 999,
    kind: 'barrel',
    x: 96,
    y: 248,
    vx: 0,
    vy: 0,
    speed: 0,
    blue: false,
    state: 'rolling',
    dir: 1,
    rot: 0,
    checkedLadders: new Set(),
  });

  stepFrames(engine, 1, () => ({ right: true, jumpPressed: true }));
  stepFrames(engine, 40, () => ({ right: true }));
  assert.equal(engine.state, STATE_PLAYING);
  assert.equal(engine.score, 100);

  // Double jump-over test
  engine.player.x = 80;
  engine.player.y = 248;
  engine.barrels = [
    { id: 1001, kind: 'barrel', x: 95, y: 248, vx: 0, vy: 0, speed: 0, blue: false, state: 'rolling', dir: 1, rot: 0, checkedLadders: new Set() },
    { id: 1002, kind: 'barrel', x: 97, y: 248, vx: 0, vy: 0, speed: 0, blue: false, state: 'rolling', dir: 1, rot: 0, checkedLadders: new Set() },
  ];
  stepFrames(engine, 1, () => ({ right: true, jumpPressed: true }));
  stepFrames(engine, 40, () => ({ right: true }));
  assert.equal(engine.score, 400);
});

test('Hammer smashes barrels for +300 and fireballs for +500', () => {
  const engine = new DonkeyKongEngine({ rng: () => 0.99 });
  engine.startNewGame({ startStage: STAGE_25M, skipIntro: true });
  engine.player.x = 60;
  engine.player.y = 248;
  engine.player.hammerTimer = 5.0;
  engine.player.hammerSwingPhase = 0; // swinging down in front

  engine.barrels.push({
    id: 1,
    kind: 'barrel',
    x: 68,
    y: 248,
    vx: 0,
    vy: 0,
    speed: 60,
    blue: false,
    state: 'rolling',
    dir: 1,
    rot: 0,
    checkedLadders: new Set(),
  });

  stepFrames(engine, 2);
  assert.equal(engine.barrels.length, 0);
  assert.equal(engine.score, 300);

  engine.fireballs.push({
    id: 2,
    kind: 'fireball',
    x: 68,
    y: 248,
    dir: -1,
    speed: 0,
    climbing: false,
    animPhase: 0,
    ladderCooldown: 1,
  });
  stepFrames(engine, 2);
  assert.equal(engine.fireballs.length, 0);
  assert.equal(engine.score, 800);
});

test('Jumpman must jump to collect hammers and cannot grab them while walking', () => {
  const engine = new DonkeyKongEngine({ rng: () => 0.99 });
  engine.startNewGame({ startStage: STAGE_25M, skipIntro: true });

  // Place Jumpman on Tier 1 directly below hammer h2 (x: 172, y: 195)
  engine.player.x = 165;
  engine.player.y = 215;

  // Walk past underneath h2 without jumping
  stepFrames(engine, 25, () => ({ right: true }));
  assert.equal(engine.player.hammerTimer, 0, 'Walking under hammer must not collect it');
  assert.equal(engine.hammers[1].taken, false);

  // Move back under h2 and jump
  engine.player.x = 172;
  engine.player.y = 215;
  stepFrames(engine, 1, () => ({ jumpPressed: true }));
  stepFrames(engine, 25);
  assert.ok(engine.player.hammerTimer > 0, 'Jumping under hammer collects it');
  assert.equal(engine.hammers[1].taken, true);
});

test('Falling from a high girder causes fatal fall damage', () => {
  const engine = new DonkeyKongEngine({ rng: () => 0.99 });
  engine.startNewGame({ startStage: STAGE_25M, skipIntro: true });
  // Place Jumpman near right edge of Tier 1 (x=208, y=216) and walk off to Tier 0 (y=242)
  engine.player.x = 207;
  engine.player.y = 216;
  stepFrames(engine, 45, () => ({ right: true }));
  assert.equal(engine.state, STATE_DYING);
});

test('25m oil drum ignites from first blue barrel and spawns fireball', () => {
  const engine = new DonkeyKongEngine({ rng: () => 0.99 });
  engine.startNewGame({ startStage: STAGE_25M, skipIntro: true });
  assert.equal(engine.oilDrum.lit, false);

  stepFrames(engine, 180);
  assert.equal(engine.oilDrum.lit, true);
  assert.ok(engine.fireballs.length >= 1, 'Oil drum ignited and spawned fireball');
});

test('50m conveyors move Jumpman and spawn cement pies', () => {
  const engine = new DonkeyKongEngine({ rng: () => 0.5 });
  engine.startNewGame({ startStage: STAGE_50M, skipIntro: true });
  engine.player.x = 50;
  engine.player.y = 208;
  const startX = engine.player.x;
  stepFrames(engine, 30);
  assert.notEqual(engine.player.x, startX, 'Conveyor moves Jumpman horizontally');

  stepFrames(engine, 120);
  assert.ok(engine.pies.length >= 1, 'Cement pies spawn on 50m conveyors');
});

test('75m elevators carry Jumpman vertically and springs bounce along top girder', () => {
  const engine = new DonkeyKongEngine({ rng: () => 0.5 });
  engine.startNewGame({ startStage: STAGE_75M, skipIntro: true });

  const elUp = engine.elevators.find((e) => e.shaftId === 'el_up');
  elUp.y = 200;
  engine.player.x = elUp.x;
  engine.player.y = 200;

  stepFrames(engine, 30);
  assert.ok(engine.player.y < 190, 'Upward elevator carries Jumpman up');

  stepFrames(engine, 120);
  assert.ok(engine.springs.length >= 1, 'Bouncing springs spawn on 75m');
});

test('100m popping all 8 rivets triggers Finale win and awards extra life at 7000 pts', () => {
  const engine = new DonkeyKongEngine({ rng: () => 0.5 });
  engine.startNewGame({ startStage: STAGE_100M, skipIntro: true });

  // Remove 7 rivets directly, walk across the 8th
  for (let i = 0; i < 7; i++) {
    engine.rivets[i].removed = true;
    engine.rivets[i].gapOpen = true;
  }
  const last = engine.rivets[7];
  engine.player.x = last.x - 4;
  engine.player.y = last.y;
  engine.score = 6950;

  stepFrames(engine, 10, () => ({ right: true }));
  assert.equal(last.removed, true);
  assert.equal(engine.state, STATE_FINALE);
  assert.equal(engine.lives, 4, 'Extra life awarded on crossing 7000 points');
});

test('Reaching Pauline on 25m triggers Stage Clear and counts bonus into score', () => {
  const engine = new DonkeyKongEngine({ rng: () => 0.99 });
  engine.startNewGame({ startStage: STAGE_25M, skipIntro: true });
  engine.player.x = 110;
  engine.player.y = 52;
  engine.player.onGround = true;

  stepFrames(engine, 2);
  assert.equal(engine.state, STATE_STAGE_CLEAR);

  stepFrames(engine, 180);
  assert.ok(engine.score >= 4900, 'Bonus counted into score');
  assert.equal(engine.layout.id, STAGE_100M, 'Advanced to 100m stage in 1981 US order');
  assert.equal(engine.getHowHighStep(), 2, 'L=01 stage 2 shows 50m (2nd step) on HOW HIGH screen');
});

test('HOW HIGH screen increments by 25m per board across L=01, L=02, and L=03', () => {
  const engine = new DonkeyKongEngine({ rng: () => 0.99, mode: 'us1981' });
  engine.startNewGame({ skipIntro: true });

  // L=01: 25m (step 1) -> 100m (step 2)
  assert.equal(engine.level, 1);
  assert.equal(engine.getHowHighStep(), 1);
  engine.advanceStage();
  assert.equal(engine.layout.id, STAGE_100M);
  assert.equal(engine.getHowHighStep(), 2);

  // L=02: 25m (step 1) -> 75m (step 2) -> 100m (step 3)
  engine.advanceStage();
  assert.equal(engine.level, 2);
  assert.equal(engine.layout.id, STAGE_25M);
  assert.equal(engine.getHowHighStep(), 1);
  engine.advanceStage();
  assert.equal(engine.layout.id, STAGE_75M);
  assert.equal(engine.getHowHighStep(), 2);
  engine.advanceStage();
  assert.equal(engine.layout.id, STAGE_100M);
  assert.equal(engine.getHowHighStep(), 3);

  // L=03: 25m -> 50m -> 75m -> 100m (steps 1..4)
  engine.advanceStage();
  assert.equal(engine.level, 3);
  assert.equal(engine.getHowHighStep(), 1);
  engine.advanceStage();
  assert.equal(engine.layout.id, STAGE_50M);
  assert.equal(engine.getHowHighStep(), 2);
  engine.advanceStage();
  assert.equal(engine.layout.id, STAGE_75M);
  assert.equal(engine.getHowHighStep(), 3);
  engine.advanceStage();
  assert.equal(engine.layout.id, STAGE_100M);
  assert.equal(engine.getHowHighStep(), 4);
});

test('Losing last life transitions to GAME OVER', () => {
  const engine = new DonkeyKongEngine({ rng: () => 0.99 });
  engine.startNewGame({ startStage: STAGE_25M, skipIntro: true });
  engine.lives = 1;
  engine.killPlayer('barrel');
  assert.equal(engine.state, STATE_DYING);

  stepFrames(engine, 120);
  assert.equal(engine.state, STATE_GAME_OVER);
});
