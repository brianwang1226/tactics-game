// Ember Wardens — the rules: grid, movement, combat, turn order, enemy AI,
// missions. Pure functions over a state object, so the headless sim test can
// drive them without a browser.

import { BOARD, ENEMIES, MISSIONS, WARDENS } from './config.js';
import { createRandom } from './random.js';

export const key = (x, y) => `${x},${y}`;
export const inBounds = (x, y) => x >= 0 && y < BOARD.cols && y >= 0 && y < BOARD.rows;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** A fresh state: title screen, no mission loaded. */
export function newState(seed = 20261213) {
  return {
    seed,
    rng: createRandom(seed),
    screen: 'title', // title | battle | missionWin | campaignWin | defeat | help
    helpOpen: false,
    missionIndex: 0,
    mission: null,
    units: [],
    round: 1,
    order: [],
    orderIndex: 0,
    selectedId: null,
    hover: null,
    reachable: new Map(),
    targets: [],
    log: [],
    dmgNumbers: [],
    enemyActing: false,
    kills: 0,
    turnsPlayed: 0,
    muted: false,
    best: null,
    nextId: 1,
  };
}

export function tileAt(state, x, y) {
  if (!state.mission) return '.';
  return state.mission.map[y][x];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) ?? null;
}

export function aliveUnits(state, side) {
  return state.units.filter((u) => u.alive && u.side === side);
}

export function terrainCost(state, unit, x, y) {
  const t = tileAt(state, x, y);
  if (t === 'W' || t === 'S') return unit.flying ? 1 : Infinity;
  if (t === 'T') return unit.flying ? 1 : 2;
  return 1;
}

/** All tiles the unit can reach this turn, as a Map key -> cost spent. */
export function computeReachable(state, unit) {
  const seen = new Map();
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  seen.set(key(unit.x, unit.y), 0);
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainCost(state, unit, nx, ny);
      if (!Number.isFinite(step)) continue;
      const total = cur.cost + step;
      if (total > unit.move) continue;
      const k = key(nx, ny);
      if (seen.has(k) && seen.get(k) <= total) continue;
      // No passing through other units; the unit's own tile is free.
      const occ = unitAt(state, nx, ny);
      if (occ && occ.id !== unit.id) continue;
      seen.set(k, total);
      queue.push({ x: nx, y: ny, cost: total });
    }
  }
  seen.delete(key(unit.x, unit.y));
  return seen;
}

/** Enemy (or, for the Cleric, ally) units the unit can attack from its tile. */
export function computeTargets(state, unit) {
  if (unit.acted) return [];
  const out = [];
  for (const other of state.units) {
    if (!other.alive) continue;
    if (other.side === unit.side) {
      // Only the Cleric targets allies, to heal them — and only hurt ones.
      if (unit.heal && other.id !== unit.id && other.hp < other.maxHp && dist(unit, other) <= unit.range) out.push(other);
      continue;
    }
    if (dist(unit, other) <= unit.range) out.push(other);
  }
  return out;
}

export function selectUnit(state, unit) {
  state.selectedId = unit ? unit.id : null;
  if (unit) {
    state.reachable = unit.moved ? new Map() : computeReachable(state, unit);
    state.targets = computeTargets(state, unit);
  } else {
    state.reachable = new Map();
    state.targets = [];
  }
}

export function currentUnit(state) {
  if (state.order.length === 0) return null;
  return state.units.find((u) => u.id === state.order[state.orderIndex]) ?? null;
}

export function isPlayerTurn(state) {
  const cur = currentUnit(state);
  return !!cur && cur.side === 'player' && state.screen === 'battle' && !state.enemyActing;
}

function log(state, text) {
  state.log.unshift(text);
  if (state.log.length > 6) state.log.length = 6;
}

function addDmgNumber(state, x, y, text, color) {
  state.dmgNumbers.push({ x, y, text, color, ttl: 60 });
}

