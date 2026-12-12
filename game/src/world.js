// World simulation: player movement/collision, lantern flare, keys and
// gate, embers/oil, shifting hedge, timer, lives, score, win/lose.
// DOM-free so the headless self-test can drive it directly.
import { STAGES, TUNING } from './config.js';
import { generateMaze, makePassable } from './maze.js';
import { makePursuer, updatePursuer } from './ai.js';
import { clamp, dist } from './random.js';

export function newRun() {
  return {
    screen: 'menu', // menu | play | pause | clear | result
    stageIdx: 0, score: 0, lives: 3, embersGot: 0, flaresUsed: 0, caught: 0,
    timePlayed: 0, won: false, best: 0, stageBanner: 0,
    world: null, stats: [],
  };
}

export function startStage(run, stageIdx) {
  const stage = STAGES[stageIdx];
  const maze = generateMaze(stage);
  const waypoints = maze.spawns.concat(maze.keys.map(k => ({ x: k.x, y: k.y })));
  const pursuers = [];
  for (let i = 0; i < stage.wardens; i++)
    pursuers.push(makePursuer('warden', maze.spawns[i % maze.spawns.length], rotate(waypoints, i)));
  for (let i = 0; i < stage.specters; i++)
    pursuers.push(makePursuer('specter', maze.spawns[(stage.wardens + i) % maze.spawns.length], rotate(waypoints, i + 2)));
  run.stageIdx = stageIdx;
  run.world = {
    stage, maze, pursuers,
    player: { x: maze.start.x + 0.5, y: maze.start.y + 0.5, faceX: 1, faceY: 0, invuln: 0, moving: false, stepPhase: 0 },
    keysHeld: 0, oil: TUNING.startOil, flareCd: 0, flareFx: 0,
    timeLeft: stage.time, shiftTimer: TUNING.shiftEvery, shiftWave: 0,
    particles: [], floaters: [], shake: 0, events: [], message: '', messageTimer: 0,
    stageTime: 0, embersStage: 0,
  };
  run.screen = 'play';
  run.stageBanner = 2.2;
  say(run.world, `Stage ${stageIdx + 1} — ${stage.name}: find ${stage.keys} key${stage.keys > 1 ? 's' : ''}, reach the gate`);
  return run.world;
}
const rotate = (arr, n) => arr.slice(n % arr.length).concat(arr.slice(0, n % arr.length));
export function say(world, text) { world.message = text; world.messageTimer = 3.2; }

function solidAt(world, x, y) {
  const pass = makePassable(world.maze, world.keysHeld >= world.maze.keys.length);
  return !pass(Math.floor(x), Math.floor(y));
}
// Circle vs grid: sample the four corners of the bounding box per axis.
function moveAxis(world, p, dx, dy) {
  const r = 0.3;
  if (dx) {
    const nx = p.x + dx;
    if (!solidAt(world, nx + Math.sign(dx) * r, p.y - r * 0.8) && !solidAt(world, nx + Math.sign(dx) * r, p.y + r * 0.8)) p.x = nx;
  }
  if (dy) {
    const ny = p.y + dy;
    if (!solidAt(world, p.x - r * 0.8, ny + Math.sign(dy) * r) && !solidAt(world, p.x + r * 0.8, ny + Math.sign(dy) * r)) p.y = ny;
  }
}

export function tryFlare(run) {
  const w = run.world;
  if (!w || run.screen !== 'play' || w.flareCd > 0) return false;
  if (w.oil <= 0) { say(w, 'No oil — gather ember oil to flare again'); w.events.push({ type: 'noOil' }); return false; }
  w.oil--; w.flareCd = TUNING.flareCooldown; w.flareFx = 0.55; run.flaresUsed++;
  w.shake = Math.max(w.shake, 0.35);
  let stunned = 0;
  for (const p of w.pursuers) {
    if (dist(p.x, p.y, w.player.x, w.player.y) <= TUNING.flareRadius) {
      p.stunTimer = TUNING.flareStun; p.state = 'stunned'; p.path = []; stunned++;
      burst(w, p.x, p.y, '#ffe9a8', 14);
    }
  }
  burst(w, w.player.x, w.player.y, '#ffd166', 42);
  w.events.push({ type: 'flare', stunned });
  if (stunned) { run.score += stunned * 25; floater(w, w.player.x, w.player.y - 0.8, `FLARE! +${stunned * 25}`, '#ffd166'); }
  return true;
}

export function burst(w, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 5) * 0.37, sp = 1.6 + (i % 7) * 0.55;
    w.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.65, max: 0.65, color, size: 2 + (i % 3) });
  }
}
export function floater(w, x, y, text, color) { w.floaters.push({ x, y, text, color, life: 1.4 }); }

