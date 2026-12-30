import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  FIXED_DT,
  STATE_TITLE,
  STATE_GAME_OVER,
  STORAGE_KEY_HIGH_SCORE,
  STORAGE_KEY_SETTINGS,
  STAGE_25M,
  STAGE_50M,
  STAGE_75M,
  STAGE_100M,
} from './constants.js';
import { DonkeyKongEngine } from './engine.js';
import { ArcadeRenderer } from './renderer.js';
import { ArcadeAudio } from './audio.js';

function loadHighScore() {
  try {
    const val = Number(localStorage.getItem(STORAGE_KEY_HIGH_SCORE) || '0');
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(score) {
  try {
    localStorage.setItem(STORAGE_KEY_HIGH_SCORE, String(score));
  } catch {
    // ignore storage errors
  }
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (!raw) return { muted: false, crt: true, mode: 'us1981' };
    const parsed = JSON.parse(raw);
    return {
      muted: !!parsed.muted,
      crt: parsed.crt !== false,
      mode: parsed.mode === 'full4' ? 'full4' : 'us1981',
    };
  } catch {
    return { muted: false, crt: true, mode: 'us1981' };
  }
}

function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

const canvas = document.getElementById('game-canvas');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const settings = loadSettings();
const engine = new DonkeyKongEngine({
  highScore: loadHighScore(),
  mode: settings.mode,
});
const renderer = new ArcadeRenderer(canvas);
renderer.setCrtEnabled(settings.crt);

const audio = new ArcadeAudio();
audio.setMuted(settings.muted);

let paused = false;

// UI controls
const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnSound = document.getElementById('btn-sound');
const btnCrt = document.getElementById('btn-crt');
const btnMode = document.getElementById('btn-mode');
const stageButtons = document.querySelectorAll('[data-stage]');

function syncUiButtons() {
  btnSound.textContent = audio.muted ? 'SOUND: OFF' : 'SOUND: ON';
  btnSound.setAttribute('aria-pressed', String(!audio.muted));
  btnCrt.textContent = renderer.crtEnabled ? 'CRT FX: ON' : 'CRT FX: OFF';
  btnCrt.setAttribute('aria-pressed', String(renderer.crtEnabled));
  btnMode.textContent = engine.mode === 'full4' ? 'ORDER: 25-100M' : 'ORDER: 1981 US';
  btnPause.textContent = paused ? 'RESUME (P)' : 'PAUSE (P)';
}

syncUiButtons();

// Input state
const keys = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
};
let jumpQueued = false;
let startQueued = false;

function blurActiveButton() {
  if (document.activeElement && document.activeElement.tagName === 'BUTTON') {
    document.activeElement.blur();
  }
}

function triggerStartOrRestart(startStage = null) {
  blurActiveButton();
  audio.unlock();
  paused = false;
  syncUiButtons();
  engine.startNewGame({
    mode: engine.mode,
    startStage: startStage || undefined,
    skipIntro: !!startStage,
  });
}

btnStart.addEventListener('click', () => triggerStartOrRestart());

btnPause.addEventListener('click', () => {
  blurActiveButton();
  if (engine.state === STATE_TITLE || engine.state === STATE_GAME_OVER) return;
  paused = !paused;
  syncUiButtons();
});

btnSound.addEventListener('click', () => {
  blurActiveButton();
  audio.unlock();
  audio.setMuted(!audio.muted);
  settings.muted = audio.muted;
  saveSettings(settings);
  syncUiButtons();
});

btnCrt.addEventListener('click', () => {
  blurActiveButton();
  renderer.setCrtEnabled(!renderer.crtEnabled);
  settings.crt = renderer.crtEnabled;
  saveSettings(settings);
  syncUiButtons();
});

btnMode.addEventListener('click', () => {
  blurActiveButton();
  const next = engine.mode === 'full4' ? 'us1981' : 'full4';
  engine.setMode(next);
  settings.mode = next;
  saveSettings(settings);
  syncUiButtons();
});

stageButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const stageId = btn.getAttribute('data-stage');
    if ([STAGE_25M, STAGE_50M, STAGE_75M, STAGE_100M].includes(stageId)) {
      triggerStartOrRestart(stageId);
    }
  });
});

// Keyboard handling
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
    e.preventDefault();
  }
  audio.unlock();

  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = true;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = true;
  if (code === 'ArrowUp' || code === 'KeyW') keys.up = true;
  if (code === 'ArrowDown' || code === 'KeyS') keys.down = true;

  if (code === 'Space' || code === 'KeyZ' || code === 'KeyK') {
    if (!e.repeat) {
      jumpQueued = true;
      if (engine.state === STATE_TITLE || engine.state === STATE_GAME_OVER) {
        startQueued = true;
      }
    }
    keys.jump = true;
  }

  if (code === 'Enter' && !e.repeat) {
    startQueued = true;
    if (engine.state === STATE_TITLE || engine.state === STATE_GAME_OVER) {
      triggerStartOrRestart();
      startQueued = false;
      jumpQueued = false;
    }
  }

  if (code === 'KeyP' && !e.repeat) {
    if (engine.state !== STATE_TITLE && engine.state !== STATE_GAME_OVER) {
      paused = !paused;
      syncUiButtons();
    }
  }

  if (code === 'KeyM' && !e.repeat) {
    audio.setMuted(!audio.muted);
    settings.muted = audio.muted;
    saveSettings(settings);
    syncUiButtons();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = false;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = false;
  if (code === 'ArrowUp' || code === 'KeyW') keys.up = false;
  if (code === 'ArrowDown' || code === 'KeyS') keys.down = false;
  if (code === 'Space' || code === 'KeyZ' || code === 'KeyK') keys.jump = false;
});

window.addEventListener('blur', () => {
  keys.left = false;
  keys.right = false;
  keys.up = false;
  keys.down = false;
  keys.jump = false;
});

// Touch / pointer arcade buttons
function bindHoldButton(id, keyName, isJump = false) {
  const el = document.getElementById(id);
  if (!el) return;
  const press = (ev) => {
    ev.preventDefault();
    audio.unlock();
    if (isJump) {
      jumpQueued = true;
      if (engine.state === STATE_TITLE || engine.state === STATE_GAME_OVER) {
        triggerStartOrRestart();
        jumpQueued = false;
        return;
      }
    }
    keys[keyName] = true;
    el.classList.add('active');
  };
  const release = (ev) => {
    ev.preventDefault();
    keys[keyName] = false;
    el.classList.remove('active');
  };
  el.addEventListener('pointerdown', press);
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('pointerleave', release);
}

bindHoldButton('pad-left', 'left');
bindHoldButton('pad-right', 'right');
bindHoldButton('pad-up', 'up');
bindHoldButton('pad-down', 'down');
bindHoldButton('pad-jump', 'jump', true);

// Main fixed-timestep loop
let lastTime = performance.now();
let accumulator = 0;

function tick(now) {
  const frameDt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  if (!paused) {
    if ((engine.state === STATE_TITLE || engine.state === STATE_GAME_OVER) && startQueued) {
      triggerStartOrRestart();
      startQueued = false;
      jumpQueued = false;
    }

    accumulator += frameDt;
    while (accumulator >= FIXED_DT) {
      const input = {
        left: keys.left,
        right: keys.right,
        up: keys.up,
        down: keys.down,
        jumpPressed: jumpQueued,
        startPressed: startQueued,
      };
      jumpQueued = false;
      startQueued = false;

      engine.step(FIXED_DT, input);
      const events = engine.consumeEvents();
      for (const ev of events) {
        if (ev.type === 'new_high_score') {
          saveHighScore(ev.highScore);
        }
      }
      audio.handleEvents(events);
      renderer.handleEvents(events);
      audio.updateBackgroundPulse(
        FIXED_DT,
        engine.state === 'playing',
        engine.player.hammerTimer > 0
      );

      accumulator -= FIXED_DT;
    }
  }

  renderer.render(engine, paused ? 0 : frameDt);

  if (paused) {
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 48px "Orbitron", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
    ctx.restore();
  }

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
