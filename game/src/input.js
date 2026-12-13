// Ember Wardens — keyboard and mouse input. Clicks are hit-tested against the
// same rectangles render.js draws, so what you see is what you can click.

import { BOARD, PANEL } from './config.js';
import { attackUnit, moveUnit, selectUnit, skipUnitTurn, startMission, unitAt } from './world.js';
import { setMuted, sfx } from './audio.js';

const TILE = BOARD.tile;

export const BUTTONS = {
  endTurn: { x: PANEL.x + 18, y: PANEL.y + PANEL.h - 96, w: 200, h: 40 },
  help: { x: PANEL.x + 234, y: PANEL.y + PANEL.h - 96, w: 204, h: 40 },
  restart: { x: PANEL.x + 18, y: PANEL.y + PANEL.h - 44, w: 200, h: 32 },
  sound: { x: PANEL.x + 234, y: PANEL.y + PANEL.h - 44, w: 204, h: 32 },
  next: { x: 540, y: 460, w: 200, h: 44 },
  again: { x: 540, y: 470, w: 200, h: 44 },
  retry: { x: 540, y: 460, w: 200, h: 44 },
};

function inRect(px, py, r) {
  return px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h;
}

function boardTile(px, py) {
  const x = Math.floor((px - BOARD.x) / TILE);
  const y = Math.floor((py - BOARD.y) / TILE);
  if (x < 0 || x >= BOARD.cols || y < 0 || y >= BOARD.rows) return null;
  return { x, y };
}

/** Wire canvas clicks and keys to the state. `onChange` runs after each action. */
export function attachInput(canvas, state, onChange) {
  function toLogical(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 800 / rect.height;
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  }

  function toggleMute() {
    state.muted = !state.muted;
    setMuted(state.muted);
    onChange();
  }

  canvas.addEventListener('click', (e) => {
    const { x, y } = toLogical(e);
    if (state.screen === 'title') {
      sfx.click();
      startMission(state, 0);
      onChange();
      return;
    }
    if (state.screen === 'missionWin' && inRect(x, y, BUTTONS.next)) {
      sfx.victory();
      startMission(state, state.missionIndex + 1);
      onChange();
      return;
    }
    if (state.screen === 'campaignWin' && inRect(x, y, BUTTONS.again)) {
      sfx.click();
      startMission(state, 0);
      onChange();
      return;
    }
    if (state.screen === 'defeat' && inRect(x, y, BUTTONS.retry)) {
      sfx.click();
      startMission(state, state.missionIndex);
      onChange();
      return;
    }
    if (state.screen !== 'battle') return;
    if (state.helpOpen) {
      state.helpOpen = false;
      onChange();
      return;
    }
    if (inRect(x, y, BUTTONS.help)) { state.helpOpen = true; sfx.click(); onChange(); return; }
    if (inRect(x, y, BUTTONS.sound)) { toggleMute(); return; }
    if (inRect(x, y, BUTTONS.restart)) {
      sfx.click();
      startMission(state, state.missionIndex);
      onChange();
      return;
    }
    if (inRect(x, y, BUTTONS.endTurn)) {
      if (skipUnitTurn(state)) { sfx.click(); onChange(); }
      return;
    }
    const tile = boardTile(x, y);
    if (!tile) return;
    state.hover = tile;
    const clicked = unitAt(state, tile.x, tile.y);
    const selected = state.units.find((u) => u.id === state.selectedId) ?? null;
    // Clicking a unit: select your warden, or attack/heal with the selected one.
    if (clicked) {
      if (selected && clicked.id !== selected.id && state.targets.some((t) => t.id === clicked.id)) {
        const wasHeal = clicked.side === selected.side;
        if (attackUnit(state, selected, clicked)) {
          if (wasHeal) sfx.heal();
          else { sfx.attack(); if (!clicked.alive) sfx.death(); }
        }
        onChange();
        return;
      }
      if (clicked.side === 'player' && !state.enemyActing) {
        selectUnit(state, clicked);
        sfx.select();
        onChange();
        return;
      }
      if (clicked.side === 'enemy') {
        selectUnit(state, clicked);
        sfx.select();
        onChange();
        return;
      }
    }
    // Clicking a blue tile moves the selected warden there.
    if (selected && selected.side === 'player' && state.reachable.has(`${tile.x},${tile.y}`)) {
      if (moveUnit(state, selected, tile.x, tile.y)) sfx.move();
      onChange();
      return;
    }
    // Clicking empty ground deselects.
    if (selected) {
      const cur = state.units.find((u) => u.id === state.order[state.orderIndex]);
      selectUnit(state, cur && cur.side === 'player' ? cur : null);
      onChange();
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    const { x, y } = toLogical(e);
    state.hover = boardTile(x, y);
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (state.screen === 'title' && (e.key === ' ' || e.key === 'Enter')) {
      startMission(state, 0);
      onChange();
      return;
    }
    if (state.screen === 'missionWin' && e.key === 'Enter') {
      startMission(state, state.missionIndex + 1);
      onChange();
      return;
    }
    if ((state.screen === 'defeat' || state.screen === 'campaignWin') && e.key === 'Enter') {
      startMission(state, state.screen === 'defeat' ? state.missionIndex : 0);
      onChange();
      return;
    }
    if (state.screen !== 'battle') return;
    if (e.key === 'h' || e.key === 'H') {
      state.helpOpen = !state.helpOpen;
      onChange();
      return;
    }
    if (e.key === 'm' || e.key === 'M') { toggleMute(); return; }
    if (state.helpOpen) {
      if (e.key === 'Escape') { state.helpOpen = false; onChange(); }
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      startMission(state, state.missionIndex);
      onChange();
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      if (skipUnitTurn(state)) { sfx.click(); onChange(); }
      return;
    }
    if (e.key === 'Escape') {
      const cur = state.units.find((u) => u.id === state.order[state.orderIndex]);
      selectUnit(state, cur && cur.side === 'player' ? cur : null);
      onChange();
      return;
    }
    const n = Number.parseInt(e.key, 10);
    if (n >= 1 && n <= 4) {
      const wardens = state.units.filter((u) => u.side === 'player' && u.alive);
      const w = wardens[n - 1];
      if (w) {
        selectUnit(state, w);
        sfx.select();
        onChange();
      }
    }
  });
}