/** Start mission `index` (0-based) with a fresh squad. */
export function startMission(state, index) {
  const mission = MISSIONS[index];
  state.missionIndex = index;
  state.mission = mission;
  state.units = [];
  state.nextId = 1;
  state.round = 1;
  state.kills = 0;
  state.turnsPlayed = 0;
  state.log = [];
  state.dmgNumbers = [];
  state.enemyActing = false;
  WARDENS.forEach((w, i) => {
    const [x, y] = mission.players[i];
    state.units.push({
      id: state.nextId++, kind: w.id, name: w.name, cls: w.cls, glyph: w.glyph,
      color: w.color, side: 'player', x, y, hp: w.hp, maxHp: w.hp,
      move: w.move, range: w.range, dmg: w.dmg, speed: w.speed,
      heal: w.heal ?? 0, alive: true, moved: false, acted: false, actions: 0,
    });
  });
  mission.enemies.forEach(([kind, x, y]) => {
    const e = ENEMIES[kind];
    state.units.push({
      id: state.nextId++, kind, name: e.name, glyph: e.glyph, color: e.color,
      side: 'enemy', x, y, hp: e.hp, maxHp: e.hp, move: e.move, range: e.range,
      dmg: e.dmg, speed: e.speed, flying: !!e.flying, boss: !!e.boss,
      alive: true, moved: false, acted: false, actions: 0,
    });
  });
  buildOrder(state);
  state.screen = 'battle';
  state.selectedId = null;
  state.reachable = new Map();
  state.targets = [];
  log(state, `${mission.name} — defeat every Gloam unit.`);
  // The first unit in the order acts first: select it if it is a warden,
  // otherwise the enemy phase opens.
  const first = currentUnit(state);
  if (first && first.side === 'player') selectUnit(state, first);
  else if (first) state.enemyActing = true;
}

/** Initiative order for a round: speed desc, players before enemies on ties. */
export function buildOrder(state) {
  const alive = state.units.filter((u) => u.alive);
  alive.sort((a, b) => (b.speed - a.speed) || (a.side === 'player' ? -1 : 1) || (a.id - b.id));
  state.order = alive.map((u) => u.id);
  state.orderIndex = 0;
  for (const u of alive) { u.moved = false; u.acted = false; }
}

function lanternHeal(state) {
  // Allies standing beside a lit lantern mend 2 HP at the start of a round.
  for (const u of aliveUnits(state, 'player')) {
    let near = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (inBounds(u.x + dx, u.y + dy) && tileAt(state, u.x + dx, u.y + dy) === 'L') near = true;
    }
    if (near && u.hp < u.maxHp) {
      const healed = Math.min(2, u.maxHp - u.hp);
      u.hp += healed;
      addDmgNumber(state, u.x, u.y, `+${healed}`, '#7fd08a');
    }
  }
}

/** Move the current player unit to a reachable tile. Returns true on success. */
export function moveUnit(state, unit, x, y) {
  if (!unit || unit.side !== 'player' || unit.moved) return false;
  if (state.order[state.orderIndex] !== unit.id) return false;
  if (!state.reachable.has(key(x, y))) return false;
  unit.x = x;
  unit.y = y;
  unit.moved = true;
  state.reachable = new Map();
  state.targets = computeTargets(state, unit);
  return true;
}

/** The current unit attacks (or, for the Cleric, heals) `target`. */
export function attackUnit(state, attacker, target) {
  if (!attacker || !target || attacker.acted || !target.alive) return false;
  if (state.order[state.orderIndex] !== attacker.id) return false;
  if (dist(attacker, target) > attacker.range) return false;
  if (target.side === attacker.side && !(attacker.heal && target.id !== attacker.id)) return false;
  attacker.acted = true;
  if (target.side === attacker.side) {
    // Cleric's heal.
    const healed = Math.min(attacker.heal, target.maxHp - target.hp);
    target.hp += healed;
    addDmgNumber(state, target.x, target.y, `+${healed}`, '#7fd08a');
    log(state, `${attacker.name} mends ${target.name} for ${healed}.`);
    selectUnit(state, attacker);
    return true;
  }
  let dmg = attacker.dmg;
  if (tileAt(state, target.x, target.y) === 'T') dmg = Math.max(1, dmg - 1);
  target.hp -= dmg;
  addDmgNumber(state, target.x, target.y, `-${dmg}`, '#f2c94c');
  log(state, `${attacker.name} hits ${target.name} for ${dmg}.`);
  if (attacker.kind === 'ash') {
    // Ember Mage: the blast scorches enemies standing beside the target.
    for (const other of aliveUnits(state, 'enemy')) {
      if (other.id !== target.id && dist(other, target) === 1) {
        other.hp -= 3;
        addDmgNumber(state, other.x, other.y, '-3', '#e8a04c');
        if (other.hp <= 0) killUnit(state, other);
      }
    }
  }
  if (target.hp <= 0) killUnit(state, target);
  state.targets = computeTargets(state, attacker);
  checkEnd(state);
  return true;
}

