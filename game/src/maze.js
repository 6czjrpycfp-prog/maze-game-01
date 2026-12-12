// Seeded maze generation + BFS. Grid cells: 1 wall, 0 floor.
// Layout: start bottom-left, exit gate top-right, keys placed far from
// start on dead-ends where possible, embers scattered, and "shift gates"
// — vine doors in walls that open/close on a timer. Shift gates are only
// ever shortcuts: the base maze is always solvable with them all closed,
// so a shift can never trap the player.
import { makeRng, shuffle } from './random.js';

export const keyOf = (x, y) => x + ',' + y;

export function generateMaze(stage, seedOverride) {
  const { cols, rows } = stage;
  const rng = makeRng(seedOverride ?? stage.seed);
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(1));
  // Recursive-backtracker over odd cells.
  const stack = [[1, 1]]; grid[1][1] = 0;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const opts = dirs.filter(([dx, dy]) => {
      const nx = cx + dx, ny = cy + dy;
      return nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === 1;
    });
    if (!opts.length) { stack.pop(); continue; }
    const [dx, dy] = opts[Math.floor(rng() * opts.length)];
    grid[cy + dy / 2][cx + dx / 2] = 0;
    grid[cy + dy][cx + dx] = 0;
    stack.push([cx + dx, cy + dy]);
  }
  // Braid: knock out some walls to make loops (chases need escape routes).
  const braidWalls = [];
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
    if (grid[y][x] !== 1) continue;
    const horiz = grid[y][x - 1] === 0 && grid[y][x + 1] === 0 && grid[y - 1][x] === 1 && grid[y + 1][x] === 1;
    const vert = grid[y - 1][x] === 0 && grid[y + 1][x] === 0 && grid[y][x - 1] === 1 && grid[y][x + 1] === 1;
    if (horiz || vert) braidWalls.push([x, y]);
  }
  shuffle(rng, braidWalls);
  const braidCount = Math.floor(braidWalls.length * 0.22);
  const shiftCandidates = [];
  braidWalls.forEach(([x, y], i) => {
    if (i < braidCount) grid[y][x] = 0;
    else if (shiftCandidates.length < 40) shiftCandidates.push([x, y]);
  });

  const start = { x: 1, y: rows - 2 };
  const exit = { x: cols - 2, y: 1 };
  grid[start.y][start.x] = 0; grid[exit.y][exit.x] = 0;

  // Distances with the exit gate LOCKED: keys/embers/spawns must all be
  // reachable without passing through the exit cell, or a key could end
  // up behind the very gate it opens.
  const lockedPass = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows
    && grid[y][x] === 0 && !(x === exit.x && y === exit.y);
  const distFromStart = bfsDistances(grid, cols, rows, start, lockedPass);
  const floors = [];
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++)
    if (grid[y][x] === 0 && distFromStart.has(keyOf(x, y)))
      floors.push({ x, y, d: distFromStart.get(keyOf(x, y)) });
  const deadEnds = floors.filter(f => neighbours(grid, cols, rows, f.x, f.y).length === 1);

  // Keys: far dead-ends first, spread apart, never next to start/exit.
  const keyPool = shuffle(rng, [...deadEnds].filter(f => f.d > 8 && !(f.x === exit.x && f.y === exit.y)))
    .sort((a, b) => b.d - a.d);
  const keys = [];
  for (const f of keyPool) {
    if (keys.length >= stage.keys) break;
    if (keys.every(k => Math.abs(k.x - f.x) + Math.abs(k.y - f.y) > 7)) keys.push({ x: f.x, y: f.y, taken: false });
  }
  const farFloors = shuffle(rng, [...floors].filter(f => f.d > 10)).sort((a, b) => b.d - a.d);
  while (keys.length < stage.keys && farFloors.length) {
    const f = farFloors.shift();
    if (!keys.some(k => k.x === f.x && k.y === f.y)) keys.push({ x: f.x, y: f.y, taken: false });
  }

  // Embers (score + oil) on a spread of floor cells.
  const taken = new Set([keyOf(start.x, start.y), keyOf(exit.x, exit.y), ...keys.map(k => keyOf(k.x, k.y))]);
  const emberPool = shuffle(rng, floors.filter(f => f.d > 3 && !taken.has(keyOf(f.x, f.y))));
  const embers = [];
  for (const f of emberPool) {
    if (embers.length >= 14 + stage.keys * 4) break;
    if (embers.every(e => Math.abs(e.x - f.x) + Math.abs(e.y - f.y) > 2))
      embers.push({ x: f.x, y: f.y, taken: false, oil: embers.length % 5 === 4 });
  }

  // Shift gates: vine doors, half open at start, toggling in waves.
  shuffle(rng, shiftCandidates);
  const shiftGates = shiftCandidates.slice(0, 6).map(([x, y], i) => ({ x, y, open: i % 2 === 0, phase: i % 2 }));

  // Pursuer spawns: far from start, spread out.
  const spawnPool = farFloors.filter(f => !taken.has(keyOf(f.x, f.y)));
  const spawns = [];
  for (const f of spawnPool) {
    if (spawns.length >= stage.wardens + stage.specters + 2) break;
    if (spawns.every(s => Math.abs(s.x - f.x) + Math.abs(s.y - f.y) > 6)) spawns.push({ x: f.x, y: f.y });
  }

  return { cols, rows, grid, start, exit, keys, embers, shiftGates, spawns };
}

