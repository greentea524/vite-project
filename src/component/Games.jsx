import { GAMES, GAME_FILTERS } from "../content.js";
import GameCard from "./GameCard.jsx";
import NewTabLink from "./NewTabLink.jsx";

function Games({ filter, onFilter }) {
  const shown = GAMES.filter(
    (game) => filter === "All" || game.tags.includes(filter),
  );

  return (
    <>
      <h1>Games</h1>
      <div className="filters" role="group" aria-label="Show games">
        {GAME_FILTERS.map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={filter === name}
            onClick={() => onFilter(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="visually-hidden" role="status">
        {shown.length} games shown
      </p>
      <div className="game-grid">
        {shown.map((game) => (
          <GameCard key={game.title} game={game} />
        ))}
      </div>
      <p className="more-games">
        Want more?{" "}
        <NewTabLink href="https://greentea524.github.io/games/">
          Visit my other games site
        </NewTabLink>
      </p>
    </>
  );
}

export default Games;
