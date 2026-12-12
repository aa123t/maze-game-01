import { directions, hasWall, neighbor } from './maze.js';

export function createFog(size) {
  return { mapped: new Uint8Array(size), walked: new Uint8Array(size), lit: new Uint8Array(size), count: 0 };
}

function mark(fog, index, light) {
  if (!fog.mapped[index]) { fog.count++; fog.mapped[index] = 1; }
  if (light) fog.lit[index] = 1;
}

export function surveyPassages(fog, maze, origin, range) {
  fog.lit.fill(0);
  const seen = new Uint8Array(fog.mapped.length);
  const queue = [[origin, 0]];
  seen[origin] = 1;
  for (let head = 0; head < queue.length; head++) {
    const [at, depth] = queue[head];
    mark(fog, at, true);
    if (depth >= range) continue;
    directions.forEach((_, direction) => {
      const next = neighbor(maze, at, direction);
      if (next < 0 || seen[next] || hasWall(maze, at, direction)) return;
      seen[next] = 1;
      queue.push([next, depth + 1]);
    });
  }
}

export function scanRadius(fog, maze, origin, radius) {
  const col = origin % maze.cols;
  const row = Math.floor(origin / maze.cols);
  for (let other = 0; other < fog.mapped.length; other++) {
    const dx = other % maze.cols - col;
    const dy = Math.floor(other / maze.cols) - row;
    if (dx * dx + dy * dy >= radius * radius) continue;
    if (!fog.mapped[other]) { fog.count++; fog.mapped[other] = 1; }
  }
}

export function exploredPercent(fog) {
  return Math.floor(fog.count * 100 / fog.mapped.length);
}
