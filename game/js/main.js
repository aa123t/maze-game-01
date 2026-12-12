import { beginDive, elapsedSeconds, moveDiver, useTool } from './expedition.js';
import { directions, hasWall, neighbor, routeTo, seededRandom } from './maze.js';
import { exploredPercent } from './fog.js';
import { chartGeometry, drawChart, drawMinimap } from './render.js';
import { DiveAudio } from './audio.js';

const chart = document.querySelector('#maze');
const context = chart.getContext('2d');
const minimap = document.querySelector('#minimap').getContext('2d');
const buttons = Object.fromEntries(['sonar', 'break', 'air'].map(tool => [tool, document.querySelector(`.tool[data-tool="${tool}"]`)]));
const audio = new DiveAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot') || '';
const seed = Number(params.get('seed')) || 7;
const sectorNames = ['The Intake', 'The Switchyard', 'The Undertow', 'The Black Array'];
let run = beginDive(0, seed);
let priorFrame = 0;
let lastSecond = -1;
let motionFrame = 0;
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function locateShot(name) {
  const route = routeTo(run.maze, run.maze.start, run.maze.exit);
  const routeIndex = Math.min(route.length - 2, Math.floor((route.length - 1) * ({ cover: .17, play: .39, tool: .51, clear: .83 }[name])));
  run.position = route[routeIndex];
  run.started = performance.now() - (name === 'cover' ? 34000 : name === 'clear' ? 89000 : 61000);
  run.steps = routeIndex + (name === 'cover' ? 3 : 12);
  run.oxygen = Math.max(20, run.capacity - run.steps - 14);
  const trailStart = Math.max(0, routeIndex - 10);
  for (let index = trailStart; index <= routeIndex; index++) run.fog.walked[route[index]] = 1;
  run.fog.walked[run.maze.start] = 1;
  for (let index = 0; index < run.fog.mapped.length; index++) {
    const dx = Math.abs(index % run.maze.cols - run.position % run.maze.cols);
    const dy = Math.abs(Math.floor(index / run.maze.cols) - Math.floor(run.position / run.maze.cols));
    if (!run.fog.walked[index] && dx + dy < 5 && (index + seed) % 4 !== 0) run.fog.mapped[index] = 1;
  }
  run.fog.count = run.fog.mapped.reduce((sum, value) => sum + value, 0);
  if (name === 'tool') {
    run.ping = { origin: run.position, since: performance.now() - 320, until: performance.now() + 4200 };
    run.armed = true;
  }
  if (name === 'clear') {
    run.phase = 'clear';
    run.ended = performance.now();
    run.steps = run.maze.minimumRoute;
    run.position = run.maze.exit;
    run.fog.walked[run.maze.exit] = 1;
    run.fog.mapped[run.maze.exit] = 1;
    run.fog.count++;
  }
}
if (['cover', 'play', 'tool', 'clear'].includes(shot)) locateShot(shot);

