export const directions = Object.freeze([[0, -1], [1, 0], [0, 1], [-1, 0]]);

export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

export function neighbor(maze, index, direction) {
  const [dx, dy] = directions[direction];
  const col = index % maze.cols + dx;
  const row = Math.floor(index / maze.cols) + dy;
  return col < 0 || col >= maze.cols || row < 0 || row >= maze.rows ? -1 : row * maze.cols + col;
}

export function hasWall(maze, index, direction) {
  return Boolean(maze.walls[index] & (1 << direction));
}

export function carve(maze, index, direction) {
  const next = neighbor(maze, index, direction);
  if (next < 0) return false;
  maze.walls[index] &= ~(1 << direction);
  maze.walls[next] &= ~(1 << ((direction + 2) % 4));
  return true;
}

export function passages(maze, index) {
  return directions.flatMap((_, direction) => hasWall(maze, index, direction) ? [] : [neighbor(maze, index, direction)]);
}

export function pathsFrom(maze, start) {
  const parent = new Int32Array(maze.walls.length).fill(-1);
  const distance = new Int32Array(maze.walls.length).fill(-1);
  const queue = [start];
  distance[start] = 0;
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head];
    for (const next of passages(maze, at)) {
      if (distance[next] >= 0) continue;
      distance[next] = distance[at] + 1;
      parent[next] = at;
      queue.push(next);
    }
  }
  return { parent, distance, queue };
}

export function routeTo(maze, start, end) {
  const { parent, distance } = pathsFrom(maze, start);
  if (distance[end] < 0) return [];
  const path = [end];
  while (path.at(-1) !== start) path.push(parent[path.at(-1)]);
  return path.reverse();
}

export function generateMaze(cols, rows, seed, gated) {
  const start = Math.floor(rows / 2) * cols + 1;
  const maze = { cols, rows, start, walls: new Uint8Array(cols * rows).fill(15) };
  const random = seededRandom(seed);
  const frontier = [start];
  const seen = new Uint8Array(cols * rows);
  seen[start] = 1;
  while (frontier.length) {
    const pick = random() < .93 ? frontier.length - 1 : Math.floor(random() * frontier.length);
    const at = frontier[pick];
    const options = directions.map((_, direction) => direction).filter(direction => {
      const next = neighbor(maze, at, direction);
      return next >= 0 && !seen[next];
    });
    if (!options.length) { frontier.splice(pick, 1); continue; }
    const direction = options[Math.floor(random() * options.length)];
    carve(maze, at, direction);
    const next = neighbor(maze, at, direction);
    seen[next] = 1;
    frontier.push(next);
  }
  const survey = pathsFrom(maze, start);
  const candidates = survey.queue.filter(index => index % cols >= cols - 3);
  maze.exit = candidates.reduce((best, index) => survey.distance[index] > survey.distance[best] ? index : best);
  const spine = routeTo(maze, start, maze.exit);
  maze.key = -1;
  if (gated) {
    const quarter = Math.max(1, Math.floor(spine.length * .28));
    const halfway = Math.max(quarter, Math.floor(spine.length * .58));
    const spineSet = new Set(spine);
    let choice = spine[quarter];
    let rank = 0;
    for (let joint = quarter; joint <= halfway; joint++) {
      for (const next of passages(maze, spine[joint])) {
        if (spineSet.has(next)) continue;
        const nextRank = ((next * 31 + seed) >>> 0) % 97 + 1;
        if (nextRank > rank) { rank = nextRank; choice = next; }
      }
    }
    maze.key = choice;
    maze.gate = spine.at(-2);
  }
  const minimumRoute = maze.key < 0 ? spine.length - 1 : survey.distance[maze.key] + routeTo(maze, maze.key, maze.exit).length - 1;
  maze.minimumRoute = minimumRoute;
  maze.refills = new Set(survey.queue.filter(index => !spine.includes(index) && index !== maze.key && passages(maze, index).length === 1 && random() < .32));
  return maze;
}
