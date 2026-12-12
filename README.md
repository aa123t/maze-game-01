# Silt Signal

<div align="center">
<a href="https://make.fun/bounty/best-maze-game-20261212-1200"><img src="https://make.fun/badge/best-maze-game-20261212-1200.svg" alt="Make.fun maze bounty"></a>
<a href="https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard"><img src="https://make.fun/badge/best-maze-game-20261212-1200/aa123t/maze-game-01/rank.svg" alt="Maze bounty rank"></a>
<a href="https://make.fun/bounty/best-maze-game-20261212-1200"><img src="https://make.fun/badge/best-maze-game-20261212-1200/aa123t/maze-game-01/reward.svg" alt="Maze bounty reward"></a>
</div>

A self-contained, offline maze expedition. Survey drowned corridors, manage dwindling oxygen, spend sonar and seam-cutter charges wisely, recover the brass fuse, and find the lift before the silt surge catches up.

## Play

Open `game/index.html` in a desktop browser or serve the `game/` directory with `node serve.ts`. Move with WASD or the arrow keys; click an adjacent corridor to move. Press Space or 1 to ping sonar, 2 to arm the seam cutter, and 3 to use spare air. The sound toggle controls synthesized Web Audio. Every sector grows larger; later sectors add a fuse-locked exit and harsher oxygen penalties. A browser's module security may require the local server rather than opening the file directly.

No dependencies, downloads, or network requests are used by the game.