function killUnit(state, unit) {
  unit.alive = false;
  unit.hp = 0;
  if (unit.side === 'enemy') state.kills += 1;
  log(state, `${unit.name} falls.`);
  if (state.selectedId === unit.id) selectUnit(state, null);
}

/** Advance to the next unit in the order; wrap starts a new round. */
export function endUnitTurn(state) {
  const cur = currentUnit(state);
  if (cur) state.turnsPlayed += 1;
  state.selectedId = null;
  state.reachable = new Map();
  state.targets = [];
  state.enemyActing = false;
  state.orderIndex += 1;
  if (state.orderIndex >= state.order.length) {
    state.round += 1;
    lanternHeal(state);
    buildOrder(state);
  }
  const next = currentUnit(state);
  if (next) {
    if (next.side === 'player') selectUnit(state, next);
    else state.enemyActing = true;
  }
  checkEnd(state);
  return true;
}

/** Win when every enemy is dead; lose when every warden is dead. */
export function checkEnd(state) {
  if (state.screen !== 'battle') return;
  if (aliveUnits(state, 'enemy').length === 0) {
    state.screen = state.missionIndex >= MISSIONS.length - 1 ? 'campaignWin' : 'missionWin';
    state.selectedId = null;
    state.reachable = new Map();
    state.targets = [];
    log(state, state.screen === 'campaignWin' ? 'The Hollow King is beaten — Cindral is free!' : 'Mission complete!');
  } else if (aliveUnits(state, 'player').length === 0) {
    state.screen = 'defeat';
    state.selectedId = null;
    state.reachable = new Map();
    state.targets = [];
    log(state, 'Every warden has fallen.');
  }
}

/** One enemy's whole turn: move toward the nearest warden, then strike. */
export function stepEnemyTurn(state, enemy) {
  if (!enemy || !enemy.alive || enemy.side !== 'enemy') return;
  const players = aliveUnits(state, 'player');
  if (players.length === 0) return;
  // Boss: every third action it calls a hound to its side.
  enemy.actions += 1;
  if (enemy.boss && enemy.actions % 3 === 0) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
      const nx = enemy.x + dx;
      const ny = enemy.y + dy;
      if (inBounds(nx, ny) && tileAt(state, nx, ny) !== 'W' && tileAt(state, nx, ny) !== 'S' && !unitAt(state, nx, ny)) {
        const e = ENEMIES.hound;
        state.units.push({
          id: state.nextId++, kind: 'hound', name: e.name, glyph: e.glyph, color: e.color,
          side: 'enemy', x: nx, y: ny, hp: e.hp, maxHp: e.hp, move: e.move,
          range: e.range, dmg: e.dmg, speed: e.speed, alive: true, moved: true,
          acted: true, actions: 0,
        });
        log(state, 'The Hollow King calls a Gloam Hound!');
        break;
      }
    }
  }
  // Nearest warden by Manhattan distance.
  let target = players[0];
  for (const p of players) if (dist(enemy, p) < dist(enemy, target)) target = p;
  // Already in range? Strike at once.
  if (dist(enemy, target) <= enemy.range) {
    enemyStrike(state, enemy, target);
    return;
  }
  // Walk the reachable tile that gets closest to the target.
  const reach = computeReachable(state, enemy);
  let best = null;
  let bestD = dist(enemy, target);
  for (const k of reach.keys()) {
    const [x, y] = k.split(',').map(Number);
    const d = Math.abs(x - target.x) + Math.abs(y - target.y);
    if (d < bestD || (d === bestD && best && state.rng() < 0.5)) {
      bestD = d;
      best = { x, y };
    }
  }
  if (best) {
    enemy.x = best.x;
    enemy.y = best.y;
    enemy.moved = true;
  }
  if (dist(enemy, target) <= enemy.range) enemyStrike(state, enemy, target);
}

function enemyStrike(state, enemy, target) {
  let dmg = enemy.dmg;
  if (tileAt(state, target.x, target.y) === 'T') dmg = Math.max(1, dmg - 1);
  target.hp -= dmg;
  addDmgNumber(state, target.x, target.y, `-${dmg}`, '#e5534b');
  log(state, `${enemy.name} hits ${target.name} for ${dmg}.`);
  if (target.hp <= 0) killUnit(state, target);
  enemy.acted = true;
}

/** Skip the current player unit's remaining actions (Space / End Turn). */
export function skipUnitTurn(state) {
  if (!isPlayerTurn(state)) return false;
  endUnitTurn(state);
  return true;
}
