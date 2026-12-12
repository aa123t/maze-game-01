import { generateMaze, hasWall, neighbor, passages } from './maze.js';
import { createFog, surveyPassages } from './fog.js';
import { activateTool, cutSeam } from './tools.js';

export const sectors = [
  { name: 'The Intake', cols: 18, rows: 10, sight: 4, scan: 5, loss: 6, margin: 110, sonar: 3, cutter: 2 },
  { name: 'The Switchyard', cols: 20, rows: 11, sight: 4, scan: 5, loss: 8, margin: 101, sonar: 3, cutter: 2 },
  { name: 'The Undertow', cols: 22, rows: 12, sight: 3, scan: 5, loss: 10, margin: 89, sonar: 2, cutter: 2 },
  { name: 'The Black Array', cols: 24, rows: 13, sight: 3, scan: 4, loss: 12, margin: 78, sonar: 2, cutter: 1 },
];

export function beginDive(level, seed) {
  const config = sectors[level];
  const maze = generateMaze(config.cols, config.rows, (seed + Math.imul(level + 1, 0x9e3779b9)) >>> 0, level > 0);
  const fog = createFog(maze.walls.length);
  const capacity = config.margin + maze.minimumRoute;
  const run = {
    level, config, maze, fog, position: maze.start, oxygen: capacity, capacity,
    charges: { sonar: config.sonar, break: config.cutter, air: 1 },
    hasKey: false, armed: false, cuts: [], ping: null, bump: null, trap: null,
    steps: 0, started: null, ended: null, phase: 'dive', alert: false,
    message: level ? 'Find the brass fuse, then take the amber lift.' : 'Reach the amber lift. Every move spends oxygen; dead ends cost extra.',
  };
  fog.walked[maze.start] = 1;
  surveyPassages(fog, maze, maze.start, config.sight);
  return run;
}

export function moveDiver(run, direction, now) {
  if (run.phase !== 'dive') return '';
  const { maze, fog, config } = run;
  const next = neighbor(maze, run.position, direction);
  const locked = next === maze.exit && maze.key >= 0 && !run.hasKey;
  const wall = hasWall(maze, run.position, direction);
  run.alert = false;
  if (locked || next < 0 || (wall && !cutSeam(run, direction, now))) {
    run.bump = { position: run.position, direction, until: now + 340 };
    run.alert = true;
    run.message = locked ? 'Lift unpowered · find the brass fuse first.' : next < 0 ? 'Outer hull · cannot cut here.' : 'Bulkhead · press 2, then move into it to cut a shortcut.';
    return 'bump';
  }
  run.started ??= now;
  run.position = next;
  run.steps++;
  run.oxygen--;
  run.message = wall ? 'Seam opened · shortcut added to your chart.' : 'Keep your bearing. Find the amber lift.';
  let sound = wall ? 'cut' : 'step';
  if (next === maze.key && !run.hasKey) {
    run.hasKey = true;
    run.message = 'Brass fuse recovered · exit lift powered.';
    sound = 'key';
  } else if (maze.refills.delete(next)) {
    const gain = Math.min(run.capacity - run.oxygen, 22);
    run.oxygen += gain;
    run.message = `Air pocket · +${gain} O₂.`;
    sound = 'key';
  } else if (!fog.walked[next] && next !== maze.exit && passages(maze, next).length === 1) {
    run.oxygen -= config.loss;
    run.alert = true;
    run.message = `Dead end · silt surge took ${config.loss} extra O₂. Double back or cut a seam.`;
    run.trap = { position: next, until: now + 1200 };
    sound = 'trap';
  }
  fog.walked[next] = 1;
  surveyPassages(fog, maze, next, config.sight);
  run.oxygen = Math.max(0, run.oxygen);
  if (next === maze.exit || !run.oxygen) {
    run.ended = now;
    run.phase = next === maze.exit ? 'clear' : 'failed';
    run.message = run.phase === 'clear' ? 'Signal acquired · chart transmitted to the surface.' : 'Oxygen depleted · retry this sector to chart a safer route.';
    sound = run.phase;
  }
  return sound;
}

export function useTool(run, tool, now) {
  const result = activateTool(run, tool, now);
  if (!result || result === 'empty') return result;
  run.started ??= now;
  run.alert = false;
  run.message = result;
  return tool;
}

export function elapsedSeconds(run, now) {
  return run.started === null ? 0 : Math.max(0, Math.floor(((run.ended ?? now) - run.started) / 1000));
}
