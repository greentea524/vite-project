// The rules of the game, with no graphics, sound or input. Call step() with the
// time that has passed, then read the state and the events that happened.

import {
  DIRECTIONS,
  FRUIT_TILE,
  HEIGHT,
  CAVE,
  CAVE_EXIT,
  MAZES,
  OPPOSITE,
  PLAYER_START,
  STEP,
  WIDTH,
  tileKey,
  wrapColumn,
  type Direction,
  type Maze,
  type Tile,
} from "./maze";

export const START_LIVES = 3;
export const EXTRA_LIFE_SCORE = 10000;
const SPARK_SCORE = 10;
const FLOWER_SCORE = 50;
const BAT_SCORES = [200, 400, 800, 1600];
const FRUIT_SECONDS = 9;

// How long each phase lasts before the game moves on
const PHASE_SECONDS = { ready: 2.2, caught: 0.5, dying: 1.8, cleared: 2.2 };

/** Bats take turns between spreading out and hunting. */
const WAVES = [8, 16, 8, 18, 6, 22, 5, Infinity];

const HOMING_SPEED = 14;
const CAVE_SPEED = 3;
// Touching means closer than this, in tiles
const REACH = 0.62;
// Small enough that nothing can pass through anything else
const MAX_STEP = 1 / 60;

export type Phase = "ready" | "playing" | "caught" | "dying" | "cleared" | "over";

export const FRUITS = [
  { name: "strawberry", score: 100 },
  { name: "blueberry", score: 300 },
  { name: "orange", score: 500 },
  { name: "apple", score: 700 },
  { name: "melon", score: 1000 },
] as const;

export type GameEvent =
  | { type: "spark" | "flower"; tile: Tile }
  | { type: "bat" | "fruit"; score: number; x: number; y: number }
  | { type: "fruitAppeared" | "extraLife" | "died" | "cleared" | "over" | "ready" };

/** Moves between tile centres: `progress` of the way from `tile` along `dir`. */
export interface Mover {
  tile: Tile;
  dir: Direction;
  progress: number;
  moving: boolean;
}

// Each bat hunts in its own way, so together they surround the player
export type Hunter = "chaser" | "ambusher" | "flanker" | "shy";
export type BatState = "home" | "leaving" | "out" | "homing";

export interface Bat extends Mover {
  hunter: Hunter;
  state: BatState;
  dazed: boolean;
  /** Seconds until it leaves the cave */
  wait: number;
}

const BAT_SETUP: { hunter: Hunter; start: Tile; wait: number; corner: Tile }[] = [
  { hunter: "chaser", start: CAVE_EXIT, wait: 0, corner: { x: WIDTH - 2, y: -1 } },
  { hunter: "ambusher", start: CAVE, wait: 3, corner: { x: 1, y: -1 } },
  {
    hunter: "flanker",
    start: { x: CAVE.x - 1, y: CAVE.y },
    wait: 10,
    corner: { x: WIDTH - 2, y: HEIGHT },
  },
  {
    hunter: "shy",
    start: { x: CAVE.x + 1, y: CAVE.y },
    wait: 20,
    corner: { x: 1, y: HEIGHT },
  },
];

/** Everything that gets harder, in tiles per second and seconds. */
export function difficulty(level: number): {
  player: number;
  bat: number;
  dazed: number;
  dazeSeconds: number;
  /** How much of its usual wait each bat spends in the cave */
  caveWait: number;
  bats: number;
} {
  const step = Math.min(level - 1, 10);
  return {
    player: 6.6 + step * 0.1,
    bat: 4.7 + step * 0.22,
    dazed: 3.4 + step * 0.1,
    dazeSeconds: Math.max(2, 8 - step * 0.6),
    caveWait: Math.max(0.3, 1 - step * 0.12),
    // Two to learn on, then one more each level
    bats: Math.min(BAT_SETUP.length, level + 1),
  };
}

export function position(mover: Mover): Tile {
  const step = STEP[mover.dir];
  return {
    x: mover.tile.x + step.x * mover.progress,
    y: mover.tile.y + step.y * mover.progress,
  };
}

