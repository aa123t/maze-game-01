import { directions, hasWall, neighbor, seededRandom } from './maze.js';

const colors = { mint: '#83e9c5', lime: '#dcfa91', amber: '#ffc366', ink: '#edf6ee', cool: '#8aa9a7' };
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function chartGeometry(canvas, maze) {
  const size = Math.floor(Math.min((canvas.width - 58) / maze.cols, (canvas.height - 30) / maze.rows));
  const width = maze.cols * size;
  const height = maze.rows * size;
  return { size, width, height, left: (canvas.width - width) / 2, top: (canvas.height - height) / 2 };
}

function location(maze, geometry, index) {
  const { size, left, top } = geometry;
  return [left + (index % maze.cols + .5) * size, top + (Math.floor(index / maze.cols) + .5) * size];
}

function line(ctx, x, y, endX, endY, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(endX, endY); ctx.stroke();
}

function ring(ctx, x, y, radius, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke();
}

function diamond(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x, y - radius); ctx.lineTo(x + radius, y);
  ctx.lineTo(x, y + radius); ctx.lineTo(x - radius, y); ctx.closePath(); ctx.fill();
}

function label(ctx, text, x, y, size, color, align = 'left') {
  ctx.font = `bold ${size}px Consolas, monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawChartGrid(ctx, run, geometry) {
  const { maze, fog } = run;
  const { size, left, top, width, height } = geometry;
  ctx.fillStyle = '#091316';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (let index = 0; index < maze.walls.length; index++) {
    const [x, y] = location(maze, geometry, index);
    ctx.fillStyle = fog.lit[index] ? '#2b5755' : fog.walked[index] ? '#24413e' : fog.mapped[index] ? '#1c373a' : '#101f23';
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
    ctx.fillStyle = fog.mapped[index] ? '#729c8b' : '#263c40';
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  for (let index = 0; index < maze.walls.length; index++) {
    const [x, y] = location(maze, geometry, index);
    const half = size / 2;
    const edges = [[x - half, y - half, x + half, y - half], [x + half, y - half, x + half, y + half],
      [x - half, y + half, x + half, y + half], [x - half, y - half, x - half, y + half]];
    directions.forEach((_, direction) => {
      const next = neighbor(maze, index, direction);
      if (next >= 0 && (direction === 0 || direction === 3)) return;
      const mapped = fog.mapped[index] || (next >= 0 && fog.mapped[next]);
      const lit = fog.lit[index] || (next >= 0 && fog.lit[next]);
      if (hasWall(maze, index, direction)) {
        line(ctx, ...edges[direction], '#0b1719', mapped ? 7 : 5);
        line(ctx, ...edges[direction], lit ? '#b7e4d2' : mapped ? '#78aaa2' : '#37535a', mapped ? 2.4 : 1.6);
      } else if (fog.walked[index] && fog.walked[next]) {
        const [nextX, nextY] = location(maze, geometry, next);
        line(ctx, x, y, nextX, nextY, '#79c2a97a', 1.3);
      }
    });
  }
  ctx.strokeStyle = '#6d9691'; ctx.lineWidth = 1; ctx.strokeRect(left - 2.5, top - 2.5, width + 5, height + 5);
  for (let col = 0; col < maze.cols; col += 2) label(ctx, String(col + 1).padStart(2, '0'), left + (col + .5) * size, top - 8, 9, colors.cool, 'center');
  for (let row = 0; row < maze.rows; row++) label(ctx, String.fromCharCode(65 + row), left - 13, top + (row + .5) * size, 10, colors.cool, 'center');
  label(ctx, 'N', left + width + 13, top + 11, 11, colors.mint, 'center');
  line(ctx, left + width + 13, top + 19, left + width + 13, top + 37, colors.cool);
}

function drawMarkers(ctx, run, geometry, now) {
  const { maze, fog } = run;
  const size = geometry.size;
  const [exitX, exitY] = location(maze, geometry, maze.exit);
  ctx.fillStyle = '#382918'; ctx.fillRect(exitX - size * .36, exitY - size * .36, size * .72, size * .72);
  ctx.save(); ctx.shadowColor = colors.amber; ctx.shadowBlur = 12;
  ring(ctx, exitX, exitY, size * .3, colors.amber, 2.4); ctx.restore();
  label(ctx, maze.key >= 0 && !run.hasKey ? '◆' : '↑', exitX, exitY, size * .49, colors.amber, 'center');
  if (maze.key >= 0 && !run.hasKey && fog.mapped[maze.key]) {
    const [keyX, keyY] = location(maze, geometry, maze.key);
    ring(ctx, keyX - 3, keyY - 3, size * .11, colors.amber, 2);
    line(ctx, keyX, keyY, keyX + 7, keyY + 7, colors.amber, 2);
    line(ctx, keyX + 4, keyY + 4, keyX + 8, keyY + 1, colors.amber, 2);
  }
  for (const index of maze.refills) {
    if (!fog.mapped[index]) continue;
    const [x, y] = location(maze, geometry, index);
    label(ctx, '+', x, y, size * .63, colors.mint, 'center');
  }
  for (const cut of run.cuts) {
    const [fromX, fromY] = location(maze, geometry, cut.from);
    const [toX, toY] = location(maze, geometry, cut.to);
    const midX = (fromX + toX) / 2;
    const midY = (fromY + toY) / 2;
    const [dx, dy] = directions[cut.direction];
    for (const side of [-1, 1]) line(ctx, midX + dy * size * .46 * side, midY + dx * size * .46 * side,
      midX + dy * size * .24 * side, midY + dx * size * .24 * side, colors.amber, 3);
    if (now - cut.since < 700) ring(ctx, midX, midY, size * (.18 + (now - cut.since) / 1200), colors.amber);
  }
  const [x, y] = location(maze, geometry, run.position);
  if (run.trap?.until > now) ring(ctx, x, y, size * .43, colors.amber, 3);
  if (run.bump?.until > now) {
    const [bumpX, bumpY] = location(maze, geometry, run.bump.position);
    const [dx, dy] = directions[run.bump.direction];
    line(ctx, bumpX + dx * size / 2 - dy * 8, bumpY + dy * size / 2 - dx * 8, bumpX + dx * size / 2 + dy * 8, bumpY + dy * size / 2 + dx * 8, colors.amber, 4);
  }
  ctx.save(); ctx.shadowColor = colors.lime; ctx.shadowBlur = 13;
  diamond(ctx, x, y, size * .38, colors.lime); ctx.restore();
  diamond(ctx, x, y, size * .23, '#1b352d');
  diamond(ctx, x, y, size * .1, '#f3ffce');
  if (run.armed) ring(ctx, x, y, size * .47, colors.amber, 2);
}

function drawSonar(ctx, run, geometry, now) {
  const ping = run.ping;
  if (!ping || now >= ping.until) return;
  const [x, y] = location(run.maze, geometry, ping.origin);
  const target = run.maze.key >= 0 && !run.hasKey ? run.maze.key : run.maze.exit;
  const [targetX, targetY] = location(run.maze, geometry, target);
  const progress = reducedMotion ? .52 : Math.min(1, (now - ping.since) / 2100);
  const radius = geometry.size * (.65 + (run.config.scan - .65) * progress);
  ctx.save(); ctx.beginPath(); ctx.rect(geometry.left, geometry.top, geometry.width, geometry.height); ctx.clip();
  ctx.setLineDash([5, 5]);
  ring(ctx, x, y, radius, '#a6ffdb', 2);
  ring(ctx, x, y, radius * .78, '#67d5bc88', 1.5);
  ctx.setLineDash([3, 5]);
  const angle = Math.atan2(targetY - y, targetX - x);
  const length = Math.min(radius, Math.max(geometry.size, Math.hypot(targetX - x, targetY - y)));
  const arrowX = x + Math.cos(angle) * length;
  const arrowY = y + Math.sin(angle) * length;
  line(ctx, x, y, arrowX, arrowY, colors.amber, 2.5);
  ctx.setLineDash([]);
  for (const turn of [-.58, .58]) line(ctx, arrowX, arrowY, arrowX - Math.cos(angle + turn) * 13, arrowY - Math.sin(angle + turn) * 13, colors.amber, 3);
  ctx.restore();
  ctx.fillStyle = '#142c28'; ctx.fillRect(geometry.left + 8, geometry.top + 8, 141, 23);
  label(ctx, '◉  SONAR RETURN', geometry.left + 17, geometry.top + 20, 13, colors.mint);
}

function drawVerdict(ctx, run, now) {
  const { width, height } = ctx.canvas;
  const middle = width / 2;
  const top = height * .22;
  const success = run.phase === 'clear';
  const accent = success ? colors.lime : colors.amber;
  ctx.fillStyle = '#08111583'; ctx.fillRect(0, 0, width, height);
  if (success) {
    const random = seededRandom(942);
    for (let count = 0; count < 90; count++) {
      const angle = random() * Math.PI * 2;
      const spread = random() * (reducedMotion ? .8 : Math.min(1, Math.max(.35, (now - run.ended) / 550)));
      const x = middle + Math.cos(angle) * (spread * 420 + 30);
      const y = height / 2 + Math.sin(angle) * (spread * 235 + 40);
      ctx.globalAlpha = .25 + random() * .6;
      diamond(ctx, x, y, 1 + random() * 3, count % 3 ? colors.mint : colors.amber);
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#102326'; ctx.fillRect(middle - 211, top, 422, 231);
  ctx.strokeStyle = accent; ctx.lineWidth = 1.5; ctx.strokeRect(middle - 211, top, 422, 231);
  line(ctx, middle - 211, top, middle + 211, top, accent, 4);
  label(ctx, success ? '◈  TRANSMISSION COMPLETE' : '△  EXPEDITION INTERRUPTED', middle, top + 36, 14, accent, 'center');
  ctx.font = '800 43px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = colors.ink;
  ctx.fillText(success ? (run.level === 3 ? 'Array restored' : 'Signal acquired') : 'Out of oxygen', middle, top + 86);
  label(ctx, success ? `SECTOR ${String(run.level + 1).padStart(2, '0')} CLEARED  /  ${run.steps} STEPS` : 'RETRY WITH THE SAME CHART', middle, top + 131, 14, colors.mint, 'center');
}

export function drawChart(ctx, run, now) {
  const geometry = chartGeometry(ctx.canvas, run.maze);
  drawChartGrid(ctx, run, geometry);
  drawSonar(ctx, run, geometry, now);
  drawMarkers(ctx, run, geometry, now);
  if (run.phase !== 'dive') drawVerdict(ctx, run, now);
}

export function drawMinimap(ctx, run) {
  const { maze, fog } = run;
  const { width, height } = ctx.canvas;
  const size = Math.floor(Math.min((width - 20) / maze.cols, (height - 10) / maze.rows));
  const geometry = { size, left: (width - size * maze.cols) / 2, top: (height - size * maze.rows) / 2 };
  ctx.fillStyle = '#091518'; ctx.fillRect(0, 0, width, height);
  label(ctx, 'N', 17, 15, 10, colors.cool, 'center');
  line(ctx, 17, 23, 17, 35, colors.cool);
  for (let index = 0; index < fog.mapped.length; index++) {
    const [x, y] = location(maze, geometry, index);
    if (!fog.mapped[index]) {
      ctx.fillStyle = '#294346'; ctx.fillRect(Math.floor(x), Math.floor(y), 1, 1);
      continue;
    }
    ctx.fillStyle = fog.walked[index] ? '#74a89c' : fog.lit[index] ? '#50867e' : '#2e5656';
    ctx.fillRect(x - size / 2 + 1, y - size / 2 + 1, size - 2, size - 2);
    for (const direction of [1, 2]) {
      const next = neighbor(maze, index, direction);
      if (next >= 0 && fog.mapped[next] && !hasWall(maze, index, direction)) {
        const [nextX, nextY] = location(maze, geometry, next);
        line(ctx, x, y, nextX, nextY, '#6ba798', 2);
      }
    }
  }
  const [exitX, exitY] = location(maze, geometry, maze.exit);
  ring(ctx, exitX, exitY, 3, colors.amber, 1.6);
  const [x, y] = location(maze, geometry, run.position);
  diamond(ctx, x, y, 4.5, colors.lime);
}
