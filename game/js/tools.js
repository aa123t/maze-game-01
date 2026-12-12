import { scanRadius } from './fog.js';
import { carve, directions, neighbor } from './maze.js';

export function activateTool(run, tool, now) {
  if (run.phase !== 'dive') return '';
  if (tool === 'break' && run.armed) {
    run.armed = false;
    return 'Cutter stowed.';
  }
  if (!run.charges[tool]) {
    run.alert = true;
    run.message = 'No charges left for that tool.';
    return 'empty';
  }
  if (tool === 'break') {
    run.armed = true;
    return 'Cutter armed · move into a wall to open a seam.';
  }
  if (tool === 'sonar') {
    run.charges.sonar--;
    scanRadius(run.fog, run.maze, run.position, run.config.scan);
    run.ping = { origin: run.position, since: now, until: now + 3200 };
    return 'Sonar return · nearby corridors mapped. Follow the amber bearing.';
  }
  if (tool === 'air') {
    if (run.oxygen === run.capacity) return 'Air is full · spare tank saved.';
    run.charges.air--;
    const gain = Math.min(run.capacity - run.oxygen, Math.ceil(run.capacity * .55));
    run.oxygen += gain;
    return `Tank vented · +${gain} O₂.`;
  }
  return '';
}

export function cutSeam(run, direction, now) {
  if (!run.armed || !run.charges.break || !carve(run.maze, run.position, direction)) return false;
  const from = run.position;
  const to = neighbor(run.maze, from, direction);
  run.armed = false;
  run.charges.break--;
  run.cuts.push({ from, to, direction, since: now });
  return true;
}

export function directionTo(maze, from, to) {
  return directions.findIndex((_, direction) => neighbor(maze, from, direction) === to);
}