export class LumibugGame {
  phase: Phase = "ready";
  score = 0;
  lives = START_LIVES;
  maze: Maze = MAZES[0];
  readonly sparks = new Set<number>();
  readonly flowers = new Set<number>();
  player!: Mover;
  bats: Bat[] = [];
  fruit: { kind: number; left: number } | null = null;
  /** Seconds for which bats can be caught */
  daze = 0;
  /** Seconds since the current phase began */
  phaseTime = 0;

  private wanted: Direction | null = null;
  private chain = 0;
  private wave = 0;
  private waveTime = 0;
  private totalSparks = 0;
  private gotExtraLife = false;
  private events: GameEvent[] = [];

  constructor(
    private readonly random: () => number = Math.random,
    public level = 1,
  ) {
    this.startLevel();
  }

  /** The player's turn is remembered until there is a gap to take it. */
  steer(direction: Direction): void {
    this.wanted = direction;
  }

  /** Advances the game and returns what happened on the way. */
  step(seconds: number): GameEvent[] {
    this.events = [];
    for (let left = seconds; left > 1e-9; left -= MAX_STEP) {
      this.tick(Math.min(left, MAX_STEP));
    }
    return this.events;
  }

  get scattering(): boolean {
    return this.wave % 2 === 0;
  }

  private tick(dt: number): void {
    this.phaseTime += dt;
    switch (this.phase) {
      case "ready":
        if (this.phaseTime >= PHASE_SECONDS.ready) this.enter("playing");
        break;
      case "playing":
        this.play(dt);
        break;
      case "caught":
        // The world holds its breath, but caught bats hurry home
        this.moveBats(dt, true);
        if (this.phaseTime >= PHASE_SECONDS.caught) this.enter("playing");
        break;
      case "dying":
        if (this.phaseTime < PHASE_SECONDS.dying) break;
        if (this.lives > 0) {
          this.placeEveryone();
        } else {
          this.enter("over");
          this.events.push({ type: "over" });
        }
        break;
      case "cleared":
        if (this.phaseTime < PHASE_SECONDS.cleared) break;
        this.level++;
        this.startLevel();
        break;
      case "over":
        break;
    }
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }

  private startLevel(): void {
    this.maze = MAZES[(this.level - 1) % MAZES.length];
    this.sparks.clear();
    this.flowers.clear();
    for (const { x, y } of this.maze.tiles(".")) this.sparks.add(tileKey(x, y));
    for (const { x, y } of this.maze.tiles("o")) this.flowers.add(tileKey(x, y));
    this.totalSparks = this.sparks.size;
    this.placeEveryone();
  }

  private placeEveryone(): void {
    const { caveWait, bats } = difficulty(this.level);
    this.player = { tile: { ...PLAYER_START }, dir: "left", progress: 0, moving: false };
    this.wanted = null;
    this.bats = BAT_SETUP.slice(0, bats).map(({ hunter, start, wait }) => ({
      hunter,
      tile: { ...start },
      dir: start === CAVE_EXIT ? "left" : "up",
      progress: 0,
      moving: true,
      state: start === CAVE_EXIT ? "out" : "home",
      dazed: false,
      wait: wait * caveWait,
    }));
    this.daze = 0;
    this.fruit = null;
    this.wave = 0;
    this.waveTime = 0;
    this.enter("ready");
    this.events.push({ type: "ready" });
  }

  private play(dt: number): void {
    if (this.daze > 0) {
      this.daze = Math.max(0, this.daze - dt);
      if (this.daze === 0) {
        for (const bat of this.bats) bat.dazed = false;
      }
    } else {
      this.waveTime += dt;
      if (this.waveTime >= WAVES[this.wave]) {
        this.wave++;
        this.waveTime = 0;
        this.turnBatsBack();
      }
    }
    if (this.fruit && (this.fruit.left -= dt) <= 0) this.fruit = null;

    this.movePlayer(dt);
    if (this.phase !== "playing") return;
    this.moveBats(dt, false);
    this.checkTouches();
  }

