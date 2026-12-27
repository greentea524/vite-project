// The mazes, and how to get around them. Positions are in tiles: column 0 is
// the left edge, row 0 the top.

export type Direction = "up" | "left" | "down" | "right";

export const DIRECTIONS: Direction[] = ["up", "left", "down", "right"];

export const STEP: Record<Direction, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  down: { x: 0, y: 1 },
  right: { x: 1, y: 0 },
};

export const OPPOSITE: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export interface Tile {
  x: number;
  y: number;
}

export const WIDTH = 19;
export const HEIGHT = 21;

// Every maze has the same middle, so these never move
export const TUNNEL_ROW = 9;
export const CAVE: Tile = { x: 9, y: 9 };
export const CAVE_EXIT: Tile = { x: 9, y: 7 };
export const FRUIT_TILE: Tile = { x: 9, y: 11 };
export const PLAYER_START: Tile = { x: 9, y: 15 };

// Left half and centre column; the right half mirrors it.
//   # wall   . spark  o flower   - bat door   G bat cave
//   a blank is a path with nothing to eat on it
const HALVES = [
  [
    "##########",
    "#....#....",
    "#o##.#.##.",
    "#.........",
    "#.##.##.##",
    "#....#...#",
    "####.#.#.#",
    "####.#    ",
    "####.# ##-",
    "    .  #GG",
    "####.# ###",
    "####.#    ",
    "####.#.###",
    "#.........",
    "#.##.#.##.",
    "#o.#.#.#. ",
    "##.#.#.#.#",
    "#........#",
    "#.##.###.#",
    "#.........",
    "##########",
  ],
  [
    "##########",
    "#.........",
    "#.###.###.",
    "#o#...#...",
    "#.#.###.##",
    "#.........",
    "###.##.###",
    "###.##    ",
    "###.## ##-",
    "   .   #GG",
    "###.## ###",
    "###.##    ",
    "###.##.###",
    "#.........",
    "#.##.###.#",
    "#o#...... ",
    "#.#.##.##.",
    "#...##....",
    "#.####.##.",
    "#.........",
    "##########",
  ],
  [
    "##########",
    "#...#.....",
    "#.#...#.##",
    "#o#.#.....",
    "#...#.###.",
    "###.......",
    "###.##.###",
    "###.##    ",
    "###.## ##-",
    "   .   #GG",
    "###.## ###",
    "###.##    ",
    "###.##.###",
    "#.........",
    "#.#.##.###",
    "#o#...... ",
    "#.#.##.##.",
    "#...#.....",
    "#.###.###.",
    "#.........",
    "##########",
  ],
];

export class Maze {
  private readonly rows: string[];

  constructor(half: string[]) {
    this.rows = half.map(
      (row) => row + [...row.slice(0, WIDTH - row.length)].reverse().join(""),
    );
  }

  at(x: number, y: number): string {
    return this.rows[y]?.[wrapColumn(x)] ?? "#";
  }

  isWall(x: number, y: number): boolean {
    return this.at(x, y) === "#";
  }

  /** Open to everyone; the cave and its door are for bats only. */
  isPath(x: number, y: number): boolean {
    return !"#-G".includes(this.at(x, y));
  }

  isTunnel(x: number, y: number): boolean {
    return y === TUNNEL_ROW && (x < 3 || x > WIDTH - 4);
  }

  tiles(kind: string): Tile[] {
    const found: Tile[] = [];
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        if (this.at(x, y) === kind) found.push({ x, y });
      }
    }
    return found;
  }
}

export const MAZES = HALVES.map((half) => new Maze(half));

/** The side tunnel joins the left and right edges. */
export function wrapColumn(x: number): number {
  return ((x % WIDTH) + WIDTH) % WIDTH;
}

export const tileKey = (x: number, y: number): number => y * WIDTH + x;
