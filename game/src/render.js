// Canvas rendering: hedge/stone maze with lantern light, readable
// pursuer state badges, full HUD from the first frame, menu/pause/result.
import { W, H, HUD_H, STAGES, TUNING } from './config.js';
import { clamp } from './random.js';

const FONT = '"Segoe UI", system-ui, sans-serif';
export function layout(maze) {
  const tile = Math.floor(Math.min((W - 40) / maze.cols, (H - HUD_H - 24) / maze.rows));
  return { tile, ox: Math.round((W - tile * maze.cols) / 2), oy: HUD_H + Math.round((H - HUD_H - tile * maze.rows) / 2) };
}
const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = Math.imul(h ^ (h >> 13), 1274126177); return ((h ^ (h >> 16)) >>> 0) / 4294967296; };

export function draw(ctx, run, time, muted) {
  const w = run.world;
  ctx.fillStyle = w ? w.stage.pal.sky : '#0b1a10';
  ctx.fillRect(0, 0, W, H);
  if (!w) return;
  const L = layout(w.maze);
  ctx.save();
  if (w.shake > 0) ctx.translate((Math.random() - 0.5) * w.shake * 14, (Math.random() - 0.5) * w.shake * 14);
  drawMaze(ctx, run, L, time);
  drawActors(ctx, run, L, time);
  drawDarkness(ctx, run, L);
  drawFx(ctx, run, L);
  ctx.restore();
  drawHud(ctx, run, muted);
  if (run.screen === 'menu') drawMenu(ctx, run, time);
  else if (run.screen === 'pause') drawPause(ctx);
  else if (run.screen === 'clear') drawClear(ctx, run);
  else if (run.screen === 'result') drawResult(ctx, run);
  else if (run.stageBanner > 0) drawBanner(ctx, run);
}

