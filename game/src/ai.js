// Pursuer brains — two readable personalities, four readable states.
// Warden: honest chaser, BFS straight at the lantern.
// Specter: ambusher, BFS to the cell the player is heading for (ahead of
// their facing, or the gate once keys are held), so it cuts corners.
// States: patrol (waypoints) -> chase (sees lantern) -> search (lost it,
// checks last-seen) -> patrol; stunned overrides everything after a flare.
import { TUNING } from './config.js';
import { bfsPath, hasLOS, makePassable } from './maze.js';
import { dist } from './random.js';

export function makePursuer(type, spawn, waypoints) {
  return {
    type, x: spawn.x + 0.5, y: spawn.y + 0.5,
    state: 'patrol', path: [], repath: 0, waypointIdx: 0,
    waypoints, lastSeen: null, searchTimer: 0, stunTimer: 0,
    facing: 1, bob: Math.random() * 6,
  };
}

export function cellOf(p) { return { x: Math.floor(p.x), y: Math.floor(p.y) }; }

function targetFor(p, world) {
  const player = world.player;
  if (p.type === 'specter') {
    if (world.keysHeld >= world.maze.keys.length) return { ...world.maze.exit };
    const ahead = { x: Math.floor(player.x + player.faceX * 3), y: Math.floor(player.y + player.faceY * 3) };
    const pass = makePassable(world.maze, false);
    if (pass(ahead.x, ahead.y)) return ahead;
  }
  return cellOf(player);
}

// Advance one pursuer by dt seconds. Returns events via world.events.
export function updatePursuer(p, world, dt) {
  const maze = world.maze, player = world.player;
  p.bob += dt * 6;
  if (p.stunTimer > 0) {
    p.stunTimer -= dt;
    if (p.stunTimer <= 0) { p.state = 'search'; p.searchTimer = 2.5; p.path = []; p.repath = 0; }
    else { p.state = 'stunned'; return; }
  }
  const d = dist(p.x, p.y, player.x, player.y);
  const sees = d < TUNING.sightTiles && hasLOS(maze, p.x, p.y, player.x, player.y) && player.invuln <= 0;
  if (sees) {
    if (p.state !== 'chase') world.events.push({ type: 'spotted', pursuer: p });
    p.state = 'chase'; p.lastSeen = cellOf(player); p.searchTimer = 0;
  } else if (p.state === 'chase' && (d > TUNING.loseSightTiles || !hasLOS(maze, p.x, p.y, player.x, player.y))) {
    p.state = 'search'; p.searchTimer = 4; p.path = []; p.repath = 0;
  }

  p.repath -= dt;
  const pass = makePassable(maze, false); // pursuers never use the exit gate
  if (p.repath <= 0 || !p.path.length) {
    let goal = null;
    if (p.state === 'chase') goal = targetFor(p, world);
    else if (p.state === 'search') goal = p.lastSeen;
    else goal = p.waypoints[p.waypointIdx % p.waypoints.length];
    if (goal) {
      const path = bfsPath(maze, cellOf(p), goal, pass);
      if (path) p.path = path;
    }
    p.repath = p.state === 'chase' ? 0.35 : 0.8;
  }

  const speed = p.state === 'chase'
    ? (p.type === 'specter' ? TUNING.specterSpeed : TUNING.wardenSpeed)
    : p.state === 'search' ? TUNING.searchSpeed : TUNING.patrolSpeed;

  if (p.path.length) {
    const next = p.path[0], tx = next.x + 0.5, ty = next.y + 0.5;
    const dd = dist(p.x, p.y, tx, ty);
    if (dd < 0.06) p.path.shift();
    else {
      const step = Math.min(dd, speed * dt);
      p.facing = tx >= p.x ? 1 : -1;
      p.x += ((tx - p.x) / dd) * step;
      p.y += ((ty - p.y) / dd) * step;
    }
  } else if (p.state === 'patrol') {
    p.waypointIdx++;
  } else if (p.state === 'search') {
    p.searchTimer -= dt;
    if (p.searchTimer <= 0) { p.state = 'patrol'; p.lastSeen = null; p.path = []; p.repath = 0; }
  }
  if (p.state === 'search' && p.path.length === 0) {
    p.searchTimer -= dt;
    if (p.searchTimer <= 0) { p.state = 'patrol'; p.lastSeen = null; }
  }
}
