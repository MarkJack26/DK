import {
  LOGICAL_WIDTH,
  LOGICAL_HEIGHT,
  GIRDER_THICKNESS,
  PLAYER_WIDTH,
  PLAYER_HEIGHT,
  PLAYER_RUN_SPEED,
  PLAYER_CLIMB_SPEED,
  PLAYER_JUMP_VY,
  GRAVITY,
  MAX_FALL_SPEED,
  MAX_SAFE_FALL_DROP,
  HAMMER_DURATION,
  HAMMER_REACH_X,
  HAMMER_REACH_Y,
  BARREL_RADIUS,
  BARREL_SPEED_BASE,
  FIREBALL_SPEED_BASE,
  PIE_SPEED_BASE,
  SPRING_GRAVITY,
  SCORE_JUMP_SINGLE,
  SCORE_JUMP_DOUBLE,
  SCORE_SMASH_BARREL,
  SCORE_SMASH_FIREBALL,
  SCORE_SMASH_PIE,
  SCORE_RIVET,
  BONUS_ITEMS,
  EXTRA_LIFE_SCORE,
  STARTING_LIVES,
  STAGE_25M,
  STAGE_50M,
  STAGE_75M,
  STAGE_100M,
  STATE_TITLE,
  STATE_INTRO,
  STATE_HOW_HIGH,
  STATE_PLAYING,
  STATE_DYING,
  STATE_STAGE_CLEAR,
  STATE_FINALE,
  STATE_GAME_OVER,
  getStagesForLevel,
  getStartingBonus,
} from './constants.js';

import {
  createStageLayout,
  getSegmentY,
  getSegmentSlope,
  isRivetGapAt,
  findSupportingSurface,
  findClimbableLadder,
} from './levels.js';

export class DonkeyKongEngine {
  constructor(options = {}) {
    this.rng = options.rng || Math.random;
    this.mode = options.mode || 'us1981'; // 'us1981' | 'full4'
    this.highScore = options.highScore || 0;

    this.state = STATE_TITLE;
    this.stateTimer = 0;
    this.globalTime = 0;

    this.score = 0;
    this.lives = STARTING_LIVES;
    this.extraLifeAwarded = false;
    this.level = 1;
    this.stageIndex = 0;
    this.stageOrder = getStagesForLevel(1, this.mode);
    this.bonus = getStartingBonus(1);
    this.bonusTickTimer = 0;

    this.layout = createStageLayout(STAGE_25M);
    this.resetStageEntities();
    this.events = [];
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  consumeEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  setMode(mode) {
    this.mode = mode === 'us1981' ? 'us1981' : 'full4';
  }

  /**
   * Authentic 1981 arcade "HOW HIGH CAN YOU GET?" step (25m per board played in the current level).
   * L=01: board 1 -> 1 (25m), board 2 -> 2 (50m).
   * L=02: boards 1..3 -> 1..3 (25m, 50m, 75m).
   * L=03+: boards 1..4 -> 1..4 (25m, 50m, 75m, 100m).
   */
  getHowHighStep() {
    return Math.max(1, Math.min(4, this.stageIndex + 1));
  }

  startNewGame(options = {}) {
    if (options.mode) this.setMode(options.mode);
    this.score = 0;
    this.lives = STARTING_LIVES;
    this.extraLifeAwarded = false;
    this.level = 1;
    this.stageIndex = 0;
    this.stageOrder = getStagesForLevel(1, this.mode);

    const startStage = options.startStage || this.stageOrder[0];
    if (options.startStage) {
      const idx = this.stageOrder.indexOf(options.startStage);
      this.stageIndex = idx >= 0 ? idx : 0;
    }

    this.loadStage(startStage);
    if (options.skipIntro) {
      this.state = STATE_PLAYING;
      this.stateTimer = 0;
    } else {
      this.state = STATE_INTRO;
      this.stateTimer = 2.2;
      this.emit('intro_start');
    }
  }

  skipCutscene() {
    if (this.state === STATE_INTRO) {
      this.state = STATE_HOW_HIGH;
      this.stateTimer = 1.4;
      this.emit('how_high');
    } else if (this.state === STATE_HOW_HIGH) {
      this.state = STATE_PLAYING;
      this.stateTimer = 0;
      this.emit('stage_start', { stageId: this.layout.id });
    }
  }

  loadStage(stageId) {
    this.layout = createStageLayout(stageId);
    this.bonus = getStartingBonus(this.level);
    this.bonusTickTimer = 0;
    this.resetStageEntities();
  }

  resetStageEntities() {
    const spawn = this.layout.playerSpawn;
    this.player = {
      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      facing: spawn.facing || 1,
      onGround: true,
      climbing: false,
      currentLadder: null,
      coyoteTimer: 0,
      fallStartY: spawn.y,
      hammerTimer: 0,
      hammerSwingPhase: 0,
      walkAnim: 0,
      climbAnim: 0,
      jumpClearedCount: 0,
      scoredEntitiesThisJump: new Set(),
      dead: false,
    };

    this.dk = {
      x: this.layout.dk.x,
      y: this.layout.dk.y,
      facing: this.layout.dk.facing || 1,
      pose: 'idle', // 'idle' | 'pound' | 'grab' | 'throw' | 'falling' | 'dizzy'
      poseTimer: 0,
      throwCooldown: 0.7,
      barrelCount: 0,
      collapseY: this.layout.dk.y,
      collapseVy: 0,
    };

    this.oilDrum = this.layout.oilDrum
      ? {
          x: this.layout.oilDrum.x,
          y: this.layout.oilDrum.y,
          lit: !!this.layout.oilDrum.alwaysLit,
          flamePhase: 0,
        }
      : null;

    this.rivets = (this.layout.rivets || []).map((r) => ({ ...r, removed: false, gapOpen: false }));
    this.hammers = (this.layout.hammers || []).map((h) => ({ ...h, taken: false }));
    this.bonusItems = (this.layout.bonusItems || []).map((b) => ({ ...b, taken: false }));

    this.conveyors = (this.layout.conveyors || []).map((c) => ({
      ...c,
      dir: c.baseDir,
      scrollOffset: 0,
    }));
    this.conveyorSwitchTimer = 6.5;

    this.elevators = [];
    for (const shaft of this.layout.elevatorShafts || []) {
      const span = shaft.maxY - shaft.minY;
      for (let i = 0; i < shaft.count; i++) {
        this.elevators.push({
          shaftId: shaft.id,
          x: shaft.x,
          halfWidth: shaft.halfWidth,
          y: shaft.minY + (span / shaft.count) * i,
          dir: shaft.dir,
          speed: shaft.speed,
          vy: shaft.dir * shaft.speed,
          minY: shaft.minY,
          maxY: shaft.maxY,
        });
      }
    }

    this.barrels = [];
    this.fireballs = [];
    this.pies = [];
    this.springs = [];
    this.nextEntityId = 1;

    this.fireballSpawnTimer = 2.0;
    this.pieSpawnTimer = 1.0;
    this.springSpawnTimer = 1.4;
    this.stepSoundTimer = 0;
    this.hammerBeatTimer = 0;

    // Seed initial fireballs on 50m/75m/100m
    if (this.layout.fireballSpawns && this.layout.fireballSpawns.length > 0) {
      for (const sp of this.layout.fireballSpawns) {
        this.spawnFireball(sp.x, sp.y, this.rng() < 0.5 ? -1 : 1);
      }
    }
  }

  getSlidingOffset(ladder) {
    if (!ladder.sliding) return 0;
    // Period 3.6s: extended (0) for 1.8s, retracts over 0.35s to -18px, stays retracted 1.1s, extends 0.35s
    const cycle = (this.globalTime + (ladder.phase || 0)) % 3.6;
    if (cycle < 1.8) return 0;
    if (cycle < 2.15) return -18 * ((cycle - 1.8) / 0.35);
    if (cycle < 3.25) return -18;
    return -18 * (1 - (cycle - 3.25) / 0.35);
  }

  addScore(points, popupX = null, popupY = null, label = null) {
    if (points <= 0) return;
    this.score += points;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this.emit('new_high_score', { highScore: this.highScore });
    }
    if (!this.extraLifeAwarded && this.score >= EXTRA_LIFE_SCORE) {
      this.extraLifeAwarded = true;
      this.lives += 1;
      this.emit('extra_life', { lives: this.lives, x: this.player.x, y: this.player.y - 18 });
    }
    if (popupX !== null && popupY !== null) {
      this.emit('score_popup', { x: popupX, y: popupY, text: label || String(points), points });
    }
  }