function drawMaze(ctx, run, L, time) {
  const w = run.world, m = w.maze, pal = w.stage.pal, t = L.tile;
  // ground slab + border glow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, L.ox - 10, L.oy - 8, t * m.cols + 20, t * m.rows + 18, 14); ctx.fill();
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const px = L.ox + x * t, py = L.oy + y * t;
    if (m.grid[y][x] === 0 || m.shiftGates.some(g => g.x === x && g.y === y)) {
      ctx.fillStyle = (x + y) % 2 ? pal.floor : pal.floorAlt;
      ctx.fillRect(px, py, t, t);
      if (hash2(x, y) > 0.82) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.beginPath(); ctx.arc(px + t * hash2(y, x), py + t * 0.7, 2, 0, 7); ctx.fill(); }
    }
  }
  // embers + oil
  for (const e of m.embers) {
    if (e.taken) continue;
    const px = L.ox + (e.x + 0.5) * t, py = L.oy + (e.y + 0.5) * t + Math.sin(time * 3 + e.x) * 2;
    const glow = ctx.createRadialGradient(px, py, 1, px, py, t * 0.55);
    glow.addColorStop(0, e.oil ? 'rgba(255,150,50,0.75)' : 'rgba(255,220,140,0.65)');
    glow.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(px, py, t * 0.55, 0, 7); ctx.fill();
    if (e.oil) { // oil flask
      ctx.fillStyle = '#ff9f43'; roundRect(ctx, px - 5, py - 3, 10, 12, 3); ctx.fill();
      ctx.fillStyle = '#7a3c10'; ctx.fillRect(px - 2.5, py - 8, 5, 6);
      ctx.fillStyle = '#fff3d6'; ctx.font = `bold 8px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('OIL', px, py + 7);
    } else {
      ctx.fillStyle = '#ffe9a8'; flame(ctx, px, py, t * 0.16, time + e.x * 1.7);
    }
  }
  // keys
  for (const k of m.keys) {
    if (k.taken) continue;
    const px = L.ox + (k.x + 0.5) * t, py = L.oy + (k.y + 0.5) * t + Math.sin(time * 2.4) * 3;
    const glow = ctx.createRadialGradient(px, py, 1, px, py, t * 0.9);
    glow.addColorStop(0, 'rgba(255,209,102,0.8)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(px, py, t * 0.9, 0, 7); ctx.fill();
    drawKey(ctx, px, py, t * 0.42, -0.6);
    ctx.fillStyle = '#fff7dd'; ctx.font = `bold ${Math.max(10, t * 0.26)}px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('KEY', px, py + t * 0.48);
  }
  // exit gate
  drawGate(ctx, run, L, time);
  // start marker
  const sx = L.ox + (m.start.x + 0.5) * t, sy = L.oy + (m.start.y + 0.5) * t;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx, sy, t * 0.34, 0, 7); ctx.stroke();
  // walls (hedge/stone blocks with lit tops)
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    if (m.grid[y][x] !== 1) continue;
    if (m.shiftGates.some(g => g.x === x && g.y === y)) continue;
    const px = L.ox + x * t, py = L.oy + y * t;
    ctx.fillStyle = pal.wallDark; ctx.fillRect(px, py + t * 0.16, t, t * 0.84);
    ctx.fillStyle = pal.wall; roundRect(ctx, px + 1, py + 1, t - 2, t * 0.82, Math.min(8, t * 0.2)); ctx.fill();
    ctx.fillStyle = pal.wallTop;
    for (let i = 0; i < 3; i++) {
      const bx = px + t * (0.22 + hash2(x * 3 + i, y) * 0.56), by = py + t * (0.2 + hash2(x, y * 3 + i) * 0.34);
      ctx.beginPath(); ctx.arc(bx, by, t * (0.09 + hash2(i, x + y) * 0.06), 0, 7); ctx.fill();
    }
    if (hash2(x + 40, y) > 0.9) { ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(px + t * 0.7, py + t * 0.3, 2.4, 0, 7); ctx.fill(); }
  }
  // shift gates: vine doors
  for (const g of m.shiftGates) {
    const px = L.ox + g.x * t, py = L.oy + g.y * t;
    ctx.strokeStyle = g.open ? 'rgba(159,232,112,0.95)' : '#5da244';
    ctx.lineWidth = Math.max(2, t * 0.07);
    ctx.setLineDash(g.open ? [5, 5] : []);
    roundRect(ctx, px + 3, py + 3, t - 6, t - 6, 7); ctx.stroke();
    ctx.setLineDash([]);
    if (!g.open) {
      ctx.strokeStyle = '#3f7d2e'; ctx.lineWidth = Math.max(2, t * 0.09);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(px + t * (0.25 + i * 0.25), py + 4);
        ctx.quadraticCurveTo(px + t * (0.4 + i * 0.2), py + t / 2, px + t * (0.25 + i * 0.25), py + t - 4);
        ctx.stroke();
      }
      ctx.fillStyle = '#9fe870'; ctx.beginPath(); ctx.arc(px + t / 2, py + t / 2, t * 0.11, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = '#c9ffb0'; ctx.font = `bold ${Math.max(9, t * 0.24)}px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('SHIFT', px + t / 2, py + t * 0.62);
    }
  }
}

function drawGate(ctx, run, L, time) {
  const w = run.world, m = w.maze, t = L.tile;
  const px = L.ox + m.exit.x * t, py = L.oy + m.exit.y * t;
  const open = w.keysHeld >= m.keys.length;
  const cx = px + t / 2, cy = py + t / 2;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, t * 1.5);
  glow.addColorStop(0, open ? 'rgba(255,255,220,0.95)' : 'rgba(255,209,102,0.45)');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, t * 1.5, 0, 7); ctx.fill();
  ctx.fillStyle = open ? '#fffbe8' : '#3a2c14';
  roundRect(ctx, px + t * 0.14, py + t * 0.05, t * 0.72, t * 0.92, t * 0.3); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  roundRect(ctx, px + t * 0.14, py + t * 0.05, t * 0.72, t * 0.92, t * 0.3); ctx.stroke();
  if (!open) {
    ctx.strokeStyle = '#c9a44a'; ctx.lineWidth = Math.max(2, t * 0.08);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(px + t * (0.32 + i * 0.18), py + t * 0.14); ctx.lineTo(px + t * (0.32 + i * 0.18), py + t * 0.88); ctx.stroke(); }
    ctx.fillStyle = '#ffd166'; roundRect(ctx, cx - t * 0.16, cy - t * 0.05, t * 0.32, t * 0.3, 4); ctx.fill();
    ctx.fillStyle = '#3a2c14'; ctx.beginPath(); ctx.arc(cx, cy + t * 0.08, t * 0.07, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = '#b8860b'; ctx.font = `bold ${Math.max(11, t * 0.3)}px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('EXIT', cx, cy + t * 0.1);
    for (let i = 0; i < 5; i++) {
      const a = time * 2 + i * 1.26;
      ctx.fillStyle = '#ffd166'; ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * t * 0.55, cy + Math.sin(a) * t * 0.55, 3, 0, 7); ctx.fill();
    }
  }
}