  private movePlayer(dt: number): void {
    const { player } = this;
    if (this.wanted === OPPOSITE[player.dir] && player.progress > 0) turnBack(player);

    let distance = difficulty(this.level).player * dt;
    while (distance > 0) {
      if (player.progress === 0) {
        if (this.wanted && this.canGo(player.tile, this.wanted)) player.dir = this.wanted;
        player.moving = this.canGo(player.tile, player.dir);
        if (!player.moving) return;
      }
      const arrived = advance(player, distance);
      distance -= arrived.used;
      if (arrived.atCentre) {
        this.eat(player.tile);
        if (this.phase !== "playing") return;
      }
    }
  }

  private canGo(tile: Tile, dir: Direction): boolean {
    return this.maze.isPath(tile.x + STEP[dir].x, tile.y + STEP[dir].y);
  }

  private eat(tile: Tile): void {
    const key = tileKey(tile.x, tile.y);
    if (this.sparks.delete(key)) {
      this.addScore(SPARK_SCORE);
      this.events.push({ type: "spark", tile: { ...tile } });
      const eaten = this.totalSparks - this.sparks.size;
      if (
        eaten === Math.floor(this.totalSparks * 0.35) ||
        eaten === Math.floor(this.totalSparks * 0.7)
      ) {
        this.fruit = {
          kind: Math.min(this.level - 1, FRUITS.length - 1),
          left: FRUIT_SECONDS,
        };
        this.events.push({ type: "fruitAppeared" });
      }
    } else if (this.flowers.delete(key)) {
      this.addScore(FLOWER_SCORE);
      this.events.push({ type: "flower", tile: { ...tile } });
      this.daze = difficulty(this.level).dazeSeconds;
      this.chain = 0;
      for (const bat of this.bats) bat.dazed = bat.state !== "homing";
      this.turnBatsBack();
    }
    if (this.sparks.size === 0 && this.flowers.size === 0) {
      this.enter("cleared");
      this.events.push({ type: "cleared" });
    }
  }

  private checkTouches(): void {
    const at = position(this.player);
    if (this.fruit && near(at, FRUIT_TILE)) {
      const { score } = FRUITS[this.fruit.kind];
      this.fruit = null;
      this.addScore(score);
      this.events.push({ type: "fruit", score, ...FRUIT_TILE });
    }
    for (const bat of this.bats) {
      if (bat.state !== "out" || !near(at, position(bat))) continue;
      if (bat.dazed) {
        const score = BAT_SCORES[Math.min(this.chain++, BAT_SCORES.length - 1)];
        bat.dazed = false;
        bat.state = "homing";
        this.addScore(score);
        this.events.push({ type: "bat", score, ...position(bat) });
        this.enter("caught");
      } else {
        this.lives--;
        this.enter("dying");
        this.events.push({ type: "died" });
      }
      return;
    }
  }

  private addScore(points: number): void {
    this.score += points;
    if (!this.gotExtraLife && this.score >= EXTRA_LIFE_SCORE) {
      this.gotExtraLife = true;
      this.lives++;
      this.events.push({ type: "extraLife" });
    }
  }

  private turnBatsBack(): void {
    for (const bat of this.bats) {
      if (bat.state === "out" && bat.progress > 0) turnBack(bat);
    }
  }

  private moveBats(dt: number, homingOnly: boolean): void {
    for (const bat of this.bats) {
      if (homingOnly && bat.state !== "homing") continue;
      if (bat.state === "home") {
        bat.wait -= dt;
        if (bat.wait > 0) continue;
        bat.state = "leaving";
      }
      let distance = this.batSpeed(bat) * dt;
      while (distance > 0) {
        if (bat.progress === 0) bat.dir = this.chooseTurn(bat);
        distance -= advance(bat, distance).used;
      }
    }
  }

  private batSpeed(bat: Bat): number {
    const speeds = difficulty(this.level);
    if (bat.state === "homing") return HOMING_SPEED;
    if (bat.state === "leaving") return CAVE_SPEED;
    const speed = bat.dazed ? speeds.dazed : speeds.bat;
    if (this.maze.isTunnel(bat.tile.x, bat.tile.y)) return speed * 0.6;
    // The chaser hurries once the maze is nearly empty
    const rush = bat.hunter === "chaser" && this.sparks.size < this.totalSparks * 0.2;
    return rush && !bat.dazed ? speed * 1.08 : speed;
  }