  getMaxFireballs() {
    if (this.layout.id === STAGE_25M) return Math.min(5, 2 + this.level);
    if (this.layout.id === STAGE_50M) return Math.min(5, 2 + this.level);
    if (this.layout.id === STAGE_75M) return Math.min(4, 2 + Math.floor(this.level / 2));
    return Math.min(6, 3 + this.level);
  }

  step(dt, input = {}) {
    this.globalTime += dt;

    if (this.state === STATE_TITLE || this.state === STATE_GAME_OVER) {
      return;
    }

    if (this.state === STATE_INTRO) {
      this.stateTimer -= dt;
      if (input.jumpPressed || input.startPressed) {
        this.skipCutscene();
        return;
      }
      if (this.stateTimer <= 0) {
        this.state = STATE_HOW_HIGH;
        this.stateTimer = 1.45;
        this.emit('how_high');
      }
      return;
    }

    if (this.state === STATE_HOW_HIGH) {
      this.stateTimer -= dt;
      if (input.jumpPressed || input.startPressed) {
        this.skipCutscene();
        return;
      }
      if (this.stateTimer <= 0) {
        this.state = STATE_PLAYING;
        this.emit('stage_start', { stageId: this.layout.id });
      }
      return;
    }

    if (this.state === STATE_DYING) {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.lives -= 1;
        if (this.lives <= 0) {
          this.state = STATE_GAME_OVER;
          this.emit('game_over', { score: this.score, highScore: this.highScore });
        } else {
          this.loadStage(this.layout.id);
          this.state = STATE_HOW_HIGH;
          this.stateTimer = 1.1;
          this.emit('how_high');
        }
      }
      return;
    }