function drawActors(ctx, run, L, time) {
  const w = run.world, t = L.tile;
  for (const p of w.pursuers) drawPursuer(ctx, p, L, time);
  drawPlayer(ctx, run, L, time);
}

function badge(ctx, x, y, text, bg) {
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `bold 13px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5); ctx.textBaseline = 'alphabetic';
}

function drawPursuer(ctx, p, L, time) {
  const t = L.tile, px = L.ox + p.x * t, py = L.oy + p.y * t + Math.sin(p.bob) * 2;
  const s = t * 0.42;
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(px, py + s * 0.95, s * 0.8, s * 0.28, 0, 0, 7); ctx.fill();
  if (p.type === 'specter') {
    const grad = ctx.createLinearGradient(px, py - s, px, py + s);
    grad.addColorStop(0, 'rgba(224,170,255,0.95)'); grad.addColorStop(1, 'rgba(120,70,200,0.55)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py - s * 0.25, s * 0.78, Math.PI, 0);
    for (let i = 0; i <= 4; i++) {
      const wx = px + s * 0.78 - i * s * 0.39;
      ctx.quadraticCurveTo(wx - s * 0.1, py + s * (i % 2 ? 0.55 : 1.0), wx - s * 0.39, py + s * 0.8);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a1450';
    ctx.beginPath(); ctx.arc(px - s * 0.28, py - s * 0.3, s * 0.13, 0, 7); ctx.arc(px + s * 0.28, py - s * 0.3, s * 0.13, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px, py + s * 0.12, s * 0.16, s * 0.24, 0, 0, 7); ctx.fill();
  } else {
    // Warden: hooded brute with lantern-red eyes and a key ring
    ctx.fillStyle = '#5c2e1e';
    ctx.beginPath(); ctx.moveTo(px - s * 0.85, py + s); ctx.quadraticCurveTo(px - s * 0.95, py - s * 0.7, px, py - s * 1.05);
    ctx.quadraticCurveTo(px + s * 0.95, py - s * 0.7, px + s * 0.85, py + s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a3f27';
    ctx.beginPath(); ctx.arc(px, py - s * 0.42, s * 0.58, 0, 7); ctx.fill();
    ctx.fillStyle = '#1d0f08';
    ctx.beginPath(); ctx.arc(px, py - s * 0.36, s * 0.42, 0, 7); ctx.fill();
    const eye = p.state === 'chase' ? '#ff4040' : '#ffb347';
    ctx.fillStyle = eye;
    ctx.beginPath(); ctx.arc(px - s * 0.17, py - s * 0.42, s * 0.09, 0, 7); ctx.arc(px + s * 0.17, py - s * 0.42, s * 0.09, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c9a44a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(px + p.facing * s * 0.85, py + s * 0.35, s * 0.22, 0, 7); ctx.stroke();
    drawKey(ctx, px + p.facing * s * 0.85, py + s * 0.62, s * 0.34, 0.4);
  }
  // readable state badge
  const by = py - s * 1.45;
  if (p.state === 'chase') badge(ctx, px, by, '!', '#d92b2b');
  else if (p.state === 'search') badge(ctx, px, by, '?', '#e08a00');
  else if (p.state === 'stunned') {
    badge(ctx, px, by, '★', '#7a5af8');
    for (let i = 0; i < 3; i++) {
      const a = time * 5 + i * 2.1;
      ctx.fillStyle = '#ffe9a8'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('✦', px + Math.cos(a) * s * 0.85, py - s * 0.8 + Math.sin(a) * 6);
    }
  } else badge(ctx, px, by, '·', 'rgba(70,90,110,0.9)');
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = `bold ${Math.max(9, t * 0.23)}px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(p.type === 'specter' ? 'SPECTER' : 'WARDEN', px, py + s * 1.35);
}

