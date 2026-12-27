// Turns a maze's wall tiles into smooth outlines, in world units: x to the
// right and z towards the viewer, with the maze centred on the origin.

import { HEIGHT, WIDTH, type Maze } from "./maze";

export interface Point {
  x: number;
  z: number;
}

// How far walls stand back from the edges of their tiles, to widen the paths
const INSET = 0.24;
const CORNER = 0.24;
const CORNER_STEPS = 5;

export const toWorld = (x: number, y: number): Point => ({
  x: x - (WIDTH - 1) / 2,
  z: y - (HEIGHT - 1) / 2,
});

/** One closed, rounded outline for each separate piece of wall. */
export function wallOutlines(maze: Maze): Point[][] {
  const isWall = (x: number, y: number): boolean =>
    x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT && maze.isWall(x, y);

  // Tile edges that face a path, going round with the wall on the right
  const edges = new Map<string, { x: number; y: number; dx: number; dy: number }>();
  const add = (x: number, y: number, dx: number, dy: number): void => {
    edges.set(`${x},${y},${dx},${dy}`, { x, y, dx, dy });
  };
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (!isWall(x, y)) continue;
      if (!isWall(x, y - 1)) add(x, y, 1, 0);
      if (!isWall(x + 1, y)) add(x + 1, y, 0, 1);
      if (!isWall(x, y + 1)) add(x + 1, y + 1, -1, 0);
      if (!isWall(x - 1, y)) add(x, y + 1, 0, -1);
    }
  }

  const outlines: Point[][] = [];
  while (edges.size > 0) {
    const [first] = edges.values();
    const corners: Point[] = [];
    let edge = first;
    do {
      edges.delete(`${edge.x},${edge.y},${edge.dx},${edge.dy}`);
      const { dx, dy } = edge;
      const x = edge.x + dx;
      const y = edge.y + dy;
      // Right first, so that walls touching only at a corner stay apart
      const next = [
        [-dy, dx],
        [dx, dy],
        [dy, -dx],
      ]
        .map(([nx, ny]) =>
          `${x},${y},${nx},${ny}` === `${first.x},${first.y},${first.dx},${first.dy}`
            ? first
            : edges.get(`${x},${y},${nx},${ny}`),
        )
        .find(Boolean)!;
      if (next.dx !== dx || next.dy !== dy) {
        // Step inwards from both edges that meet here
        const corner = toWorld(x - 0.5, y - 0.5);
        corner.x += INSET * (-dy - next.dy);
        corner.z += INSET * (dx + next.dx);
        corners.push(corner);
      }
      edge = next;
    } while (edge !== first);
    outlines.push(roundCorners(corners));
  }
  return outlines;
}

function roundCorners(corners: Point[]): Point[] {
  return corners.flatMap((corner, i) => {
    const towards = (other: Point): Point => {
      const length = Math.hypot(other.x - corner.x, other.z - corner.z);
      const reach = Math.min(CORNER, length / 2) / length;
      return {
        x: corner.x + (other.x - corner.x) * reach,
        z: corner.z + (other.z - corner.z) * reach,
      };
    };
    const from = towards(corners.at(i - 1)!);
    const to = towards(corners[(i + 1) % corners.length]);
    return Array.from({ length: CORNER_STEPS + 1 }, (_, step) => {
      const t = step / CORNER_STEPS;
      const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];
      return {
        x: a * from.x + b * corner.x + c * to.x,
        z: a * from.z + b * corner.z + c * to.z,
      };
    });
  });
}
