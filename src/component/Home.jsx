import { FEATURED, GAMES, HOME_GAMES } from "../content.js";
import ActivityStrip from "./analytics/ActivityStrip.jsx";
import BabyApp from "./BabyApp.jsx";
import GameCard from "./GameCard.jsx";
import NewTabLink, { NewTabMark } from "./NewTabLink.jsx";

function Home() {
  return (
    <>
      <section className="hero">
        <div>
          <h1>Games, tools and small experiments.</h1>
          <p className="hero-copy">
            A test project built with Vite and React. Everything here runs in
            your browser, so pick something and try it.
          </p>
          <div className="actions">
            <a className="btn btn-primary" href="#games">
              Browse games
            </a>
            <NewTabLink href="https://greentea524.github.io/portfolio/">
              Portfolio
            </NewTabLink>
            <NewTabLink href="https://greentea524.github.io/nextjs-blog/">
              Blog
            </NewTabLink>
          </div>
        </div>
        <a
          className="featured"
          href={FEATURED.href}
          target="_blank"
          rel="noopener noreferrer"
        >
          <img src={FEATURED.image} alt={FEATURED.alt} width="1000" height="750" />
          <span className="featured-note">
            <strong>{FEATURED.title}</strong> {FEATURED.note}
            <NewTabMark />
          </span>
        </a>
      </section>

      <section>
        <div className="section-head">
          <h2>Play something</h2>
          <a href="#games">All {GAMES.length} games</a>
        </div>
        <div className="game-grid">
          {HOME_GAMES.map((game) => (
            <GameCard key={game.title} game={game} />
          ))}
        </div>
      </section>

      <BabyApp />

      <section>
        <div className="section-head">
          <h2>GitHub activity</h2>
          <a href="#activity">See the full dashboard</a>
        </div>
        <ActivityStrip />
      </section>
    </>
  );
}

export default Home;
