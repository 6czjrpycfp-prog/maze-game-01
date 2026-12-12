// Deterministic screenshot staging (?shot=cover|menu|play|end).
// Each scene is a real game state, posed at its most readable moment:
// the player near the centre of the frame, pursuers spread around them
// with distinct state badges, keys/gate/HUD all visible.
import { startStage, burst } from './world.js';

// Nearest floor cell to a fractional maze position, avoiding taken cells.
function nearestFloor(world, fx, fy, taken = []) {
  const m = world.maze;
  let best = null, bd = 1e9;
  for (let y = 1; y < m.rows - 1; y++) for (let x = 1; x < m.cols - 1; x++) {
    if (m.grid[y][x] !== 0) continue;
    if (x === m.exit.x && y === m.exit.y) continue;
    if (taken.some(t => t.x === x && t.y === y)) continue;
    const d = Math.hypot(x + 0.5 - fx * m.cols, y + 0.5 - fy * m.rows);
    if (d < bd) { bd = d; best = { x, y }; }
  }
  return best;
}
function pose(world, entity, fx, fy, taken) {
  const cell = nearestFloor(world, fx, fy, taken);
  if (cell) { entity.x = cell.x + 0.5; entity.y = cell.y + 0.5; taken.push(cell); }
  return cell;
}

export function stageShot(run, shot) {
  if (shot === 'menu') {
    startStage(run, 0);
    run.screen = 'menu'; run.best = 1840; run.score = 0;
    run.world.messageTimer = 0; run.stageBanner = 0;
    return true;
  }
  if (shot === 'cover') {
    // Stage 3, mid-chase: one key held, flare bursting, three pursuers
    // closing in with readable states, second key + locked gate in frame.
    const w = startStage(run, 2);
    run.score = 1240; run.lives = 3; run.embersGot = 17;
    w.timeLeft = 96; w.oil = 2; w.keysHeld = 1;
    if (w.maze.keys[0]) w.maze.keys[0].taken = true;
    const taken = [];
    pose(w, w.player, 0.46, 0.52, taken);
    w.player.faceX = 1; w.player.faceY = -0.3; w.player.moving = true; w.player.stepPhase = 2.2;
    const spots = [
      { fx: 0.36, fy: 0.40, state: 'chase' },    // warden closing from upper-left
      { fx: 0.57, fy: 0.38, state: 'chase' },    // specter cutting in upper-right
      { fx: 0.55, fy: 0.64, state: 'stunned' },  // warden caught by the flare
    ];
    w.pursuers.forEach((p, i) => {
      const s = spots[i % spots.length];
      pose(w, p, s.fx, s.fy, taken);
      p.state = s.state; p.facing = p.x < w.player.x ? 1 : -1;
      if (s.state === 'stunned') p.stunTimer = 2.0;
    });
    w.maze.embers.slice(0, 5).forEach(e => { e.taken = true; });
    // Pose the flare burst itself: ring, sparks, floater, oil spent.
    w.flareFx = 0.34; w.flareCd = 0.25;
    burst(w, w.player.x, w.player.y, '#ffd166', 44);
    burst(w, w.pursuers[2].x, w.pursuers[2].y, '#ffe9a8', 16);
    w.floaters.push({ x: w.player.x, y: w.player.y - 1.15, text: 'FLARE! +25', color: '#ffd166', life: 1.4 });
    w.message = 'Flare stuns the Specter — grab the second key!';
    w.messageTimer = 3;
    run.stageBanner = 0;
    return true;
  }
  if (shot === 'play') {
    // Final stage, both keys held, gate open, five pursuers spread out
    // in chase/search/patrol states around the player's run to the exit.
    const w = startStage(run, 4);
    run.score = 2680; run.lives = 2; run.embersGot = 31;
    w.timeLeft = 74; w.oil = 3; w.keysHeld = w.maze.keys.length;
    w.maze.keys.forEach(k => { k.taken = true; });
    const taken = [];
    pose(w, w.player, 0.52, 0.55, taken);
    w.player.faceX = 0.8; w.player.faceY = -0.6; w.player.moving = true; w.player.stepPhase = 4.1;
    const spots = [
      { fx: 0.40, fy: 0.42, state: 'chase' },
      { fx: 0.64, fy: 0.40, state: 'search' },
      { fx: 0.30, fy: 0.68, state: 'patrol' },
      { fx: 0.68, fy: 0.66, state: 'search' },
      { fx: 0.50, fy: 0.30, state: 'chase' },
    ];
    w.pursuers.forEach((p, i) => {
      const s = spots[i % spots.length];
      pose(w, p, s.fx, s.fy, taken);
      p.state = s.state; p.facing = p.x < w.player.x ? 1 : -1;
    });
    w.maze.embers.slice(0, 8).forEach(e => { e.taken = true; });
    burst(w, w.player.x + 1, w.player.y - 1, '#ffe9a8', 16);
    w.message = 'Gate open — run for the light!';
    w.messageTimer = 3;
    run.stageBanner = 0;
    return true;
  }
  if (shot === 'end') {
    const w = startStage(run, 4);
    run.score = 3410; run.best = 3410; run.lives = 2; run.embersGot = 43;
    run.flaresUsed = 11; run.caught = 1; run.won = true;
    run.resultReason = 'You carried the last light out of Emberwick.';
    run.stats = [
      { stage: 'Hedge Gate', time: 58, embers: 9, bonus: 484 },
      { stage: 'Stone Hollow', time: 71, embers: 8, bonus: 488 },
      { stage: 'Autumn Thicket', time: 84, embers: 10, bonus: 492 },
      { stage: 'Violet Deep', time: 92, embers: 7, bonus: 506 },
      { stage: 'Ember Heart', time: 101, embers: 9, bonus: 518 },
    ];
    w.keysHeld = w.maze.keys.length;
    run.screen = 'result'; run.stageBanner = 0; w.messageTimer = 0;
    return true;
  }
  return false;
}