function updateText(now) {
  const seconds = elapsedSeconds(run, now);
  document.querySelector('#timer').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  document.querySelector('#steps').textContent = String(run.steps).padStart(3, '0');
  document.querySelector('#percent').textContent = `${exploredPercent(run.fog)}%`;
  document.querySelector('#air').textContent = `${run.oxygen} / ${run.capacity}`;
  document.querySelector('#air-bar').style.width = `${run.oxygen * 100 / run.capacity}%`;
  document.querySelector('.meter').setAttribute('aria-valuenow', String(Math.round(run.oxygen * 100 / run.capacity)));
  const charges = { sonar: run.charges.sonar, break: run.charges.break, air: run.charges.air };
  for (const tool of Object.keys(buttons)) {
    const button = buttons[tool];
    button.querySelector('strong').textContent = `×${charges[tool]}`;
    button.disabled = run.phase !== 'dive' || charges[tool] === 0 || (tool === 'break' && run.armed);
    button.setAttribute('aria-pressed', String(tool === 'break' && run.armed));
  }
  const coordinate = `${String.fromCharCode(65 + Math.floor(run.position / run.maze.cols))} · ${String(run.position % run.maze.cols + 1).padStart(2, '0')}`;
  document.querySelector('#coordinate').textContent = `FIX ${coordinate}`;
  document.querySelector('#sector').textContent = `SECTOR ${String(run.level + 1).padStart(2, '0')} / 04`;
  document.querySelector('#sector-name').textContent = sectorNames[run.level];
  document.querySelector('#dimensions').textContent = `${run.maze.cols} × ${run.maze.rows} GRID`;
  document.querySelector('#objective').textContent = run.maze.key >= 0 && !run.hasKey ? 'FIND THE BRASS FUSE' : 'FIND THE EXIT LIFT';
  const status = document.querySelector('#status');
  status.textContent = run.message;
  status.dataset.alert = String(run.alert);
  const advance = document.querySelector('#advance');
  advance.hidden = run.phase === 'dive';
  advance.textContent = run.phase === 'clear' ? run.level < 3 ? 'DESCEND TO NEXT SECTOR  →' : 'SIGNAL RESTORED · NEW DIVE' : 'RETRY SECTOR  ↻';
  document.querySelector('#verdict').hidden = run.phase === 'dive';
}

function frame(now) {
  if (now - priorFrame >= 70) {
    priorFrame = now;
    drawChart(context, run, now);
    drawMinimap(minimap, run);
    updateText(now);
    const second = elapsedSeconds(run, now);
    if (run.started !== null && second !== lastSecond) {
      lastSecond = second;
      if (run.phase === 'dive' && run.oxygen < 26 && run.oxygen > 0 && run.oxygen % 4 < 2) audio.play('trap');
    }
  }
  motionFrame = requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function action(result) {
  if (result === 'bump') audio.play('bump');
  else if (result) audio.play(result);
  updateText(performance.now());
}
function onTool(tool) { action(useTool(run, tool, performance.now())); }
function onDirection(direction) { action(moveDiver(run, direction, performance.now())); }

function onKey(event) {
  const key = event.key.toLowerCase();
  const direction = { arrowup: 0, w: 0, arrowright: 1, d: 1, arrowdown: 2, s: 2, arrowleft: 3, a: 3 }[key];
  if (direction !== undefined) { event.preventDefault(); onDirection(direction); return; }
  if (event.repeat) return;
  if (key === ' ' || key === '1') { event.preventDefault(); onTool('sonar'); }
  if (key === '2') onTool('break');
  if (key === '3') onTool('air');
}

function onChartClick(event) {
  const bounds = chart.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * chart.width / bounds.width;
  const y = (event.clientY - bounds.top) * chart.height / bounds.height;
  const geometry = chartGeometry(chart, run.maze);
  const col = Math.floor((x - geometry.left) / geometry.size);
  const row = Math.floor((y - geometry.top) / geometry.size);
  if (col < 0 || col >= run.maze.cols || row < 0 || row >= run.maze.rows) return;
  const target = row * run.maze.cols + col;
  const direction = directions.findIndex((_, index) => neighbor(run.maze, run.position, index) === target);
  if (direction >= 0) onDirection(direction);
}

function prepareRun(level) {
  const random = seededRandom((seed ^ Math.imul(run.steps + 1, 0x85ebca6b) ^ ((Date.now() >>> 0))) >>> 0);
  cancelAnimationFrame(motionFrame);
  run = beginDive(level, Math.floor(random() * 0xffffffff));
  lastSecond = -1;
  updateText(performance.now());
  motionFrame = requestAnimationFrame(frame);
}

window.addEventListener('keydown', onKey);
chart.addEventListener('click', onChartClick);
for (const button of document.querySelectorAll('.tool[data-tool]')) button.addEventListener('click', () => onTool(button.dataset.tool));
document.querySelector('#sound').addEventListener('click', event => audio.toggle(event.currentTarget));
document.querySelector('#reset').addEventListener('click', () => prepareRun(run.level));
document.querySelector('#advance').addEventListener('click', () => prepareRun(run.phase === 'clear' ? (run.level + 1) % 4 : run.level));
updateText(performance.now());