export function neighbours(grid, cols, rows, x, y) {
  const out = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && grid[ny][nx] === 0) out.push([nx, ny]);
  }
  return out;
}

// Passable test honouring shift gates (open gate = floor) and the locked exit.
export function makePassable(maze, gateUnlocked) {
  const open = new Set(maze.shiftGates.filter(g => g.open).map(g => keyOf(g.x, g.y)));
  return (x, y) => {
    if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return false;
    if (!gateUnlocked && x === maze.exit.x && y === maze.exit.y) return false;
    return maze.grid[y][x] === 0 || open.has(keyOf(x, y));
  };
}

export function bfsDistances(grid, cols, rows, from, passable) {
  const pass = passable || ((x, y) => x >= 0 && y >= 0 && x < cols && y < rows && grid[y][x] === 0);
  const distMap = new Map([[keyOf(from.x, from.y), 0]]);
  const queue = [[from.x, from.y]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i], d = distMap.get(keyOf(x, y));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = keyOf(nx, ny);
      if (!distMap.has(k) && pass(nx, ny)) { distMap.set(k, d + 1); queue.push([nx, ny]); }
    }
  }
  return distMap;
}

// Shortest path (list of cells after `from`, ending at `to`) or null.
export function bfsPath(maze, from, to, passable) {
  if (from.x === to.x && from.y === to.y) return [];
  const prev = new Map([[keyOf(from.x, from.y), null]]);
  const queue = [[from.x, from.y]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    if (x === to.x && y === to.y) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = keyOf(nx, ny);
      if (!prev.has(k) && passable(nx, ny)) { prev.set(k, [x, y]); queue.push([nx, ny]); }
    }
  }
  if (!prev.has(keyOf(to.x, to.y))) return null;
  const path = [];
  let cur = [to.x, to.y];
  while (cur && !(cur[0] === from.x && cur[1] === from.y)) { path.unshift({ x: cur[0], y: cur[1] }); cur = prev.get(keyOf(cur[0], cur[1])); }
  return path;
}

// Line of sight between cell centres (sampled), walls block, gates don't.
export function hasLOS(maze, ax, ay, bx, by) {
  const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 4);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.floor(ax + (bx - ax) * t), y = Math.floor(ay + (by - ay) * t);
    if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return false;
    if (maze.grid[y][x] === 1 && !maze.shiftGates.some(g => g.x === x && g.y === y && g.open)) return false;
  }
  return true;
}
