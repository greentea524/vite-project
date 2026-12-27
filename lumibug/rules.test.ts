import { describe, expect, it } from "vitest";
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
  TUNNEL_ROW,
  WIDTH,
  tileKey,
  wrapColumn,
  type Direction,
  type Maze,
  type Tile,
} from "./maze";
import { LumibugGame, START_LIVES, difficulty, type GameEvent } from "./rules";

const exits = (maze: Maze, { x, y }: Tile): Direction[] =>
  DIRECTIONS.filter((dir) => maze.isPath(x + STEP[dir].x, y + STEP[dir].y));

function paths(maze: Maze): Tile[] {
  const tiles: Tile[] = [];
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) if (maze.isPath(x, y)) tiles.push({ x, y });
  }
  return tiles;
}

describe.each(MAZES.map((maze, i) => [i + 1, maze] as const))("maze %i", (_, maze) => {
  it("is the right size, symmetric and closed except for the tunnel", () => {
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        expect(maze.isWall(x, y)).toBe(maze.isWall(WIDTH - 1 - x, y));
      }
      expect(maze.isWall(0, y)).toBe(y !== TUNNEL_ROW);
    }
    for (let x = 0; x < WIDTH; x++) {
      expect(maze.isWall(x, 0) && maze.isWall(x, HEIGHT - 1)).toBe(true);
    }
  });

  it("can be walked everywhere from the start", () => {
    const seen = new Set([tileKey(PLAYER_START.x, PLAYER_START.y)]);
    const queue = [PLAYER_START];
    for (const tile of queue) {
      for (const dir of exits(maze, tile)) {
        const next = { x: wrapColumn(tile.x + STEP[dir].x), y: tile.y + STEP[dir].y };
        if (seen.has(tileKey(next.x, next.y))) continue;
        seen.add(tileKey(next.x, next.y));
        queue.push(next);
      }
    }
    expect(seen.size).toBe(paths(maze).length);
  });

  it("has no dead ends and no open squares", () => {
    for (const tile of paths(maze)) {
      expect(exits(maze, tile).length, `exits at ${tile.x},${tile.y}`).toBeGreaterThan(1);
      const { x, y } = tile;
      const square =
        maze.isPath(x + 1, y) && maze.isPath(x, y + 1) && maze.isPath(x + 1, y + 1);
      expect(square, `open square at ${x},${y}`).toBe(false);
    }
  });

  it("has four flowers, and clear tiles for everyone to start on", () => {
    expect(maze.tiles("o")).toHaveLength(4);
    for (const { x, y } of [PLAYER_START, FRUIT_TILE, CAVE_EXIT]) {
      expect(maze.at(x, y)).toBe(" ");
    }
  });
});

const started = (level = 1): LumibugGame => {
  const game = new LumibugGame(() => 0.4, level);
  game.step(2.3);
  expect(game.phase).toBe("playing");
  return game;
};

/** Puts the player exactly on a tile. */
const placePlayer = (game: LumibugGame, tile: Tile, dir: Direction = "right"): void => {
  Object.assign(game.player, { tile: { ...tile }, dir, progress: 0 });
};

const types = (events: GameEvent[]): string[] => events.map(({ type }) => type);

/** Leaves the player alone in the maze. */
const withoutBats = (game: LumibugGame): LumibugGame => {
  game.bats = [];
  return game;
};

describe("the player", () => {
  it("waits for Ready, then eats sparks along the way", () => {
    const game = new LumibugGame();
    game.steer("right");
    expect(game.step(1)).toEqual([]);
    expect(game.player.tile).toEqual(PLAYER_START);
    const events = game.step(2);
    expect(types(events)).toContain("spark");
    expect(game.score).toBeGreaterThan(0);
  });

  it("stops at walls", () => {
    const game = withoutBats(started());
    game.steer("left");
    game.step(5);
    expect(game.player.moving).toBe(false);
    expect(exits(game.maze, game.player.tile)).not.toContain(game.player.dir);
  });

  it("remembers a turn until there is a gap for it", () => {
    const game = withoutBats(started());
    placePlayer(game, { x: 2, y: 3 });
    game.steer("down"); // walls below until column 4
    game.step(0.8);
    expect(game.player.tile.x).toBe(4);
    expect(game.player.dir).toBe("down");
  });

  it("turns back at once, even between tiles", () => {
    const game = withoutBats(started());
    placePlayer(game, { x: 4, y: 3 });
    game.step(0.05);
    game.steer("left");
    game.step(0.02);
    expect(game.player.dir).toBe("left");
  });

  it("comes out of the other side of the tunnel", () => {
    const game = withoutBats(started());
    placePlayer(game, { x: 0, y: TUNNEL_ROW }, "left");
    game.step(0.4);
    expect(game.player.tile.x).toBeGreaterThan(WIDTH - 4);
  });

  it("covers the same ground whatever the frame rate", () => {
    const run = (fps: number): number => {
      const game = withoutBats(started());
      placePlayer(game, { x: 1, y: 3 });
      for (let i = 0; i < fps; i++) game.step(1 / fps);
      return game.player.tile.x + game.player.progress;
    };
    expect(run(144)).toBeCloseTo(run(30), 3);
  });
});