export function updateRun(run, input, dt) {
  const w = run.world;
  if (!w || run.screen !== 'play') return;
  w.events.length = 0;
  run.timePlayed += dt; w.stageTime += dt;
  if (run.stageBanner > 0) run.stageBanner -= dt;
  if (w.messageTimer > 0) w.messageTimer -= dt;
  w.flareCd = Math.max(0, w.flareCd - dt);
  w.flareFx = Math.max(0, w.flareFx - dt);
  w.shake = Math.max(0, w.shake - dt * 1.6);
  w.player.invuln = Math.max(0, w.player.invuln - dt);

  // --- player movement
  const p = w.player;
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (input.touchDx || input.touchDy) { mx = input.touchDx; my = input.touchDy; }
  const len = Math.hypot(mx, my);
  p.moving = len > 0.1;
  if (p.moving) {
    mx /= Math.max(1, len); my /= Math.max(1, len);
    p.faceX = mx; p.faceY = my; p.stepPhase += dt * 11;
    moveAxis(w, p, mx * TUNING.playerSpeed * dt, 0);
    moveAxis(w, p, 0, my * TUNING.playerSpeed * dt);
    if (Math.random() < dt * 22) w.particles.push({ x: p.x, y: p.y + 0.32, vx: -mx * 0.4, vy: 0.25, life: 0.4, max: 0.4, color: '#ffcf87', size: 2 });
  }
  if (input.flare) { tryFlare(run); input.flare = false; }

  // --- pickups
  for (const k of w.maze.keys) {
    if (!k.taken && dist(p.x, p.y, k.x + 0.5, k.y + 0.5) < 0.55) {
      k.taken = true; w.keysHeld++; run.score += 150;
      burst(w, k.x + 0.5, k.y + 0.5, '#ffd166', 26);
      floater(w, k.x + 0.5, k.y, 'KEY +150', '#ffd166');
      say(w, w.keysHeld >= w.maze.keys.length ? 'The gate is open — run for the light!' : `Key ${w.keysHeld}/${w.maze.keys.length} — one more`);
      w.events.push({ type: 'key' });
    }
  }
  for (const e of w.maze.embers) {
    if (!e.taken && dist(p.x, p.y, e.x + 0.5, e.y + 0.5) < 0.5) {
      e.taken = true; w.embersStage++; run.embersGot++;
      if (e.oil) { w.oil = Math.min(TUNING.maxOil, w.oil + 1); floater(w, e.x + 0.5, e.y, '+OIL', '#ffb347'); }
      else { run.score += 20; floater(w, e.x + 0.5, e.y, '+20', '#ffe9a8'); }
      burst(w, e.x + 0.5, e.y + 0.5, e.oil ? '#ffb347' : '#ffe9a8', 10);
      w.events.push({ type: e.oil ? 'oil' : 'ember' });
    }
  }

  // --- shifting hedge
  w.shiftTimer -= dt;
  if (w.shiftTimer <= 0) {
    w.shiftTimer = TUNING.shiftEvery; w.shiftWave++;
    for (const g of w.maze.shiftGates) {
      g.open = (g.phase + w.shiftWave) % 2 === 0;
      burst(w, g.x + 0.5, g.y + 0.5, '#9fe870', 6);
    }
    say(w, 'The hedge shifts… vine doors move');
    w.events.push({ type: 'shift' });
    for (const pu of w.pursuers) { pu.path = []; pu.repath = 0; }
  }

  // --- pursuers + catch
  for (const pu of w.pursuers) updatePursuer(pu, w, dt);
  if (p.invuln <= 0) {
    for (const pu of w.pursuers) {
      if (pu.state !== 'stunned' && dist(pu.x, pu.y, p.x, p.y) < TUNING.catchTiles) {
        run.lives--; run.caught++; w.shake = 0.8;
        burst(w, p.x, p.y, '#ff6b6b', 34);
        w.events.push({ type: 'caught' });
        if (run.lives <= 0) { finishRun(run, false, 'The wardens snuffed your lantern.'); return; }
        p.x = w.maze.start.x + 0.5; p.y = w.maze.start.y + 0.5; p.invuln = TUNING.invulnTime;
        say(w, `Caught! ${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left — back to the entrance`);
        break;
      }
    }
  }

  // --- timer
  w.timeLeft -= dt;
  if (w.timeLeft <= 0) {
    run.lives--; w.events.push({ type: 'timeout' });
    if (run.lives <= 0) { finishRun(run, false, 'The dark closed over the labyrinth.'); return; }
    w.timeLeft = w.stage.time * 0.6; p.x = w.maze.start.x + 0.5; p.y = w.maze.start.y + 0.5; p.invuln = TUNING.invulnTime;
    say(w, `Time ran out — ${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left`);
  }

  // --- exit
  const ex = w.maze.exit;
  if (w.keysHeld >= w.maze.keys.length && dist(p.x, p.y, ex.x + 0.5, ex.y + 0.5) < 0.55) {
    const timeBonus = Math.round(w.timeLeft) * 2;
    run.score += 300 + timeBonus;
    run.stats.push({ stage: w.stage.name, time: Math.round(w.stageTime), embers: w.embersStage, bonus: 300 + timeBonus });
    burst(w, ex.x + 0.5, ex.y + 0.5, '#ffffff', 60);
    w.events.push({ type: 'clear' });
    if (run.stageIdx >= STAGES.length - 1) { finishRun(run, true, 'You carried the last light out of Emberwick.'); return; }
    run.screen = 'clear'; run.clearTimer = 2.6;
    return;
  }

  // --- fx
  for (const pt of w.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.92; pt.vy *= 0.92; pt.life -= dt; }
  w.particles = w.particles.filter(pt => pt.life > 0);
  for (const f of w.floaters) { f.y -= dt * 0.7; f.life -= dt; }
  w.floaters = w.floaters.filter(f => f.life > 0);
  p.x = clamp(p.x, 0.4, w.maze.cols - 0.4); p.y = clamp(p.y, 0.4, w.maze.rows - 0.4);
}

export function finishRun(run, won, reason) {
  run.won = won; run.resultReason = reason; run.screen = 'result';
  if (won) run.score += run.lives * 200;
  run.best = Math.max(run.best || 0, run.score);
}
