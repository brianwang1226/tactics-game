// The screenshot scenes behind ?shot=title|battle|boss|victory. Each one plays
// the real rules forward from a fresh mission on the given seed, then leaves
// the game in a fixed state, so the same seed always gives the same frame.
// No scene cheats: battle stages real moves; victory wins a real mission
// through attackUnit; boss opens the real third mission.

import { attackUnit, endUnitTurn, moveUnit, selectUnit, startMission, stepEnemyTurn } from './world.js';

/** Play one whole turn for the current unit, the way a simple player would:
 * walk toward the nearest foe, strike if in range, then pass. */
function autoplayUnitTurn(state, unit) {
  const foes = state.units.filter((u) => u.alive && u.side !== unit.side);
  if (foes.length === 0) return;
  let target = foes[0];
  for (const f of foes) {
    if (Math.abs(f.x - unit.x) + Math.abs(f.y - unit.y) < Math.abs(target.x - unit.x) + Math.abs(target.y - unit.y)) target = f;
  }
  const inRange = Math.abs(target.x - unit.x) + Math.abs(target.y - unit.y) <= unit.range;
  if (unit.heal && unit.side === 'player') {
    // The Cleric heals the most hurt ally in range, else fights.
    const hurt = state.units.filter((u) => u.alive && u.side === 'player' && u.hp < u.maxHp && u.id !== unit.id && Math.abs(u.x - unit.x) + Math.abs(u.y - unit.y) <= unit.range);
    if (hurt.length > 0) {
      hurt.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
      attackUnit(state, unit, hurt[0]);
    } else if (inRange) {
      attackUnit(state, unit, target);
    }
  } else if (inRange && !unit.acted) {
    attackUnit(state, unit, target);
  }
  if (!unit.moved && state.screen === 'battle') {
    let best = null;
    let bestD = Math.abs(target.x - unit.x) + Math.abs(target.y - unit.y);
    for (const k of state.reachable.keys()) {
      const [x, y] = k.split(',').map(Number);
      const d = Math.abs(target.x - x) + Math.abs(target.y - y);
      if (d < bestD) { bestD = d; best = { x, y }; }
    }
    if (best) moveUnit(state, unit, best.x, best.y);
    if (!unit.acted && state.screen === 'battle' && Math.abs(target.x - unit.x) + Math.abs(target.y - unit.y) <= unit.range) {
      attackUnit(state, unit, target);
    }
  }
}

/** March `unit` along its best reachable tile toward (tx, ty), real rules. */
function marchToward(state, unit, tx, ty) {
  selectUnit(state, unit);
  let best = null;
  let bestD = Math.abs(tx - unit.x) + Math.abs(ty - unit.y);
  for (const k of state.reachable.keys()) {
    const [x, y] = k.split(',').map(Number);
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d < bestD) { bestD = d; best = { x, y }; }
  }
  if (best) moveUnit(state, unit, best.x, best.y);
  return best !== null;
}

/** Advance the order until the unit of `kind` is current (enemies act for real). */
function advanceTo(state, kind) {
  let guard = 0;
  while (state.screen === 'battle' && guard < 60) {
    guard += 1;
    const cur = state.units.find((u) => u.id === state.order[state.orderIndex]);
    if (!cur) return false;
    if (cur.kind === kind) return true;
    if (cur.side === 'enemy') {
      stepEnemyTurn(state, cur);
      endUnitTurn(state);
    } else {
      endUnitTurn(state);
    }
  }
  return false;
}

/** Stage `name` on a fresh mission and return the state to draw. */
export function stageShot(name, state, seed) {
  void seed;
  if (name === 'title') {
    return state; // a fresh state is already on the title screen
  }
  if (name === 'victory') {
    startMission(state, 0);
    // Win mission 1 for real: every unit plays its turn until the Gloam is gone.
    let guard = 0;
    while (state.screen === 'battle' && guard < 500) {
      guard += 1;
      const cur = state.units.find((u) => u.id === state.order[state.orderIndex]);
      if (!cur) break;
      if (cur.side === 'enemy') stepEnemyTurn(state, cur);
      else {
        selectUnit(state, cur);
        autoplayUnitTurn(state, cur);
      }
      if (state.screen === 'battle') endUnitTurn(state);
    }
    return state;
  }
  if (name === 'boss') {
    startMission(state, 2);
    // March the wardens up toward the Hollow King and leave Ash selected,
    // her range ring showing against the boss and his guards.
    const king = state.units.find((u) => u.kind === 'king');
    if (advanceTo(state, 'bram')) {
      const bram = state.units.find((u) => u.kind === 'bram');
      marchToward(state, bram, king.x, king.y);
      endUnitTurn(state);
    }
    if (advanceTo(state, 'wren')) {
      const wren = state.units.find((u) => u.kind === 'wren');
      marchToward(state, wren, king.x, king.y);
      endUnitTurn(state);
    }
    if (advanceTo(state, 'ash')) {
      const ash = state.units.find((u) => u.kind === 'ash');
      marchToward(state, ash, king.x, king.y);
      selectUnit(state, ash);
    }
    return state;
  }
  // battle: a mid-fight frame on mission 1 — Bram has marched up and Wren is
  // selected, her move range (blue) and targets showing, before she moves.
  startMission(state, 0);
  if (advanceTo(state, 'bram')) {
    const bram = state.units.find((u) => u.kind === 'bram');
    const foe = state.units.find((u) => u.alive && u.side === 'enemy');
    marchToward(state, bram, foe.x, foe.y);
    endUnitTurn(state);
  }
  if (advanceTo(state, 'wren')) {
    const wren = state.units.find((u) => u.kind === 'wren');
    selectUnit(state, wren);
  }
  return state;
}