describe("bats", () => {
  /** Drops the first bat onto the player. */
  const meet = (game: LumibugGame): GameEvent[] => {
    game.player.progress = 0;
    Object.assign(game.bats[0], {
      state: "out",
      tile: { ...game.player.tile },
      progress: 0,
    });
    return game.step(1 / 60);
  };

  it("cost a life, and the round starts again with the sparks kept", () => {
    const game = started();
    game.steer("right");
    game.step(0.5);
    const sparks = game.sparks.size;
    expect(types(meet(game))).toContain("died");
    expect(game.lives).toBe(START_LIVES - 1);
    game.step(2);
    expect(game.phase).toBe("ready");
    expect(game.sparks.size).toBe(sparks);
  });

  it("end the game when the last life goes", () => {
    const game = started();
    game.lives = 1;
    meet(game);
    expect(types(game.step(2))).toContain("over");
    expect(game.phase).toBe("over");
  });

  it("can be caught after a flower, for doubling scores", () => {
    const game = started();
    const flower = game.maze.tiles("o")[0];
    placePlayer(game, { x: flower.x, y: flower.y + 1 }, "up");
    expect(types(game.step(0.2))).toContain("flower");
    expect(game.bats.every(({ dazed }) => dazed)).toBe(true);

    const first = meet(game).find(({ type }) => type === "bat");
    expect(first).toMatchObject({ score: 200 });
    game.step(0.55);
    game.bats.shift();
    expect(meet(game).find(({ type }) => type === "bat")).toMatchObject({ score: 400 });
    expect(game.lives).toBe(START_LIVES);
  });

  it("fly home when caught and come out dangerous again", () => {
    const game = started();
    game.daze = 6;
    const [bat] = game.bats;
    bat.dazed = true;
    meet(game);
    expect(bat.state).toBe("homing");
    placePlayer(game, { x: 1, y: 19 });
    game.bats = [bat];
    for (let i = 0; i < 400 && bat.state !== "out"; i++) game.step(1 / 60);
    expect(bat.state).toBe("out");
    expect(bat.dazed).toBe(false);
  });

  it("grow in number, up to four", () => {
    expect([1, 2, 3, 4, 9].map((level) => started(level).bats.length)).toEqual([
      2, 3, 4, 4, 4,
    ]);
  });

  it("all leave the cave, and never fly through walls", () => {
    const game = started(3);
    const out = new Set<string>();
    // Inside the cave, where no bat can catch the player
    placePlayer(game, CAVE);
    for (let i = 0; i < 60 * 60; i++) {
      game.step(1 / 60);
      for (const bat of game.bats) {
        expect(game.maze.isWall(bat.tile.x, bat.tile.y)).toBe(false);
        if (bat.state === "out") out.add(bat.hunter);
      }
    }
    expect(out.size).toBe(4);
  });

  it("don't turn back on their own while hunting", () => {
    const game = started();
    const [bat] = game.bats;
    let previous = { ...bat };
    for (let i = 0; i < 60 * 4; i++) {
      game.step(1 / 60);
      if (game.phase !== "playing") break;
      expect(bat.dir).not.toBe(OPPOSITE[previous.dir]);
      previous = { ...bat };
    }
  });
});

describe("levels", () => {
  it("move on to the next maze when everything is eaten", () => {
    const game = withoutBats(started());
    game.flowers.clear();
    game.sparks.clear();
    const { x, y } = PLAYER_START;
    game.sparks.add(tileKey(x + 1, y));
    game.steer("right");
    expect(types(game.step(0.3))).toContain("cleared");
    game.step(2.3);
    expect(game.level).toBe(2);
    expect(game.maze).toBe(MAZES[1]);
    expect(game.sparks.size).toBe(MAZES[1].tiles(".").length);
  });

  it("offer a fruit under the bat cave, then take it away", () => {
    const game = withoutBats(started());
    game.fruit = { kind: 0, left: 1 };
    placePlayer(game, FRUIT_TILE);
    expect(types(game.step(1 / 60))).toContain("fruit");
    expect(game.score).toBeGreaterThanOrEqual(100);
    placePlayer(game, PLAYER_START);
    game.fruit = { kind: 0, left: 0.5 };
    game.step(0.6);
    expect(game.fruit).toBeNull();
  });

  it("get harder but always leave the player a chance", () => {
    for (let level = 1; level < 30; level++) {
      const now = difficulty(level);
      const next = difficulty(level + 1);
      expect(next.bat).toBeGreaterThanOrEqual(now.bat);
      expect(next.dazeSeconds).toBeLessThanOrEqual(now.dazeSeconds);
      expect(now.bat).toBeLessThan(now.player);
      expect(now.dazeSeconds).toBeGreaterThan(0);
    }
  });

  it("give one extra life at 10,000 points", () => {
    const game = withoutBats(started());
    game.score = 9995;
    game.steer("right");
    expect(types(game.step(0.5)).filter((type) => type === "extraLife")).toHaveLength(1);
    expect(game.lives).toBe(START_LIVES + 1);
  });
});
