import reactLogo from "../assets/react.svg";
import viteLogo from "../assets/vite.svg";
import ProjectLinks from "./ProjectLinks.jsx";
import ActivityDashboard from "./analytics/ActivityDashboard.jsx";

function Home() {

  return (
    <div className="home-wrapper">
      <div className="home">
        <div
          className="home-logos animate-fade-in-up"
          style={{ animationDelay: "0.1s" }}
        >
          <a href="https://vite.dev" target="_blank" rel="noreferrer">
            <img src={viteLogo} className="logo" alt="Vite logo" />
          </a>
          <a href="https://react.dev" target="_blank" rel="noreferrer">
            <img src={reactLogo} className="logo react" alt="React logo" />
          </a>
        </div>

        <div
          className="home-intro animate-fade-in-up"
          style={{ animationDelay: "0.2s" }}
        >
          {/* The page had no h1 at all, so its outline started at h2 and a
              screen reader navigating by heading found nothing. This is
              already the most prominent text on the page; the styling is
              class-based, so nothing moves. */}
          <h1 className="home-tagline">A test project built with Vite + React.</h1>
          <p className="home-description">
            This is a personal sandbox for experimenting with React — a place to
            try out components, UI ideas, and small browser apps. Browse the tabs
            above: <strong>Projects</strong> for deployed apps and APIs built
            outside this sandbox, <strong>Utilities</strong> for tools like a
            fuel calculator and a Rubik's cube solver, and{" "}
            <strong>Games</strong> for mini-games like TicTacToe, Minesweeper,
            and Dice 21. The dashboard below is my GitHub activity for the last
            year.
          </p>
        </div>

        <div
          className="animate-fade-in-up"
          style={{ animationDelay: "0.3s" }}
        >
          <ProjectLinks />
        </div>

        <aside
          className="home-spotlight animate-fade-in-up"
          style={{ animationDelay: "0.35s" }}
          aria-labelledby="baby-app-spotlight-heading"
        >
          <div className="home-spotlight-body">
            <div className="home-spotlight-eyebrow">
              <span className="project-badge">Public Release</span>
              <span className="home-spotlight-label">
                <i className="fa fa-child" aria-hidden="true"></i> Baby App
              </span>
            </div>
            <h2
              id="baby-app-spotlight-heading"
              className="home-spotlight-title"
            >
              Every feed, nap and diaper. One shared log.
            </h2>
            <p className="home-spotlight-copy">
              Baby App is now open to the public — track feeds, diapers, sleep,
              pumping, WHO growth charts, and medicine across parents and
              caregivers in real time, with CSV/PDF doctor exports and nursery
              mode.
            </p>
            <ul className="project-highlights">
              <li>Free right now</li>
              <li>Works offline</li>
              <li>No ads</li>
              <li>No tracking</li>
            </ul>
          </div>
          <div className="home-spotlight-actions">
            <a
              className="home-spotlight-cta"
              href="https://a-baby-app.web.app/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Visit Baby App (opens in a new tab)"
            >
              <span>Visit Baby App</span>
              <i className="fa fa-external-link" aria-hidden="true"></i>
            </a>
          </div>
        </aside>

        {/* Full-bleed within the centred column: .home centres its children,
            and the dashboard wants the width, not the centring.

            Deliberately not `animate-fade-in-up` like its neighbours: that
            class starts at opacity 0, so a 0.4s delay plus a 0.6s fade left
            the loading placeholder invisible for the first second — exactly
            the moment it exists to cover. The blocks above it are static
            content that can afford to arrive; this one is telling you to
            wait. */}
        <div className="home-dashboard">
          <ActivityDashboard />
        </div>
      </div>
    </div>
  );
}

export default Home;