    if (this.state === STATE_STAGE_CLEAR || this.state === STATE_FINALE) {
      this.stateTimer -= dt;
      // Rapidly count down remaining bonus into score
      if (this.bonus > 0) {
        const chunk = Math.min(this.bonus, Math.max(100, Math.ceil(this.bonus * dt * 2.5 / 100) * 100));
        this.bonus -= chunk;
        this.addScore(chunk);
      }
      if (this.state === STATE_FINALE) {
        if (this.dk.collapseY < 248) {
          this.dk.collapseVy = Math.min(220, this.dk.collapseVy + 380 * dt);
          this.dk.collapseY = Math.min(248, this.dk.collapseY + this.dk.collapseVy * dt);
        } else {
          this.dk.pose = 'dizzy';
        }
      }
      if (this.stateTimer <= 0) {
        if (this.bonus > 0) {
          this.addScore(this.bonus);
          this.bonus = 0;
        }
        this.advanceStage();
      }
      return;
    }

    // STATE_PLAYING
    this.updateBonusTimer(dt);
    if (this.state !== STATE_PLAYING) return;

    this.updateConveyors(dt);
    this.updateElevators(dt);
    this.updatePlayer(dt, input);
    if (this.state !== STATE_PLAYING) return;

    this.updateDKAndSpawners(dt);
    this.updateBarrels(dt);
    this.updateFireballs(dt);
    this.updatePies(dt);
    this.updateSprings(dt);

