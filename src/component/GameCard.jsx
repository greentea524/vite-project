import { NewTabMark } from "./NewTabLink.jsx";

function GameCard({ game }) {
  const link = game.key
    ? { href: `#games/${game.key}` }
    : { href: game.href, target: "_blank", rel: "noopener noreferrer" };

  return (
    <a className="game" {...link}>
      <span className="game-shot">
        <img src={game.image} alt="" width="560" height="420" loading="lazy" />
      </span>
      <span className="game-name">
        {game.title}
        {!game.key && <NewTabMark />}
      </span>
      <span className="game-what">{game.description}</span>
    </a>
  );
}

export default GameCard;
