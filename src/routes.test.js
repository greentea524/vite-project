import { describe, expect, it } from "vitest";
import { NAV, parseRoute, routeName } from "./routes.js";

describe("parseRoute", () => {
  it("opens Home when there is no hash, or one it does not know", () => {
    for (const hash of ["", "#", "#nope", "#toString", "#nope/sudoku"]) {
      expect(parseRoute(hash)).toEqual({ page: "home", item: null });
    }
  });

  it("opens pages, and the games and tools inside them", () => {
    expect(parseRoute("#games")).toEqual({ page: "games", item: null });
    expect(parseRoute("#activity")).toEqual({ page: "activity", item: null });
    for (const key of ["minesweeper", "dice21", "sudoku", "tictactoe"]) {
      expect(parseRoute(`#games/${key}`)).toEqual({ page: "games", item: key });
    }
    for (const key of ["fuelcalculator", "rubikscube"]) {
      expect(parseRoute(`#utilities/${key}`)).toEqual({
        page: "utilities",
        item: key,
      });
    }
  });

  it("shows the page itself for an item it does not have", () => {
    expect(parseRoute("#games/rubikscube")).toEqual({ page: "games", item: null });
    expect(parseRoute("#games/toString")).toEqual({ page: "games", item: null });
  });
});

describe("routeName", () => {
  it("names every page except Home", () => {
    expect(NAV.map((page) => routeName({ page, item: null }))).toEqual([
      null,
      "Projects",
      "Utilities",
      "Games",
    ]);
    expect(routeName({ page: "games", item: "sudoku" })).toBe("Sudoku");
  });
});
