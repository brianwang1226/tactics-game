// Ember Wardens — all drawing: the grid, terrain, ranges, units, turn order,
// side panel, banners and screens. One canvas, one logical 1280x800 field.

import { BOARD, FONT, MISSIONS, PALETTE, PANEL } from './config.js';
import { aliveUnits, currentUnit, dist, key, tileAt } from './world.js';

const TILE = BOARD.tile;

function tileXY(x, y) {
  return { px: BOARD.x + x * TILE, py: BOARD.y + y * TILE };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = 'normal') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function hpBar(ctx, x, y, w, hp, maxHp) {
  ctx.fillStyle = PALETTE.hpBack;
  ctx.fillRect(x, y, w, 6);
  ctx.fillStyle = hp / maxHp > 0.35 ? PALETTE.good : PALETTE.hp;
  ctx.fillRect(x, y, w * Math.max(0, hp / maxHp), 6);
}

function drawUnitToken(ctx, u, px, py, r, selected) {
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fillStyle = u.color;
  ctx.fill();
  ctx.lineWidth = selected ? 4 : 2.5;
  ctx.strokeStyle = selected ? PALETTE.selected : (u.side === 'player' ? PALETTE.playerEdge : PALETTE.enemyEdge);
  ctx.stroke();
  if (u.boss) {
    ctx.beginPath();
    ctx.arc(px, py, r + 5, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.gold;
    ctx.stroke();
  }
  text(ctx, u.glyph, px, py + 1, r, '#f2ead8', 'center', 'bold');
  // Small HP bar under the token.
  hpBar(ctx, px - r, py + r + 4, r * 2, u.hp, u.maxHp);
  if (u.moved && u.acted && u.side === 'player') {
    text(ctx, '✓', px + r - 4, py - r + 2, 13, PALETTE.muted, 'center', 'bold');
  }
}

export function drawBoard(ctx, state) {
  for (let y = 0; y < BOARD.rows; y += 1) {
    for (let x = 0; x < BOARD.cols; x += 1) {
      const { px, py } = tileXY(x, y);
      const t = tileAt(state, x, y);
      ctx.fillStyle = t === 'T' ? PALETTE.forest : t === 'W' ? PALETTE.water : t === 'S' ? PALETTE.stone : t === 'L' ? PALETTE.lantern : ((x + y) % 2 === 0 ? PALETTE.grass : PALETTE.grassAlt);
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = PALETTE.gridLine;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
      if (t === 'T') {
        text(ctx, '♣', px + TILE / 2, py + TILE / 2, 26, '#7fae7a', 'center');
      } else if (t === 'L') {
        text(ctx, '✦', px + TILE / 2, py + TILE / 2 - 6, 24, PALETTE.gold, 'center');
        text(ctx, 'LANTERN', px + TILE / 2, py + TILE - 10, 8, PALETTE.gold, 'center');
      } else if (t === 'W') {
        text(ctx, '≈', px + TILE / 2, py + TILE / 2, 24, '#7fb8d8', 'center');
      } else if (t === 'S') {
        text(ctx, '▲', px + TILE / 2, py + TILE / 2, 22, '#8a8598', 'center');
      }
    }
  }
  // Column / row labels.
  for (let x = 0; x < BOARD.cols; x += 1) text(ctx, String.fromCharCode(65 + x), BOARD.x + x * TILE + TILE / 2, BOARD.y - 10, 11, PALETTE.muted, 'center');
  for (let y = 0; y < BOARD.rows; y += 1) text(ctx, String(y + 1), BOARD.x - 10, BOARD.y + y * TILE + TILE / 2, 11, PALETTE.muted, 'center');

  const selected = state.units.find((u) => u.id === state.selectedId) ?? null;
  const isCurrent = selected && state.order[state.orderIndex] === selected.id;
  // Move range (blue) and attack range on enemies (red) for the current unit.
  if (selected && selected.side === 'player' && isCurrent) {
    for (const k of state.reachable.keys()) {
      const [x, y] = k.split(',').map(Number);
      const { px, py } = tileXY(x, y);
      ctx.fillStyle = PALETTE.moveTile;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
    for (const t of state.targets) {
      const { px, py } = tileXY(t.x, t.y);
      ctx.fillStyle = PALETTE.attackTile;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#ff6b5e';
      ctx.lineWidth = 3;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
    // Attack-range ring: tiles the unit could strike from where it stands.
    if (!selected.acted) {
      ctx.strokeStyle = 'rgba(229, 83, 75, 0.35)';
      ctx.lineWidth = 1.5;
      for (let y = 0; y < BOARD.rows; y += 1) {
        for (let x = 0; x < BOARD.cols; x += 1) {
          if (dist(selected, { x, y }) === selected.range) {
            const { px, py } = tileXY(x, y);
            ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
          }
        }
      }
    }
  }
  // Hover tile.
  if (state.hover) {
    const { px, py } = tileXY(state.hover.x, state.hover.y);
    ctx.strokeStyle = 'rgba(242, 234, 216, 0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
  }
  // Units.
  for (const u of state.units) {
    if (!u.alive) continue;
    const { px, py } = tileXY(u.x, u.y);
    drawUnitToken(ctx, u, px + TILE / 2, py + TILE / 2 - 3, 21, selected && selected.id === u.id);
  }
  // Floating damage numbers.
  for (const d of state.dmgNumbers) {
    const { px, py } = tileXY(d.x, d.y);
    text(ctx, d.text, px + TILE / 2, py + 6 - (60 - d.ttl) * 0.5, 20, d.color, 'center', 'bold');
  }
}

function drawTurnOrder(ctx, state) {
  const barY = 14;
  const barH = 62;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 24, barY, 1232, barH, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'TURN ORDER', 40, barY + 16, 11, PALETTE.muted, 'left', 'bold');
  text(ctx, `ROUND ${state.round}`, 40, barY + 40, 15, PALETTE.text, 'left', 'bold');
  const cur = currentUnit(state);
  if (state.enemyActing) {
    text(ctx, '— ENEMY PHASE —', 640, barY + 31, 17, '#ff8a7a', 'center', 'bold');
  } else if (cur) {
    text(ctx, `${cur.name}'s turn`, 640, barY + 31, 17, PALETTE.gold, 'center', 'bold');
  }
  // Portraits in initiative order, left to right.
  let px = 880;
  for (const id of state.order) {
    const u = state.units.find((v) => v.id === id);
    if (!u || !u.alive) continue;
    const isCur = cur && cur.id === u.id;
    const cy = barY + barH / 2;
    ctx.beginPath();
    ctx.arc(px, cy, isCur ? 22 : 17, 0, Math.PI * 2);
    ctx.fillStyle = u.color;
    ctx.fill();
    ctx.lineWidth = isCur ? 4 : 2;
    ctx.strokeStyle = isCur ? PALETTE.selected : (u.side === 'player' ? PALETTE.playerEdge : PALETTE.enemyEdge);
    ctx.stroke();
    text(ctx, u.glyph, px, cy + 1, 16, '#f2ead8', 'center', 'bold');
    hpBar(ctx, px - 17, cy + 22, 34, u.hp, u.maxHp);
    px += 52;
    if (px > 1240) break;
  }
}

function drawPanel(ctx, state) {
  const { x, y, w, h } = PANEL;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  let cy = y + 22;
  text(ctx, state.mission ? state.mission.name : 'Ember Wardens', x + 18, cy, 18, PALETTE.text, 'left', 'bold');
  cy += 22;
  text(ctx, state.mission ? state.mission.sub : '', x + 18, cy, 12, PALETTE.muted);
  cy += 26;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.moveTo(x + 18, cy);
  ctx.lineTo(x + w - 18, cy);
  ctx.stroke();
  cy += 24;
  const selected = state.units.find((u) => u.id === state.selectedId) ?? null;
  if (selected) {
    drawUnitToken(ctx, selected, x + 40, cy + 14, 22, false);
    text(ctx, `${selected.name} — ${selected.cls ?? selected.name}`, x + 72, cy + 4, 16, PALETTE.text, 'left', 'bold');
    text(ctx, `HP ${selected.hp}/${selected.maxHp}   Move ${selected.move}   Range ${selected.range}   ${selected.heal ? `Heal ${selected.heal}` : `Damage ${selected.dmg}`}`, x + 72, cy + 24, 12, PALETTE.muted);
    cy += 52;
    const status = selected.side === 'player'
      ? (state.order[state.orderIndex] !== selected.id
        ? 'Waits for their turn — watch the order bar above.'
        : selected.moved && selected.acted ? 'Done this round' : selected.moved ? 'Moved — can still act' : selected.acted ? 'Acted — can still move' : 'Ready: move and act')
      : `${selected.name} is a foe — defeat it.`;
    text(ctx, status, x + 18, cy, 13, selected.side === 'player' ? PALETTE.good : PALETTE.bad);
    cy += 26;
    if (selected.side === 'player' && !selected.acted && state.targets.length > 0 && state.order[state.orderIndex] === selected.id) {
      text(ctx, selected.heal ? 'Click a hurt ally in range to heal.' : 'Click a red-ringed enemy to attack.', x + 18, cy, 12, PALETTE.gold);
      cy += 22;
    }
  } else {
    text(ctx, 'Click one of your wardens to see', x + 18, cy, 13, PALETTE.muted);
    cy += 20;
    text(ctx, 'its move range (blue) and targets (red).', x + 18, cy, 13, PALETTE.muted);
    cy += 26;
  }
  // Objective + counts.
  const foes = aliveUnits(state, 'enemy').length;
  const wardens = aliveUnits(state, 'player').length;
  text(ctx, `Objective: defeat all ${foes} Gloam left · Wardens standing: ${wardens}`, x + 18, cy + 8, 13, PALETTE.text);
  cy += 44;
  // Log.
  text(ctx, 'BATTLE LOG', x + 18, cy, 11, PALETTE.muted, 'left', 'bold');
  cy += 20;
  for (const line of state.log.slice(0, 5)) {
    text(ctx, line, x + 18, cy, 12, PALETTE.text);
    cy += 19;
  }
  // Buttons (hit rects live in input.js's BUTTONS, same coordinates).
  drawButton(ctx, { x: x + 18, y: y + h - 96, w: 200, h: 40 }, 'END TURN  (Space)', state.enemyActing ? '#555' : PALETTE.gold, state.enemyActing);
  drawButton(ctx, { x: x + 234, y: y + h - 96, w: 204, h: 40 }, 'HELP  (H)', PALETTE.blue, false);
  drawButton(ctx, { x: x + 18, y: y + h - 44, w: 200, h: 32 }, 'RESTART MISSION  (R)', PALETTE.muted, false);
  drawButton(ctx, { x: x + 234, y: y + h - 44, w: 204, h: 32 }, state.muted ? 'SOUND: OFF  (M)' : 'SOUND: ON  (M)', PALETTE.muted, false);
}

function drawButton(ctx, r, label, color, disabled) {
  ctx.fillStyle = disabled ? '#2a2438' : '#2e2742';
  roundRect(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, 13, disabled ? '#777' : color, 'center', 'bold');
}

function drawBanner(ctx, title, lines, buttons) {
  ctx.fillStyle = PALETTE.banner;
  ctx.fillRect(0, 0, 1280, 800);
  const w = 640;
  const h = 300 + buttons.length * 0;
  const x = (1280 - w) / 2;
  const y = 220;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, title, 640, y + 52, 34, PALETTE.gold, 'center', 'bold');
  let cy = y + 104;
  for (const line of lines) {
    text(ctx, line, 640, cy, 16, PALETTE.text, 'center');
    cy += 28;
  }
  for (const b of buttons) drawButton(ctx, b.rect, b.label, PALETTE.gold, false);
}

export function render(ctx, state) {
  ctx.clearRect(0, 0, 1280, 800);
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, 1280, 800);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  drawTurnOrder(ctx, state);
  drawBoard(ctx, state);
  drawPanel(ctx, state);
  // Footer hint.
  text(ctx, 'Click a warden · click a blue tile to move · click a red-ringed foe to attack · 1–4 select · Space end turn · Esc deselect', 24, 784, 12, PALETTE.muted);
  if (state.helpOpen) drawHelp(ctx);
  if (state.screen === 'missionWin') {
    drawBanner(ctx, 'MISSION COMPLETE!', [
      `${state.mission.name} is clear. ${state.kills} Gloam defeated in ${state.round} rounds.`,
      'Your wardens catch their breath and press on.',
    ], [{ rect: { x: 540, y: 460, w: 200, h: 44 }, label: 'NEXT MISSION →', id: 'next' }]);
  } else if (state.screen === 'campaignWin') {
    drawBanner(ctx, 'CINDRAL IS FREE!', [
      'The Hollow King is beaten. The last lantern burns bright again.',
      `${state.kills} Gloam defeated across ${MISSIONS.length} missions.`,
      state.best ? `Best campaign: ${state.best} rounds.` : '',
    ].filter(Boolean), [{ rect: { x: 540, y: 470, w: 200, h: 44 }, label: 'PLAY AGAIN', id: 'again' }]);
  } else if (state.screen === 'defeat') {
    drawBanner(ctx, 'THE WARDENS HAVE FALLEN', [
      'The Gloam closes in. The lantern gutters… but wardens rise again.',
      'Tip: keep Luma behind Bram, and let Wren shoot from the treeline.',
    ], [{ rect: { x: 540, y: 460, w: 200, h: 44 }, label: 'TRY AGAIN', id: 'retry' }]);
  }
}

