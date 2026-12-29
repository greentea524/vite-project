import { useEffect, useRef, useState } from "react";
import "./App.css";
import { setMode, useColorMode } from "./colorMode.js";
import { NAV, parseRoute, routeName } from "./routes.js";
import ActivityDashboard from "./component/analytics/ActivityDashboard.jsx";
import DiceBlackjack from "./component/DiceBlackjack.jsx";
import FuelCalculator from "./component/FuelCalculator.jsx";
import Games from "./component/Games.jsx";
import Home from "./component/Home.jsx";
import Minesweeper from "./component/Minesweeper.jsx";
import NewTabLink from "./component/NewTabLink.jsx";
import Projects from "./component/Projects.jsx";
import RubiksCubeSolver from "./component/rubiks/RubiksCubeSolver.jsx";
import Sudoku from "./component/Sudoku.jsx";
import TicTacToe from "./component/boardgame.jsx";
import Utilities from "./component/Utilities.jsx";

const ITEMS = {
  minesweeper: Minesweeper,
  dice21: DiceBlackjack,
  sudoku: Sudoku,
  tictactoe: TicTacToe,
  fuelcalculator: FuelCalculator,
  rubikscube: RubiksCubeSolver,
};

const NAV_ICONS = {
  home: <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />,
  projects: (
    <path d="M4 7.5A1.5 1.5 0 0 1 5.5 6H10l2 2.5h6.5A1.5 1.5 0 0 1 20 10v7.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
  ),
  utilities: (
    <>
      <path d="M5 8h8M17 8h2M5 16h2M11 16h8" />
      <circle cx="15" cy="8" r="2" />
      <circle cx="9" cy="16" r="2" />
    </>
  ),
  games: (
    <>
      <rect x="3.5" y="8" width="17" height="10" rx="4.5" />
      <path d="M8 11.5v3M6.5 13h3M15 12h.01M17 14h.01" />
    </>
  ),
};

// The title index.html ships with
const HOME_TITLE = document.title;

function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const sync = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return route;
}

function App() {
  const route = useRoute();
  const mode = useColorMode();
  const otherMode = mode === "dark" ? "light" : "dark";
  // Kept here so that Back from a game returns to the same list
  const [gameFilter, setGameFilter] = useState("All");
  const mainRef = useRef(null);
  const backRef = useRef(null);
  const shownRef = useRef(route);

  useEffect(() => {
    const name = routeName(route);
    document.title = name ? `${name} — greentea524` : HOME_TITLE;

    // A page reached by a link starts at the top. One reached with Back or
    // Forward has been marked before, and the browser puts it back where it was.
    const isNew = !window.history.state?.seen;
    if (isNew) window.history.replaceState({ seen: true }, "");
    if (shownRef.current === route) return;
    shownRef.current = route;
    if (isNew) window.scrollTo(0, 0);

    // The link that was followed may be gone now; without this, keyboard and
    // screen-reader users are dropped back at the top of the document.
    if (backRef.current) backRef.current.focus({ preventScroll: true });
    else if (document.activeElement === document.body) {
      mainRef.current.focus({ preventScroll: true });
    }
  }, [route]);

  const Item = ITEMS[route.item];
  let content;
  if (Item) content = <Item />;
  else if (route.page === "projects") content = <Projects />;
  else if (route.page === "utilities") content = <Utilities />;
  else if (route.page === "games") {
    content = <Games filter={gameFilter} onFilter={setGameFilter} />;
  } else if (route.page === "activity") content = <ActivityDashboard />;
  else content = <Home />;

  const parent = Item ? route.page : route.page === "activity" ? "home" : null;

  return (
    <>
      {/* Moves focus itself: following a real #fragment would be read as a
          route and open Home. */}
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current.focus();
        }}
      >
        Skip to content
      </a>

      <header className="site-header">
        <div className="wrap">
          <a className="site-mark" href="https://greentea524.github.io/">
            greentea524
          </a>
          <nav aria-label="Main">
            {NAV.map((page) => {
              const isOpen = page === (parent ?? route.page);
              return (
                <a
                  key={page}
                  href={`#${page}`}
                  aria-current={isOpen ? (parent ? "true" : "page") : undefined}
                  // Already here: no navigation happens, so go up instead
                  onClick={() => isOpen && !parent && window.scrollTo(0, 0)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    {NAV_ICONS[page]}
                  </svg>
                  {routeName({ page, item: null }) ?? "Home"}
                </a>
              );
            })}
          </nav>
          <div className="site-tools">
            <NewTabLink href="https://github.com/greentea524">GitHub</NewTabLink>
            <button
              type="button"
              aria-label={`Switch to ${otherMode} mode`}
              onClick={() => setMode(otherMode)}
            >
              {otherMode === "dark" ? "Dark" : "Light"}
            </button>
          </div>
        </div>
      </header>

      <main
        className={`wrap page-${Item ? "item" : route.page}`}
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
      >
        {parent && (
          <a className="back-link" href={`#${parent}`} ref={backRef}>
            <span aria-hidden="true">←</span> Back to {parent}
          </a>
        )}
        {content}
      </main>
    </>
  );
}

export default App;