  private chooseTurn(bat: Bat): Direction {
    const { tile } = bat;
    if (bat.state === "homing" && tile.x === CAVE.x && tile.y === CAVE.y) {
      bat.state = "leaving";
    }
    if (bat.state === "leaving") {
      if (tile.x !== CAVE.x) return tile.x < CAVE.x ? "right" : "left";
      if (tile.y > CAVE_EXIT.y) return "up";
      bat.state = "out";
      return this.random() < 0.5 ? "left" : "right";
    }
    if (bat.state === "homing") {
      if (tile.x === CAVE.x && tile.y >= CAVE_EXIT.y && tile.y < CAVE.y) return "down";
      return this.shortestWay(tile, CAVE_EXIT);
    }

    // Never straight back, except out of a dead end
    const options = DIRECTIONS.filter(
      (dir) => dir !== OPPOSITE[bat.dir] && this.canGo(tile, dir),
    );
    if (options.length === 0) return OPPOSITE[bat.dir];
    if (bat.dazed) return options[Math.floor(this.random() * options.length)];

    const target = this.target(bat);
    let best = options[0];
    let bestDistance = Infinity;
    for (const dir of options) {
      const distance = Math.hypot(
        wrapColumn(tile.x + STEP[dir].x) - target.x,
        tile.y + STEP[dir].y - target.y,
      );
      if (distance < bestDistance) {
        best = dir;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** The tile a bat is heading for. */
  target(bat: Bat): Tile {
    const setup = BAT_SETUP.find(({ hunter }) => hunter === bat.hunter)!;
    if (this.scattering) return setup.corner;
    const { tile, dir } = this.player;
    const ahead = (tiles: number): Tile => ({
      x: tile.x + STEP[dir].x * tiles,
      y: tile.y + STEP[dir].y * tiles,
    });
    switch (bat.hunter) {
      case "chaser":
        return tile;
      case "ambusher":
        return ahead(4);
      case "flanker": {
        // The far side of the player from the chaser
        const chaser = this.bats.find(({ hunter }) => hunter === "chaser")!.tile;
        const pivot = ahead(2);
        return { x: pivot.x * 2 - chaser.x, y: pivot.y * 2 - chaser.y };
      }
      case "shy":
        return Math.hypot(bat.tile.x - tile.x, bat.tile.y - tile.y) > 6
          ? tile
          : setup.corner;
    }
  }

  private shortestWay(from: Tile, to: Tile): Direction {
    // Search outwards from the goal until it reaches `from`
    const seen = new Set([tileKey(to.x, to.y)]);
    const queue = [to];
    for (const tile of queue) {
      for (const dir of DIRECTIONS) {
        const x = wrapColumn(tile.x - STEP[dir].x);
        const y = tile.y - STEP[dir].y;
        if (!this.maze.isPath(x, y) || seen.has(tileKey(x, y))) continue;
        if (x === from.x && y === from.y) return dir;
        seen.add(tileKey(x, y));
        queue.push({ x, y });
      }
    }
    return "up";
  }
}

/** Moves up to `distance`, stopping at the next tile centre. */
function advance(mover: Mover, distance: number): { used: number; atCentre: boolean } {
  const used = Math.min(distance, 1 - mover.progress);
  mover.progress += used;
  if (mover.progress < 1 - 1e-9) return { used, atCentre: false };
  mover.tile = {
    x: wrapColumn(mover.tile.x + STEP[mover.dir].x),
    y: mover.tile.y + STEP[mover.dir].y,
  };
  mover.progress = 0;
  return { used: Math.max(used, 1e-9), atCentre: true };
}

function turnBack(mover: Mover): void {
  mover.tile = {
    x: wrapColumn(mover.tile.x + STEP[mover.dir].x),
    y: mover.tile.y + STEP[mover.dir].y,
  };
  mover.dir = OPPOSITE[mover.dir];
  mover.progress = 1 - mover.progress;
}

function near(a: Tile, b: Tile): boolean {
  const across = Math.abs(a.x - b.x);
  return Math.hypot(Math.min(across, WIDTH - across), a.y - b.y) < REACH;
}
