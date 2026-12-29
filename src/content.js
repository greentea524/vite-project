import big2 from "./assets/games/big2.webp";
import boxing from "./assets/games/boxing.webp";
import boxingLarge from "./assets/games/boxing-large.webp";
import deckRunner from "./assets/games/deck-runner.webp";
import dice21 from "./assets/games/dice21.webp";
import ding from "./assets/games/ding.webp";
import invasion from "./assets/games/invasion.webp";
import lanternKeeper from "./assets/games/lantern-keeper.webp";
import lumibug from "./assets/games/lumibug.webp";
import minesweeper from "./assets/games/minesweeper.webp";
import platformer from "./assets/games/platformer.webp";
import potionSort from "./assets/games/potion-sort.webp";
import sudoku from "./assets/games/sudoku.webp";
import tictactoe from "./assets/games/tictactoe.webp";
import treasure from "./assets/games/treasure.webp";
import twenty48 from "./assets/games/2048.webp";
import wordle from "./assets/games/wordle.webp";

const BASE = import.meta.env.BASE_URL;

// A game with a `key` opens inside this page (see routes.js); one with an
// `href` is a page of its own and opens in a new tab.
export const GAMES = [
  {
    title: "Boxing RPG",
    href: `${BASE}boxing/`,
    image: boxing,
    tags: ["3D"],
    description: "Train up and knock out four opponents.",
  },
  {
    title: "Lumibug",
    href: `${BASE}lumibug/`,
    image: lumibug,
    tags: ["3D"],
    description: "Guide a firefly through glowing mazes.",
  },
  {
    title: "Treasure Hunt",
    href: `${BASE}treasure/`,
    image: treasure,
    tags: ["3D"],
    description: "Collect rings in space, dodge the bombs.",
  },
  {
    title: "Platformer",
    href: `${BASE}platformer/`,
    image: platformer,
    tags: ["Multiplayer", "Adventure"],
    description: "Run, jump, or race a friend.",
  },
  {
    title: "Invasion",
    href: `${BASE}space/`,
    image: invasion,
    tags: ["Multiplayer"],
    description: "Hold off the aliens, alone or together.",
  },
  {
    title: "Big 2",
    href: `${BASE}big2/`,
    image: big2,
    tags: ["Multiplayer"],
    description: "Be first to shed all 13 cards.",
  },
  {
    title: "Lantern Keeper",
    href: "https://greentea524.github.io/games/lantern-keeper/",
    image: lanternKeeper,
    tags: ["Adventure"],
    description: "Light the way through dark forests.",
  },
  {
    title: "Sudoku",
    key: "sudoku",
    image: sudoku,
    tags: ["Puzzle"],
    description: "Every row, column and box has 1 to 9.",
  },
  {
    title: "Minesweeper",
    key: "minesweeper",
    image: minesweeper,
    tags: ["Puzzle"],
    description: "Clear the board, miss the mines.",
  },
  {
    title: "2048",
    href: "https://greentea524.github.io/game/js-2048-main/",
    image: twenty48,
    tags: ["Puzzle"],
    description: "Slide tiles together to reach 2048.",
  },
  {
    title: "Wordle",
    href: "https://greentea524.github.io/game/wordle-clone-main/",
    image: wordle,
    tags: ["Puzzle"],
    description: "Guess the word in six tries.",
  },
  {
    title: "Dice 21",
    key: "dice21",
    image: dice21,
    tags: ["Quick"],
    description: "Roll towards 21 without going bust.",
  },
  {
    title: "TicTacToe",
    key: "tictactoe",
    image: tictactoe,
    tags: ["Quick"],
    description: "Three in a row wins.",
  },
];

export const GAME_FILTERS = [
  "All",
  "3D",
  "Multiplayer",
  "Puzzle",
  "Adventure",
  "Quick",
];

export const ITCH_URL = "https://greentea524.itch.io/";

export const ITCH_GAMES = [
  {
    title: "Deck Runner",
    href: `${ITCH_URL}deck-runner`,
    image: deckRunner,
    description: "Sprint, jump and slide through a 3D tunnel.",
  },
  {
    title: "Potion Sort",
    href: `${ITCH_URL}potion-sort`,
    image: potionSort,
    description: "Pour until every flask is one color.",
  },
  {
    title: "Ding!",
    href: `${ITCH_URL}ding`,
    image: ding,
    description: "Fight a hotel's furniture on the beat.",
  },
];

export const FEATURED = {
  title: "Boxing RPG",
  href: `${BASE}boxing/`,
  image: boxingLarge,
  alt: "Two boxers trading punches in the ring in Boxing RPG",
  note: "has a new full-screen ring",
};

const HOME_PICKS = ["Lumibug", "Treasure Hunt", "Platformer", "Lantern Keeper"];
export const HOME_GAMES = GAMES.filter((game) => HOME_PICKS.includes(game.title));

export const PROJECTS = [
  {
    title: "React Kanban Board",
    href: "https://greentea524.github.io/react-kanban-board/",
    source: "https://github.com/greentea524/react-kanban-board",
    tech: "React, Tailwind CSS",
    description:
      "Drag-and-drop board with keyboard support. It remembers your cards.",
  },
  {
    title: "Svelte Markdown Editor",
    href: "https://greentea524.github.io/svelte-markdown-editor/",
    source: "https://github.com/greentea524/svelte-markdown-editor",
    tech: "Svelte 5",
    description:
      "Write on the left, see it on the right, and export to Markdown or HTML.",
  },
  {
    title: "Vue Recipe Finder",
    href: "https://greentea524.github.io/vue-recipe-finder/",
    source: "https://github.com/greentea524/vue-recipe-finder",
    tech: "Vue 3",
    description:
      "Search recipes, tick off ingredients and watch the video guide.",
  },
  {
    title: "Expense Tracker API",
    href: "https://expense-tracker-api-e7lw.onrender.com/docs",
    source: "https://github.com/greentea524/expense-tracker-api",
    tech: "Node, PostgreSQL",
    // The free tier sleeps when idle. Unwarned, a ~60s cold start reads as a
    // broken link.
    description:
      "A REST API with sign-in and live docs. The first request can take a minute.",
  },
];

export const TOOLS = [
  {
    key: "fuelcalculator",
    title: "Fuel Calculator",
    description: "Work out what a trip costs, in miles or kilometres.",
  },
  {
    key: "rubikscube",
    title: "Rubik's Cube solver",
    description: "Enter your cube and follow the solution move by move.",
  },
];

export const DEMOS = [
  {
    title: "Hacker Terminal",
    href: `${BASE}hacker-terminal.html`,
    description: "Green-on-black logs that scroll by themselves",
  },
  {
    title: "Fake IDE",
    href: `${BASE}fake-ide.html`,
    description: "An editor that types its own code",
  },
  {
    title: "Fake File Transfer",
    href: `${BASE}fake-file-transfer.html`,
    description: "Uploads and downloads with progress bars",
  },
  {
    title: "Fake Deploy",
    href: `${BASE}fake-deploy.html`,
    description: "A build and release pipeline",
  },
  {
    title: "Fake DB Console",
    href: `${BASE}fake-db-console.html`,
    description: "SQL queries that type themselves",
  },
  {
    title: "Fake System Monitor",
    href: `${BASE}fake-sysmon.html`,
    description: "Live processor and memory bars",
  },
  {
    title: "Fake Git History",
    href: `${BASE}fake-git-history.html`,
    description: "A busy stream of commits",
  },
  {
    title: "Fake Network Scanner",
    href: `${BASE}fake-netscan.html`,
    description: "Finds devices that aren't there",
  },
];
