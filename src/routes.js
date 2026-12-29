// The open page, and the game or tool open inside it, live in the URL hash
// (#games/sudoku) so that refresh keeps your place, the browser's Back button
// steps out of a game, and any view can be linked to. The hash rather than the
// path because GitHub Pages has no rewrite rule to serve deep paths.
//
// No element may use one of these names as its id, or the browser would scroll
// to it.
const PAGES = {
  home: { title: null, items: {} },
  projects: { title: "Projects", items: {} },
  utilities: {
    title: "Utilities",
    items: {
      fuelcalculator: "Fuel Calculator",
      rubikscube: "Rubik's Cube Solver",
    },
  },
  games: {
    title: "Games",
    items: {
      minesweeper: "Minesweeper",
      dice21: "Dice 21",
      sudoku: "Sudoku",
      tictactoe: "TicTacToe",
    },
  },
  activity: { title: "GitHub activity", items: {} },
};

export const NAV = ["home", "projects", "utilities", "games"];

export function parseRoute(hash) {
  const [page, item] = hash.replace(/^#/, "").split("/");
  if (!Object.hasOwn(PAGES, page)) return { page: "home", item: null };
  return {
    page,
    item: Object.hasOwn(PAGES[page].items, item ?? "") ? item : null,
  };
}

/** Home has no name of its own: it keeps the title index.html ships with. */
export function routeName({ page, item }) {
  return PAGES[page].items[item] ?? PAGES[page].title;
}