function drawPlayer(ctx, run, L, time) {
  const w = run.world, p = w.player, t = L.tile;
  const px = L.ox + p.x * t, py = L.oy + p.y * t;
  const s = t * 0.42, bob = p.moving ? Math.abs(Math.sin(p.stepPhase)) * 3 : Math.sin(time * 2.2) * 1.2;
  if (p.invuln > 0 && Math.floor(time * 9) % 2 === 0) ctx.globalAlpha = 0.45;
  // lantern glow
  const glowR = t * (2.1 + (w.flareFx > 0 ? w.flareFx * 6 : 0) + Math.sin(time * 7) * 0.08);
  const glow = ctx.createRadialGradient(px, py, 2, px, py, glowR);
  glow.addColorStop(0, 'rgba(255,214,120,0.55)'); glow.addColorStop(0.5, 'rgba(255,180,80,0.18)'); glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(px, py, glowR, 0, 7); ctx.fill();
  if (w.flareFx > 0) {
    const fr = (0.55 - w.flareFx) / 0.55 * TUNING.flareRadius * t;
    ctx.strokeStyle = `rgba(255,233,168,${w.flareFx / 0.55})`; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(px, py, Math.max(4, fr), 0, 7); ctx.stroke();
    ctx.strokeStyle = `rgba(255,160,60,${w.flareFx / 0.55 * 0.8})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, Math.max(2, fr * 0.72), 0, 7); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(px, py + s * 0.98, s * 0.75, s * 0.26, 0, 0, 7); ctx.fill();
  // teal cloak
  ctx.fillStyle = '#14666b';
  ctx.beginPath(); ctx.moveTo(px - s * 0.8, py + s - bob * 0.3);
  ctx.quadraticCurveTo(px - s * 0.9, py - s * 0.65 - bob, px, py - s * 1.05 - bob);
  ctx.quadraticCurveTo(px + s * 0.9, py - s * 0.65 - bob, px + s * 0.8, py + s - bob * 0.3);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1b8a91';
  ctx.beginPath(); ctx.arc(px, py - s * 0.45 - bob, s * 0.56, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(px, py - s * 0.38 - bob, s * 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#263238';
  const ex = clamp(p.faceX, -1, 1) * s * 0.12, ey = clamp(p.faceY, -1, 1) * s * 0.08;
  ctx.beginPath(); ctx.arc(px - s * 0.15 + ex, py - s * 0.42 - bob + ey, s * 0.07, 0, 7);
  ctx.arc(px + s * 0.15 + ex, py - s * 0.42 - bob + ey, s * 0.07, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px + ex, py - s * 0.24 - bob + ey, s * 0.16, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // scarf + lantern in hand
  ctx.fillStyle = '#ffd166'; roundRect(ctx, px - s * 0.42, py - s * 0.08 - bob, s * 0.84, s * 0.24, 5); ctx.fill();
  const lx = px + (p.faceX >= 0 ? 1 : -1) * s * 0.95, ly = py + s * 0.25 - bob + Math.sin(time * 3.2) * 2;
  ctx.strokeStyle = '#5a4020'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(px + (p.faceX >= 0 ? 1 : -1) * s * 0.55, py + s * 0.05 - bob); ctx.lineTo(lx, ly - s * 0.34); ctx.stroke();
  ctx.fillStyle = '#3a2c14'; roundRect(ctx, lx - s * 0.24, ly - s * 0.34, s * 0.48, s * 0.66, 5); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; roundRect(ctx, lx - s * 0.15, ly - s * 0.24, s * 0.3, s * 0.46, 4); ctx.fill();
  flame(ctx, lx, ly, s * 0.17, time * 1.4);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff7dd'; ctx.font = `bold ${Math.max(9, t * 0.23)}px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('YOU', px, py + s * 1.38);
}

function flame(ctx, x, y, r, time) {
  const flick = 1 + Math.sin(time * 11) * 0.14;
  ctx.fillStyle = '#ff9f43';
  ctx.beginPath(); ctx.moveTo(x, y - r * 1.7 * flick);
  ctx.quadraticCurveTo(x + r, y - r * 0.2, x + r * 0.55, y + r * 0.7);
  ctx.quadraticCurveTo(x, y + r, x - r * 0.55, y + r * 0.7);
  ctx.quadraticCurveTo(x - r, y - r * 0.2, x, y - r * 1.7 * flick); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(x, y + r * 0.25, r * 0.42, 0, 7); ctx.fill();
}
function drawKey(ctx, x, y, size, angle) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(2.4, size * 0.16);
  ctx.beginPath(); ctx.arc(-size * 0.42, 0, size * 0.34, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-size * 0.1, 0); ctx.lineTo(size * 0.75, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(size * 0.45, 0); ctx.lineTo(size * 0.45, size * 0.34);
  ctx.moveTo(size * 0.72, 0); ctx.lineTo(size * 0.72, size * 0.44); ctx.stroke();
  ctx.restore();
}
function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function drawDarkness(ctx, run, L) {
  const w = run.world, p = w.player, t = L.tile;
  const px = L.ox + p.x * t, py = L.oy + p.y * t;
  const inner = t * (3.4 + w.flareFx * 9), outer = t * (8.5 + w.flareFx * 12);
  const g = ctx.createRadialGradient(px, py, inner, px, py, outer);
  g.addColorStop(0, 'rgba(4,6,18,0)');
  g.addColorStop(1, 'rgba(4,6,18,0.52)');
  ctx.fillStyle = g; ctx.fillRect(0, HUD_H, W, H - HUD_H);
}

function drawFx(ctx, run, L) {
  const w = run.world, t = L.tile;
  for (const pt of w.particles) {
    ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(L.ox + pt.x * t, L.oy + pt.y * t, pt.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of w.floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.font = `bold 19px ${FONT}`;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 4;
    const x = L.ox + f.x * t, y = L.oy + f.y * t;
    ctx.strokeText(f.text, x, y); ctx.fillStyle = f.color; ctx.fillText(f.text, x, y);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, run, muted) {
  const w = run.world;
  ctx.fillStyle = 'rgba(8,12,24,0.96)'; ctx.fillRect(0, 0, W, HUD_H);
  ctx.fillStyle = w.stage.pal.accent; ctx.fillRect(0, HUD_H - 3, W, 3);
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff7dd';
  ctx.font = `bold 21px ${FONT}`; ctx.fillText('EMBERWICK', 18, 27);
  ctx.font = `13px ${FONT}`; ctx.fillStyle = '#cfe3ff';
  ctx.fillText(`Stage ${run.stageIdx + 1}/5 · ${w.stage.name}`, 18, 49);
  // stage pips
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < run.stageIdx ? '#7ee787' : i === run.stageIdx ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(196 + i * 22, 22, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#101828'; ctx.font = `bold 10px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), 196 + i * 22, 25.5); ctx.textAlign = 'left';
  }
  // keys
  let x = 330;
  ctx.fillStyle = '#cfe3ff'; ctx.font = `bold 13px ${FONT}`; ctx.fillText('KEYS', x, 22);
  for (let i = 0; i < w.maze.keys.length; i++) {
    ctx.globalAlpha = i < w.keysHeld ? 1 : 0.28;
    drawKey(ctx, x + 24 + i * 44, 42, 17, -0.5);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = w.keysHeld >= w.maze.keys.length ? '#7ee787' : '#ffb3b3';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(w.keysHeld >= w.maze.keys.length ? 'GATE OPEN' : 'GATE LOCKED', x + 8 + w.maze.keys.length * 44, 47);
  // oil / flare
  x = 560;
  ctx.fillStyle = '#cfe3ff'; ctx.font = `bold 13px ${FONT}`; ctx.fillText('LANTERN OIL · SPACE = FLARE', x, 22);
  for (let i = 0; i < TUNING.maxOil; i++) {
    const fx = x + 16 + i * 30;
    if (i < w.oil) flame(ctx, fx, 42, 10, i * 2.1);
    else { ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(fx, 42, 8, 0, 7); ctx.stroke(); }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(ctx, x + 140, 34, 92, 10, 5); ctx.fill();
  ctx.fillStyle = w.flareCd <= 0 && w.oil > 0 ? '#ffd166' : '#8a6d2f';
  roundRect(ctx, x + 140, 34, 92 * (1 - w.flareCd / TUNING.flareCooldown), 10, 5); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 11px ${FONT}`;
  ctx.fillText(w.oil <= 0 ? 'NO OIL' : w.flareCd <= 0 ? 'FLARE READY' : 'charging…', x + 140, 58);
  // score / lives / time
  x = 838;
  ctx.fillStyle = '#cfe3ff'; ctx.font = `bold 13px ${FONT}`; ctx.fillText('SCORE', x, 22);
  ctx.fillStyle = '#fff'; ctx.font = `bold 26px ${FONT}`; ctx.fillText(String(run.score), x, 52);
  x = 968;
  ctx.fillStyle = '#cfe3ff'; ctx.font = `bold 13px ${FONT}`; ctx.fillText('LIVES', x, 22);
  for (let i = 0; i < 3; i++) {
    ctx.font = '24px sans-serif'; ctx.fillStyle = i < run.lives ? '#ff6b81' : 'rgba(255,255,255,0.22)';
    ctx.fillText('♥', x + i * 30, 52);
  }
  x = 1078;
  const secs = Math.max(0, Math.ceil(w.timeLeft));
  ctx.fillStyle = '#cfe3ff'; ctx.font = `bold 13px ${FONT}`; ctx.fillText('DARK FALLS IN', x, 22);
  ctx.fillStyle = secs <= 20 ? '#ff6b6b' : '#fff'; ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, x, 52);
  ctx.fillStyle = '#9fb6d8'; ctx.font = `12px ${FONT}`; ctx.textAlign = 'right';
  ctx.fillText(muted ? 'sound off' : 'P pause', W - 14, 62); ctx.textAlign = 'left';
  // objective / message strip
  if (w.messageTimer > 0 && run.screen === 'play') {
    ctx.font = `bold 17px ${FONT}`;
    const tw = ctx.measureText(w.message).width + 36;
    ctx.fillStyle = 'rgba(8,12,24,0.82)'; roundRect(ctx, (W - tw) / 2, HUD_H + 10, tw, 34, 17); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.lineWidth = 1.4; roundRect(ctx, (W - tw) / 2, HUD_H + 10, tw, 34, 17); ctx.stroke();
    ctx.fillStyle = '#fff7dd'; ctx.textAlign = 'center'; ctx.fillText(w.message, W / 2, HUD_H + 32); ctx.textAlign = 'left';
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(7,11,22,0.9)'; roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.75)'; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 22); ctx.stroke();
}
function drawBanner(ctx, run) {
  const w = run.world;
  ctx.fillStyle = 'rgba(7,11,22,0.78)'; roundRect(ctx, W / 2 - 330, 250, 660, 118, 20); ctx.fill();
  ctx.strokeStyle = w.stage.pal.accent; ctx.lineWidth = 2; roundRect(ctx, W / 2 - 330, 250, 660, 118, 20); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(`STAGE ${run.stageIdx + 1} OF 5`, W / 2, 288);
  ctx.fillStyle = '#fff'; ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(w.stage.name, W / 2, 334);
  ctx.fillStyle = '#cfe3ff'; ctx.font = `italic 17px ${FONT}`;
  ctx.fillText(w.stage.sub, W / 2, 358);
  ctx.textAlign = 'left';
}
function drawMenu(ctx, run, time) {
  ctx.fillStyle = 'rgba(4,8,16,0.55)'; ctx.fillRect(0, HUD_H, W, H - HUD_H);
  panel(ctx, 70, 108, 660, 528);
  ctx.textAlign = 'left';
  flame(ctx, 688, 172, 20, time);
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('A SHIFTING LABYRINTH · FIVE STAGES · ONE LANTERN', 168, 150);
  ctx.fillStyle = '#fff'; ctx.font = `bold 62px ${FONT}`;
  ctx.fillText('EMBERWICK', 112, 216);
  ctx.font = `bold 40px ${FONT}`; ctx.fillStyle = '#ffe9a8';
  ctx.fillText('LABYRINTH', 114, 262);
  ctx.fillStyle = '#dbeafe'; ctx.font = `19px ${FONT}`;
  wrap(ctx, 'Carry the last lantern through five shifting mazes. Steal the keys, open the gate, and flare your light to stun the Wardens and Specters hunting you.', 114, 300, 570, 27);
  ctx.font = `bold 18px ${FONT}`; ctx.fillStyle = '#fff';
  ctx.fillText('WASD / arrows — move        SPACE / click — LANTERN FLARE', 114, 402);
  ctx.font = `16px ${FONT}`; ctx.fillStyle = '#cfe3ff';
  ctx.fillText('Flare burns 1 oil and stuns everything near you. Embers refill oil.', 114, 430);
  ctx.fillText('Vine SHIFT doors move every few seconds — shortcuts, never traps.', 114, 456);
  ctx.fillText('Drag to steer on touch · P pause · M mute', 114, 482);
  const pulse = 0.75 + Math.sin(time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd166'; roundRect(ctx, 114, 512, 330, 56, 28); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#241a05'; ctx.font = `bold 24px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('▶  ENTER THE MAZE', 279, 549); ctx.textAlign = 'left';
  if (run.best > 0) { ctx.fillStyle = '#9fb6d8'; ctx.font = `15px ${FONT}`; ctx.fillText(`Best score ${run.best}`, 470, 548); }
  // ladder
  panel(ctx, 762, 108, 448, 528);
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 17px ${FONT}`;
  ctx.fillText('THE FIVE STAGES', 800, 150);
  STAGES.forEach((s, i) => {
    const y = 176 + i * 78;
    ctx.fillStyle = s.pal.wallTop; roundRect(ctx, 800, y, 54, 54, 12); ctx.fill();
    ctx.fillStyle = '#101828'; ctx.font = `bold 26px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), 827, y + 37); ctx.textAlign = 'left';
    ctx.fillStyle = '#fff'; ctx.font = `bold 21px ${FONT}`;
    ctx.fillText(s.name, 872, y + 24);
    ctx.fillStyle = '#b9cdea'; ctx.font = `14.5px ${FONT}`;
    ctx.fillText(`${s.cols}×${s.rows} · ${s.keys} key${s.keys > 1 ? 's' : ''} · ${s.wardens} Warden${s.wardens > 1 ? 's' : ''}${s.specters ? ` + ${s.specters} Specter${s.specters > 1 ? 's' : ''}` : ''}`, 872, y + 47);
  });
  ctx.fillStyle = '#ffb3b3'; ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('! chase    ? searching    ★ stunned by flare', 800, 604);
}
function wrap(ctx, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line, x, yy); line = ''; yy += lh; }
    line += word + ' ';
  }
  if (line) ctx.fillText(line, x, yy);
}
function drawPause(ctx) {
  ctx.fillStyle = 'rgba(4,8,16,0.62)'; ctx.fillRect(0, HUD_H, W, H - HUD_H);
  panel(ctx, W / 2 - 260, 240, 520, 220);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = `bold 48px ${FONT}`;
  ctx.fillText('PAUSED', W / 2, 322);
  ctx.fillStyle = '#cfe3ff'; ctx.font = `18px ${FONT}`;
  ctx.fillText('P or Esc — resume · R — restart run', W / 2, 368);
  ctx.fillText('WASD move · SPACE flare · M mute', W / 2, 398);
  ctx.textAlign = 'left';
}
function drawClear(ctx, run) {
  const st = run.stats[run.stats.length - 1];
  ctx.fillStyle = 'rgba(4,8,16,0.45)'; ctx.fillRect(0, HUD_H, W, H - HUD_H);
  panel(ctx, W / 2 - 320, 232, 640, 240);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7ee787'; ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(`STAGE ${run.stageIdx + 1} ESCAPED`, W / 2, 292);
  ctx.fillStyle = '#fff'; ctx.font = `bold 46px ${FONT}`;
  ctx.fillText(st ? st.stage : '', W / 2, 344);
  ctx.fillStyle = '#dbeafe'; ctx.font = `19px ${FONT}`;
  if (st) ctx.fillText(`${st.time}s · ${st.embers} embers · bonus +${st.bonus} · score ${run.score}`, W / 2, 388);
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 18px ${FONT}`;
  ctx.fillText(`Next: ${STAGES[run.stageIdx + 1].name} →`, W / 2, 430);
  ctx.textAlign = 'left';
}
function drawResult(ctx, run) {
  ctx.fillStyle = 'rgba(4,8,16,0.6)'; ctx.fillRect(0, HUD_H, W, H - HUD_H);
  panel(ctx, 250, 112, 780, 524);
  ctx.textAlign = 'center';
  flame(ctx, W / 2, 176, 26, 1.3);
  ctx.fillStyle = run.won ? '#7ee787' : '#ff8a8a'; ctx.font = `bold 19px ${FONT}`;
  ctx.fillText(run.won ? '★  THE LIGHT ESCAPES  ★' : 'THE LANTERN GOES DARK', W / 2, 232);
  ctx.fillStyle = '#fff'; ctx.font = `bold 54px ${FONT}`;
  ctx.fillText(run.won ? 'YOU ESCAPED!' : 'CAUGHT IN THE MAZE', W / 2, 292);
  ctx.fillStyle = '#dbeafe'; ctx.font = `italic 18px ${FONT}`;
  ctx.fillText(run.resultReason || '', W / 2, 326);
  ctx.fillStyle = '#ffd166'; ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(`SCORE ${run.score}`, W / 2, 382);
  ctx.fillStyle = '#cfe3ff'; ctx.font = `17px ${FONT}`;
  ctx.fillText(`Best ${run.best} · reached stage ${run.stageIdx + 1}/5 · ${run.embersGot} embers · ${run.flaresUsed} flares · caught ${run.caught}×`, W / 2, 414);
  // per-stage table
  let y = 438;
  ctx.font = `bold 15px ${FONT}`; ctx.fillStyle = '#9fb6d8';
  ctx.fillText('STAGE', 420, y); ctx.fillText('TIME', 640, y); ctx.fillText('EMBERS', 750, y); ctx.fillText('BONUS', 870, y);
  y += 8; ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(360, y); ctx.lineTo(920, y); ctx.stroke();
  STAGES.forEach((s, i) => {
    y += 27;
    const st = run.stats[i];
    ctx.font = `16px ${FONT}`; ctx.fillStyle = st ? '#fff' : 'rgba(255,255,255,0.35)';
    ctx.fillText(`${i + 1}. ${s.name}`, 420, y);
    ctx.fillText(st ? `${st.time}s` : '—', 640, y);
    ctx.fillText(st ? String(st.embers) : '—', 750, y);
    ctx.fillText(st ? `+${st.bonus}` : '—', 870, y);
  });
  // restart hint below table inside panel edge
  ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 19px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('Press ENTER or tap to play again', W / 2, 622);
  ctx.textAlign = 'left';
}
