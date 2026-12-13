// Ember Wardens — boot and game loop. The canvas is a fixed 1280x800 field
// scaled to the window. Enemy turns run on a short timer so the player can
// watch the Gloam move and strike; ?shot= stages a deterministic scene for
// screenshots and sets window.__shotReady when the frame is drawn.

import { FIELD } from './config.js';
import { attachInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { currentUnit, endUnitTurn, newState, startMission, stepEnemyTurn } from './world.js';
import { setMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '20261213', 10) || 20261213;
const shot = params.get('shot');

const state = newState(seed);
window.__game = state;

try {
  const best = window.localStorage.getItem('ember-wardens.best');
  state.best = best ? Number.parseInt(best, 10) : null;
} catch {
  state.best = null;
}

function saveBest() {
  if (state.screen === 'campaignWin') {
    const total = state.round;
    if (state.best === null || total < state.best) {
      state.best = total;
      try {
        window.localStorage.setItem('ember-wardens.best', String(total));
      } catch { /* private mode */ }
    }
  }
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = FIELD.width * dpr;
  canvas.height = FIELD.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

attachInput(canvas, state, () => { saveBest(); });

let enemyTimer = 0;
let last = performance.now();

function frame(now) {
  const dt = Math.min(now - last, 100);
  last = now;
  // Enemy phase: let the current foe act after a short beat, then pass on.
  if (state.screen === 'battle' && state.enemyActing) {
    enemyTimer += dt;
    if (enemyTimer > 420) {
      enemyTimer = 0;
      const cur = currentUnit(state);
      if (cur && cur.side === 'enemy') {
        sfx.enemy();
        stepEnemyTurn(state, cur);
        endUnitTurn(state);
      } else {
        state.enemyActing = false;
      }
    }
  } else {
    enemyTimer = 0;
  }
  // Damage numbers float up and fade.
  for (const d of state.dmgNumbers) d.ttl -= 1;
  state.dmgNumbers = state.dmgNumbers.filter((d) => d.ttl > 0);
  render(ctx, state);
  requestAnimationFrame(frame);
}

if (shot) {
  // Screenshot mode: stage the scene from the real rules, draw once, signal.
  stageShot(shot, state, seed);
  setMuted(true);
  render(ctx, state);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