function drawTitle(ctx, state) {
  // A painted backdrop: dark wood, lantern glow, the four wardens.
  const g = ctx.createRadialGradient(640, 300, 40, 640, 300, 520);
  g.addColorStop(0, '#4a3416');
  g.addColorStop(1, '#17131f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 800);
  text(ctx, '✦', 640, 190, 64, PALETTE.gold, 'center');
  text(ctx, 'EMBER WARDENS', 640, 290, 64, PALETTE.gold, 'center', 'bold');
  text(ctx, 'A turn-based tactics game — four wardens, one last lantern, and the Gloam.', 640, 348, 19, PALETTE.text, 'center');
  text(ctx, 'Defeat every enemy on three maps. Move, strike, heal — and mind the turn order.', 640, 380, 16, PALETTE.muted, 'center');
  // The four wardens, standing in order.
  const names = ['Bram · Vanguard', 'Wren · Ranger', 'Ash · Ember Mage', 'Luma · Cleric'];
  const colors = ['#4a7fb8', '#5fae6e', '#d97b2f', '#c9a7e8'];
  const glyphs = ['B', 'W', 'A', 'L'];
  for (let i = 0; i < 4; i += 1) {
    const cx = 430 + i * 140;
    ctx.beginPath();
    ctx.arc(cx, 470, 40, 0, Math.PI * 2);
    ctx.fillStyle = colors[i];
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.playerEdge;
    ctx.stroke();
    text(ctx, glyphs[i], cx, 471, 34, '#f2ead8', 'center', 'bold');
    text(ctx, names[i], cx, 528, 14, PALETTE.text, 'center');
  }
  text(ctx, 'CLICK TO BEGIN', 640, 610, 22, PALETTE.gold, 'center', 'bold');
  text(ctx, 'Mouse + keyboard · no network · sounds synthesised', 640, 650, 13, PALETTE.muted, 'center');
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(20, 14, 28, 0.88)';
  ctx.fillRect(0, 0, 1280, 800);
  const x = 340;
  const y = 150;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, 600, 440, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'HOW TO PLAY', 640, y + 40, 26, PALETTE.gold, 'center', 'bold');
  const lines = [
    'Each warden acts in turn order (top bar, fastest first).',
    'A warden may move once and act once each round.',
    'Click a warden: blue tiles are where it can move,',
    'red-ringed foes are in attack range. Click to strike.',
    'Bram tanks up front. Wren shoots far. Ash scorches',
    'neighbours. Luma heals hurt allies (click an ally).',
    'Forest gives +1 defence. Lanterns heal allies beside them.',
    'Win a mission by defeating every Gloam unit.',
    '',
    '1–4 select a warden · Space end turn · Esc deselect',
    'R restart mission · M mute · H close this help',
  ];
  let cy = y + 86;
  for (const line of lines) {
    text(ctx, line, 640, cy, 15, PALETTE.text, 'center');
    cy += 28;
  }
}