    this.checkPickupsAndRivets();
    this.checkHammerAndHazardCollisions();
    this.checkWinCondition();
  }

  advanceStage() {
    this.stageIndex += 1;
    if (this.stageIndex >= this.stageOrder.length) {
      this.level += 1;
      this.stageIndex = 0;
      this.stageOrder = getStagesForLevel(this.level, this.mode);
    }
    this.loadStage(this.stageOrder[this.stageIndex]);
    this.state = STATE_HOW_HIGH;
    this.stateTimer = 1.45;
    this.emit('how_high');
  }

  updateBonusTimer(dt) {
    this.bonusTickTimer += dt;
    if (this.bonusTickTimer >= 1.0) {
      this.bonusTickTimer -= 1.0;
      if (this.bonus > 0) {
        this.bonus = Math.max(0, this.bonus - 100);
        if (this.bonus === 0) {
          this.killPlayer('timeout');
        }
      }
    }
  }

  updateConveyors(dt) {
    if (this.conveyors.length === 0) return;
    this.conveyorSwitchTimer -= dt;
    if (this.conveyorSwitchTimer <= 0) {
      this.conveyorSwitchTimer = 6.5;
      for (const c of this.conveyors) {
        c.dir = -c.dir;
      }
    }
    for (const c of this.conveyors) {
      c.scrollOffset = (c.scrollOffset + c.dir * c.speed * dt) % 16;
    }
  }

  updateElevators(dt) {
    for (const el of this.elevators) {
      el.y += el.vy * dt;
      if (el.dir < 0 && el.y < el.minY) {
        el.y += (el.maxY - el.minY);
      } else if (el.dir > 0 && el.y > el.maxY) {
        el.y -= (el.maxY - el.minY);
      }
    }
  }

  getConveyorVxAt(segment) {
    if (!segment || !segment.conveyorId) return 0;
    const conv = this.conveyors.find((c) => c.id === segment.conveyorId);
    return conv ? conv.dir * conv.speed : 0;
  }

  updatePlayer(dt, input) {
    const p = this.player;
    const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const moveY = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    // Hammer countdown
    if (p.hammerTimer > 0) {
      p.hammerTimer = Math.max(0, p.hammerTimer - dt);
      p.hammerSwingPhase += dt * 11;
      this.hammerBeatTimer -= dt;
      if (this.hammerBeatTimer <= 0) {
        this.hammerBeatTimer = 0.24;
        this.emit('hammer_beat', { urgent: p.hammerTimer <= 2.5 });
      }
      if (p.hammerTimer === 0) {
        this.emit('hammer_end');
      }
    }

    const hasHammer = p.hammerTimer > 0;

    // Climbing logic (blocked while holding hammer)
    if (p.climbing && p.currentLadder) {
      const lad = p.currentLadder;
      const topY = lad.sliding ? lad.topY + this.getSlidingOffset(lad) : lad.topY;
      const effectiveBottomY = lad.sliding
        ? Math.min(lad.bottomY, lad.topY + lad.height + this.getSlidingOffset(lad))
        : lad.bottomY;

      p.x = lad.x;
      p.vx = 0;
      p.vy = 0;

      if (moveY !== 0) {
        p.y += moveY * PLAYER_CLIMB_SPEED * dt;
        p.climbAnim += dt * 9;
        this.stepSoundTimer -= dt;
        if (this.stepSoundTimer <= 0) {
          this.stepSoundTimer = 0.16;
          this.emit('climb_step');
        }
      }

      if (p.y <= topY) {
        p.y = topY;
        const surf = findSupportingSurface(this.layout, p.x, p.y, this.elevators, this.rivets, 6, 6);
        if (surf) p.y = surf.y;
        p.climbing = false;
        p.currentLadder = null;
        p.onGround = true;
        p.fallStartY = p.y;
      } else if (p.y >= effectiveBottomY) {
        p.y = effectiveBottomY;
        const surf = findSupportingSurface(this.layout, p.x, p.y, this.elevators, this.rivets, 6, 6);
        if (surf) p.y = surf.y;
        p.climbing = false;
        p.currentLadder = null;
        p.onGround = true;
        p.fallStartY = p.y;
      }
      return;
    }

    // Check entering a ladder when onGround (and no hammer)
    if (p.onGround && !hasHammer && moveY !== 0) {
      const match = findClimbableLadder(
        this.layout.ladders,
        p.x,
        p.y,
        moveY,
        (lad) => this.getSlidingOffset(lad),
        7
      );
      if (match) {
        p.climbing = true;
        p.currentLadder = match.ladder;
        p.x = match.ladder.x;
        p.vx = 0;
        p.vy = 0;
        p.onGround = false;
        // Nudge slightly into ladder so next frame doesn't immediately exit
        if (moveY < 0 && p.y >= match.bottomY - 1) {
          p.y = match.bottomY - 1.5;
        } else if (moveY > 0 && p.y <= match.topY + 1) {
          p.y = match.topY + 1.5;
        }
        return;
      }
    }

    // Surface detection
    const surf = p.vy >= 0
      ? findSupportingSurface(this.layout, p.x, p.y, this.elevators, this.rivets, 5, 5)
      : null;

    if (surf && p.vy >= 0) {
      if (!p.onGround) {
        // Landing check: check fall distance!
        const drop = surf.y - p.fallStartY;
        if (drop > MAX_SAFE_FALL_DROP) {
          this.killPlayer('fall');
          return;
        }
        this.awardJumpClearedBonus();
        this.emit('land');
      }

      p.onGround = true;
      p.coyoteTimer = 0.05;
      p.y = surf.y;
      p.vy = 0;
      p.fallStartY = p.y;

      // Apply conveyor velocity
      if (surf.type === 'girder' && surf.segment.conveyorId) {
        p.x += this.getConveyorVxAt(surf.segment) * dt;
      } else if (surf.type === 'elevator') {
        // Check lethal elevator bounds
        if (surf.elevator.y <= surf.elevator.minY + 2 || surf.elevator.y >= surf.elevator.maxY - 2) {
          this.killPlayer('elevator_crush');
          return;
        }
      }

      // Horizontal ground movement
      if (moveX !== 0) {
        p.facing = moveX;
        p.vx = moveX * PLAYER_RUN_SPEED;
        p.x += p.vx * dt;
        p.walkAnim += dt * 12;
        this.stepSoundTimer -= dt;
        if (this.stepSoundTimer <= 0) {
          this.stepSoundTimer = 0.14;
          this.emit('walk_step');
        }
        // Stick smoothly to sloped girders
        const newSurf = findSupportingSurface(this.layout, p.x, p.y, this.elevators, this.rivets, 5, 5);
        if (newSurf) {
          p.y = newSurf.y;
          p.fallStartY = p.y;
        } else {
          // Walked off an edge or into a rivet gap
          p.onGround = false;
          p.fallStartY = p.y;
        }
      } else {
        p.vx = 0;
      }
    } else {
      if (p.onGround) {
        p.onGround = false;
        p.fallStartY = p.y;
      }
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    // Jump trigger (cannot jump while holding hammer)
    const canJump = (p.onGround || p.coyoteTimer > 0) && !hasHammer;
    if (input.jumpPressed && canJump) {
      p.vy = PLAYER_JUMP_VY;
      p.vx = moveX * PLAYER_RUN_SPEED;
      if (moveX !== 0) p.facing = moveX;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.fallStartY = p.y;
      p.jumpClearedCount = 0;
      p.scoredEntitiesThisJump.clear();
      this.emit('jump');
    }

    // Airborne motion (arcade-accurate locked horizontal velocity)
    if (!p.onGround) {
      p.x += p.vx * dt;
      p.vy = Math.min(MAX_FALL_SPEED, p.vy + GRAVITY * dt);
      const prevY = p.y;
      p.y += p.vy * dt;

      // Check landing swept from prevY to p.y
      if (p.vy > 0) {
        const landing = findSupportingSurface(
          this.layout,
          p.x,
          p.y,
          this.elevators,
          this.rivets,
          Math.max(5, Math.ceil(p.y - prevY) + 2),
          4
        );
        if (landing && prevY <= landing.y + 4) {
          const drop = landing.y - p.fallStartY;
          if (drop > MAX_SAFE_FALL_DROP) {
            this.killPlayer('fall');
            return;
          }
          p.y = landing.y;
          p.vy = 0;
          p.onGround = true;
          p.fallStartY = p.y;
          this.awardJumpClearedBonus();
          this.emit('land');
        }
      }

      // Check jump-over scoring for active hazards below Jumpman
      this.trackJumpOverHazards();
    }

    // Clamp X inside playfield
    p.x = Math.max(6, Math.min(LOGICAL_WIDTH - 6, p.x));

    // Pit death (75m shaft or bottom fall)
    if (p.y > LOGICAL_HEIGHT + 4) {
      this.killPlayer('pit');
    }
  }

  trackJumpOverHazards() {
    const p = this.player;
    const hazards = [...this.barrels, ...this.fireballs, ...this.pies];
    for (const h of hazards) {
      const key = `${h.kind}_${h.id}`;
      if (p.scoredEntitiesThisJump.has(key)) continue;
      if (Math.abs(p.x - h.x) <= 7 && h.y > p.y && h.y - p.y <= 28) {
        p.scoredEntitiesThisJump.add(key);
        p.jumpClearedCount += 1;
      }
    }
  }

  awardJumpClearedBonus() {
    const p = this.player;
    if (p.jumpClearedCount <= 0) return;
    const pts = p.jumpClearedCount >= 2 ? SCORE_JUMP_DOUBLE : SCORE_JUMP_SINGLE;
    this.addScore(pts, p.x, p.y - 20, String(pts));
    this.emit('jump_score', { points: pts });
    p.jumpClearedCount = 0;
    p.scoredEntitiesThisJump.clear();
  }

  updateDKAndSpawners(dt) {
    const dk = this.dk;
    if (dk.poseTimer > 0) {
      dk.poseTimer -= dt;
      if (dk.poseTimer <= 0) dk.pose = 'idle';
    }

    if (this.oilDrum) {
      this.oilDrum.flamePhase += dt * 12;
    }

    // Stage 25m: Donkey Kong throws barrels
    if (this.layout.id === STAGE_25M) {
      dk.throwCooldown -= dt;
      if (dk.throwCooldown <= 0.45 && dk.pose === 'idle') {
        dk.pose = 'grab';
        dk.poseTimer = 0.45;
      }
      if (dk.throwCooldown <= 0) {
        dk.barrelCount += 1;
        const isFirstBlue = dk.barrelCount === 1 && this.oilDrum && !this.oilDrum.lit;
        const isBlue = isFirstBlue || (dk.barrelCount % 5 === 0);
        this.spawnBarrel(isBlue, isFirstBlue);
        dk.pose = 'throw';
        dk.poseTimer = 0.35;
        const baseInterval = Math.max(1.4, 2.7 - (this.level - 1) * 0.22);
        dk.throwCooldown = baseInterval + (this.rng() * 0.5 - 0.2);
      }
    }

    // Stage 50m: DK paces on top girder, cement pies spawn on conveyors, fireballs from oil drum
    if (this.layout.id === STAGE_50M) {
      if (this.layout.dk.patrolMinX !== undefined) {
        dk.x += dk.facing * 26 * dt;
        if (dk.x >= this.layout.dk.patrolMaxX) {
          dk.x = this.layout.dk.patrolMaxX;
          dk.facing = -1;
        } else if (dk.x <= this.layout.dk.patrolMinX) {
          dk.x = this.layout.dk.patrolMinX;
          dk.facing = 1;
        }
      }
      dk.pose = Math.sin(this.globalTime * 4) > 0.6 ? 'pound' : 'idle';
      this.pieSpawnTimer -= dt;
      if (this.pieSpawnTimer <= 0) {
        this.pieSpawnTimer = Math.max(1.8, 3.0 - (this.level - 1) * 0.22);
        if (this.pies.length < 7 + this.level) {
          this.spawnPie();
        }
      }
      this.fireballSpawnTimer -= dt;
      if (this.fireballSpawnTimer <= 0) {
        this.fireballSpawnTimer = 6.0;
        if (this.fireballs.length < this.getMaxFireballs() && this.oilDrum) {
          this.spawnFireball(this.oilDrum.x, this.oilDrum.y + 40, this.rng() < 0.5 ? -1 : 1);
        }
      }
    }

    // Stage 75m: Bouncing springs & periodic fireball cap maintenance
    if (this.layout.id === STAGE_75M) {
      dk.pose = Math.sin(this.globalTime * 4) > 0.7 ? 'throw' : 'idle';
      this.springSpawnTimer -= dt;
      if (this.springSpawnTimer <= 0) {
        this.springSpawnTimer = Math.max(1.3, 2.1 - (this.level - 1) * 0.18);
        this.spawnSpring();
      }
    }

    // Stage 100m: DK chest pound & periodic fireball respawn if smashed
    if (this.layout.id === STAGE_100M) {
      dk.pose = Math.sin(this.globalTime * 3.5) > 0.5 ? 'pound' : 'idle';
      this.fireballSpawnTimer -= dt;
      if (this.fireballSpawnTimer <= 0) {
        this.fireballSpawnTimer = 5.0;
        if (this.fireballs.length < this.getMaxFireballs()) {
          const spawns = this.layout.fireballSpawns;
          const sp = spawns[Math.floor(this.rng() * spawns.length)];
          this.spawnFireball(sp.x, sp.y, sp.x > 112 ? -1 : 1);
        }
      }
    }
  }

  spawnBarrel(blue = false, straightDrop = false) {
    const speed = BARREL_SPEED_BASE + (this.level - 1) * 7 + (blue ? 10 : 0);
    this.barrels.push({
      id: this.nextEntityId++,
      kind: 'barrel',
      x: straightDrop ? 26 : 52,
      y: 80,
      vx: straightDrop ? 0 : speed,
      vy: 0,
      speed,
      blue,
      state: straightDrop ? 'falling_straight' : 'rolling', // 'rolling' | 'falling' | 'ladder' | 'falling_straight'
      dir: 1,
      rot: 0,
      ladderTargetBottom: 0,
      checkedLadders: new Set(),
    });
    this.emit('barrel_throw', { blue });
  }

  spawnFireball(x, y, dir = 1) {
    const speed = FIREBALL_SPEED_BASE + (this.level - 1) * 4;
    this.fireballs.push({
      id: this.nextEntityId++,
      kind: 'fireball',
      x,
      y,
      dir,
      speed,
      climbing: false,
      ladder: null,
      climbDir: 0,
      targetY: y,
      animPhase: this.rng() * Math.PI * 2,
      ladderCooldown: 0.8,
    });
  }

  spawnPie() {
    // Pick a random conveyor to spawn a cement pie at its incoming end
    const conv = this.conveyors[Math.floor(this.rng() * this.conveyors.length)];
    if (!conv) return;
    const spawnX = conv.dir > 0 ? conv.x1 + 12 : conv.x2 - 12;
    this.pies.push({
      id: this.nextEntityId++,
      kind: 'pie',
      x: spawnX,
      y: conv.y,
      conveyorId: conv.id,
      vy: 0,
      falling: false,
    });
  }

  spawnSpring() {
    const cfg = this.layout.springConfig;
    this.springs.push({
      id: this.nextEntityId++,
      kind: 'spring',
      x: cfg.startX,
      y: cfg.startY - 12,
      vx: 56 + (this.level - 1) * 4,
      vy: -70,
      fallingShaft: false,
      bouncePhase: 0,
    });
    this.emit('spring_spawn');
  }

  updateBarrels(dt) {
    const toRemove = [];

    for (const b of this.barrels) {
      b.rot += (b.vx !== 0 ? b.vx : b.dir * 40) * dt * 0.25;

      if (b.state === 'falling_straight') {
        b.vy = Math.min(MAX_FALL_SPEED, b.vy + GRAVITY * dt * 0.8);
        b.y += b.vy * dt;
        if (this.oilDrum && b.y >= this.oilDrum.y - 4) {
          this.igniteOilDrum();
          toRemove.push(b.id);
        }
        continue;
      }

      if (b.state === 'ladder') {
        b.y += b.speed * 0.85 * dt;
        if (b.y >= b.ladderTargetBottom) {
          b.y = b.ladderTargetBottom;
          b.state = 'rolling';
          const surf = findSupportingSurface(this.layout, b.x, b.y, [], [], 6, 6);
          if (surf && surf.type === 'girder') {
            const slope = getSegmentSlope(surf.segment);
            b.dir = slope >= 0 ? 1 : -1;
          } else {
            b.dir = -b.dir;
          }
          b.vx = b.dir * b.speed;
        }
        continue;
      }

      if (b.state === 'falling') {
        b.vy = Math.min(MAX_FALL_SPEED, b.vy + GRAVITY * dt);
        b.x += b.vx * 0.25 * dt;
        b.y += b.vy * dt;
        const surf = findSupportingSurface(this.layout, b.x, b.y, [], [], 6, 4);
        if (surf && b.vy > 0) {
          b.y = surf.y;
          b.vy = 0;
          b.state = 'rolling';
          const slope = getSegmentSlope(surf.segment);
          if (Math.abs(slope) > 0.001) {
            b.dir = slope > 0 ? 1 : -1;
          } else {
            b.dir = -b.dir;
          }
          b.vx = b.dir * b.speed;
          b.checkedLadders.clear();
        }
        if (b.y > LOGICAL_HEIGHT + 12) {
          toRemove.push(b.id);
        }
        continue;
      }

      // Rolling on girder
      const surf = findSupportingSurface(this.layout, b.x, b.y, [], [], 5, 5);
      if (surf && surf.type === 'girder') {
        b.y = surf.y;
        const slope = getSegmentSlope(surf.segment);
        if (Math.abs(slope) > 0.001) {
          b.dir = slope > 0 ? 1 : -1;
        }
        b.vx = b.dir * b.speed;
        b.x += b.vx * dt;

        // Chance to descend a ladder (including broken ladders!)
        for (let idx = 0; idx < this.layout.ladders.length; idx++) {
          if (b.checkedLadders.has(idx)) continue;
          const lad = this.layout.ladders[idx];
          if (Math.abs(b.x - lad.x) <= 2.5 && Math.abs(b.y - lad.topY) <= 4) {
            b.checkedLadders.add(idx);
            const playerBelow = this.player.y > b.y + 10;
            const chance = b.blue ? 0.42 : (playerBelow ? 0.34 : 0.16);
            if (this.rng() < chance) {
              b.state = 'ladder';
              b.x = lad.x;
              b.vx = 0;
              b.ladderTargetBottom = lad.bottomY;
              break;
            }
          }
        }
      } else {
        b.state = 'falling';
        b.vy = 10;
      }

      // Check bottom oil drum or offscreen exit
      if (this.oilDrum && b.y >= this.oilDrum.y - 6 && b.x <= this.oilDrum.x + 10) {
        if (b.blue || !this.oilDrum.lit) {
          this.igniteOilDrum();
        }
        toRemove.push(b.id);
      } else if (b.x < -8 || b.x > LOGICAL_WIDTH + 8 || b.y > LOGICAL_HEIGHT + 8) {
        toRemove.push(b.id);
      }
    }

    if (toRemove.length > 0) {
      const deadSet = new Set(toRemove);
      this.barrels = this.barrels.filter((b) => !deadSet.has(b.id));
    }
  }

  igniteOilDrum() {
    if (!this.oilDrum) return;
    if (!this.oilDrum.lit) {
      this.oilDrum.lit = true;
      this.emit('oil_ignite', { x: this.oilDrum.x, y: this.oilDrum.y });
    }
    if (this.fireballs.length < this.getMaxFireballs()) {
      this.spawnFireball(this.oilDrum.x + 8, this.oilDrum.y, 1);
    }
  }

  updateFireballs(dt) {
    for (const f of this.fireballs) {
      f.animPhase += dt * 14;
      f.ladderCooldown = Math.max(0, f.ladderCooldown - dt);

      if (f.climbing && f.ladder) {
        f.x = f.ladder.x;
        f.y += f.climbDir * f.speed * 0.85 * dt;
        if ((f.climbDir < 0 && f.y <= f.targetY) || (f.climbDir > 0 && f.y >= f.targetY)) {
          f.y = f.targetY;
          f.climbing = false;
          f.ladder = null;
          f.ladderCooldown = 1.1;
          f.dir = this.player.x >= f.x ? 1 : -1;
        }
        continue;
      }

      const nextX = f.x + f.dir * f.speed * dt;
      const surf = findSupportingSurface(this.layout, nextX, f.y, [], this.rivets, 5, 5);

      if (surf && surf.type === 'girder' && !isRivetGapAt(this.rivets, nextX, surf.y, 6, true)) {
        f.x = nextX;
        f.y = surf.y;

        // Consider climbing a ladder toward Jumpman
        if (f.ladderCooldown <= 0) {
          const wantDir = this.player.y < f.y - 14 ? -1 : (this.player.y > f.y + 14 ? 1 : 0);
          if (wantDir !== 0) {
            const match = findClimbableLadder(
              this.layout.ladders,
              f.x,
              f.y,
              wantDir,
              (lad) => this.getSlidingOffset(lad),
              3.5
            );
            if (match && this.rng() < 0.45) {
              f.climbing = true;
              f.ladder = match.ladder;
              f.climbDir = wantDir;
              f.targetY = wantDir < 0 ? match.topY : match.bottomY;
              f.x = match.ladder.x;
            }
          }
        }
      } else {
        // Turn around at girder edge or rivet gap
        f.dir = -f.dir;
      }
    }
  }

  updatePies(dt) {
    const toRemove = [];
    for (const pie of this.pies) {
      const conv = this.conveyors.find((c) => c.id === pie.conveyorId);
      if (!conv) {
        toRemove.push(pie.id);
        continue;
      }
      pie.x += conv.dir * (PIE_SPEED_BASE + (this.level - 1) * 3) * dt;
      // Despawn when reaching end pulleys or center oil drum bin
      if (pie.x <= conv.x1 + 8 || pie.x >= conv.x2 - 8) {
        toRemove.push(pie.id);
      }
    }
    if (toRemove.length > 0) {
      const deadSet = new Set(toRemove);
      this.pies = this.pies.filter((p) => !deadSet.has(p.id));
    }
  }

  updateSprings(dt) {
    const cfg = this.layout.springConfig;
    if (!cfg) return;
    const toRemove = [];

    for (const s of this.springs) {
      s.bouncePhase += dt * 10;
      if (!s.fallingShaft) {
        s.x += s.vx * dt;
        s.vy += SPRING_GRAVITY * dt;
        s.y += s.vy * dt;
        if (s.y >= cfg.startY && s.x < cfg.fallX - 4) {
          s.y = cfg.startY;
          s.vy = -105;
          this.emit('spring_bounce', { x: s.x, y: s.y });
        }
        if (s.x >= cfg.fallX) {
          s.x = cfg.fallX;
          s.vx = 0;
          s.fallingShaft = true;
        }
      } else {
        s.vy = Math.min(220, s.vy + SPRING_GRAVITY * dt);
        s.y += s.vy * dt;
      }
      if (s.y > LOGICAL_HEIGHT + 12) {
        toRemove.push(s.id);
      }
    }

    if (toRemove.length > 0) {
      const deadSet = new Set(toRemove);
      this.springs = this.springs.filter((s) => !deadSet.has(s.id));
    }
  }

  checkPickupsAndRivets() {
    const p = this.player;

    // Hammers: must jump (be airborne, not standing or climbing) to grab!
    if (!p.onGround && !p.climbing) {
      for (const h of this.hammers) {
        if (h.taken) continue;
        if (Math.abs(p.x - h.x) <= 8 && Math.abs((p.y - 10) - h.y) <= 9) {
          h.taken = true;
          p.hammerTimer = HAMMER_DURATION;
          p.hammerSwingPhase = 0;
          this.hammerBeatTimer = 0;
          this.emit('hammer_pickup', { x: h.x, y: h.y });
        }
      }
    }

    // Pauline's bonus items
    for (const b of this.bonusItems) {
      if (b.taken) continue;
      if (Math.abs(p.x - b.x) <= 9 && Math.abs(p.y - b.y) <= 12) {
        b.taken = true;
        const info = BONUS_ITEMS[b.type] || { points: 300, label: '300' };
        this.addScore(info.points, b.x, b.y - 14, info.label);
        this.emit('item_pickup', { x: b.x, y: b.y, type: b.type, points: info.points });
      }
    }

    // 100m Rivets: walking or jumping across a rivet removes it!
    for (const r of this.rivets) {
      if (!r.removed && Math.abs(p.x - r.x) <= r.halfWidth + 2 && Math.abs(p.y - r.y) <= 6) {
        r.removed = true;
        this.addScore(SCORE_RIVET, r.x, r.y - 12, '100');
        this.emit('rivet_pop', { x: r.x, y: r.y });
      } else if (r.removed && !r.gapOpen && (Math.abs(p.x - r.x) > r.halfWidth + 2 || Math.abs(p.y - r.y) > 8)) {
        r.gapOpen = true;
      }
    }
  }

  checkHammerAndHazardCollisions() {
    const p = this.player;
    const hasHammer = p.hammerTimer > 0;
    const pCenterY = p.y - PLAYER_HEIGHT * 0.5;

    // Hammer smash box (alternates overhead and in front of Jumpman)
    const swingUp = Math.sin(p.hammerSwingPhase) > 0;
    const hammerX = swingUp ? p.x + p.facing * 4 : p.x + p.facing * 11;
    const hammerY = swingUp ? p.y - 18 : p.y - 7;

    // Check Barrels
    for (let i = this.barrels.length - 1; i >= 0; i--) {
      const b = this.barrels[i];
      const bCenterY = b.y - BARREL_RADIUS;
      if (hasHammer && Math.abs(hammerX - b.x) <= HAMMER_REACH_X && Math.abs(hammerY - bCenterY) <= HAMMER_REACH_Y) {
        this.barrels.splice(i, 1);
        this.addScore(SCORE_SMASH_BARREL, b.x, bCenterY - 8, '300');
        this.emit('smash', { x: b.x, y: bCenterY, points: SCORE_SMASH_BARREL });
        continue;
      }
      if (Math.abs(p.x - b.x) <= 6.5 && Math.abs(pCenterY - bCenterY) <= 8) {
        this.killPlayer('barrel');
        return;
      }
    }

    // Check Fireballs
    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const f = this.fireballs[i];
      const fCenterY = f.y - 5;
      if (hasHammer && Math.abs(hammerX - f.x) <= HAMMER_REACH_X && Math.abs(hammerY - fCenterY) <= HAMMER_REACH_Y) {
        this.fireballs.splice(i, 1);
        this.addScore(SCORE_SMASH_FIREBALL, f.x, fCenterY - 8, '500');
        this.emit('smash', { x: f.x, y: fCenterY, points: SCORE_SMASH_FIREBALL });
        continue;
      }
      if (Math.abs(p.x - f.x) <= 6 && Math.abs(pCenterY - fCenterY) <= 8) {
        this.killPlayer('fireball');
        return;
      }
    }

    // Check Pies
    for (let i = this.pies.length - 1; i >= 0; i--) {
      const pie = this.pies[i];
      const pieCenterY = pie.y - 4;
      if (hasHammer && Math.abs(hammerX - pie.x) <= HAMMER_REACH_X && Math.abs(hammerY - pieCenterY) <= HAMMER_REACH_Y) {
        this.pies.splice(i, 1);
        this.addScore(SCORE_SMASH_PIE, pie.x, pieCenterY - 8, '500');
        this.emit('smash', { x: pie.x, y: pieCenterY, points: SCORE_SMASH_PIE });
        continue;
      }
      if (Math.abs(p.x - pie.x) <= 6.5 && Math.abs(pCenterY - pieCenterY) <= 7) {
        this.killPlayer('pie');
        return;
      }
    }

    // Check Springs
    for (const s of this.springs) {
      if (Math.abs(p.x - s.x) <= 6 && Math.abs(pCenterY - (s.y - 5)) <= 8) {
        this.killPlayer('spring');
        return;
      }
    }

    // Touching Donkey Kong directly is fatal!
    const dk = this.dk;
    if (Math.abs(p.x - dk.x) <= 15 && Math.abs(p.y - dk.y) <= 18) {
      this.killPlayer('dk');
      return;
    }
  }

  checkWinCondition() {
    const p = this.player;
    if (this.layout.id === STAGE_100M) {
      const remaining = this.rivets.filter((r) => !r.removed).length;
      if (remaining === 0) {
        this.state = STATE_FINALE;
        this.stateTimer = 3.5;
        this.dk.pose = 'falling';
        this.dk.collapseY = this.dk.y;
        this.dk.collapseVy = 0;
        this.barrels = [];
        this.fireballs = [];
        this.emit('finale_win');
      }
      return;
    }

    const wz = this.layout.pauline.winZone;
    if (wz && p.onGround && p.x >= wz.x1 && p.x <= wz.x2 && Math.abs(p.y - wz.y) <= 4) {
      this.state = STATE_STAGE_CLEAR;
      this.stateTimer = 2.6;
      this.barrels = [];
      this.fireballs = [];
      this.pies = [];
      this.springs = [];
      this.emit('stage_clear', { stageId: this.layout.id });
    }
  }

  killPlayer(reason = 'hazard') {
    if (this.state !== STATE_PLAYING) return;
    this.state = STATE_DYING;
    this.stateTimer = 1.6;
    this.player.dead = true;
    this.player.hammerTimer = 0;
    this.emit('player_death', { reason, x: this.player.x, y: this.player.y });
  }
}
