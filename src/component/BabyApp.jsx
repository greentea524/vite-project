import NewTabLink from "./NewTabLink.jsx";

function BabyApp({ source = false }) {
  return (
    <section className="baby">
      <div>
        <h2>Baby App</h2>
        <p>
          Every feed, nap and diaper in one shared log, in sync between parents
          and caregivers. It's free, works offline, and has no ads or tracking.
        </p>
      </div>
      <div className="actions">
        <NewTabLink className="btn" href="https://a-baby-app.web.app/">
          Visit Baby App
        </NewTabLink>
        {source && (
          <NewTabLink href="https://github.com/greentea524/baby-app">
            Source<span className="visually-hidden"> of Baby App</span>
          </NewTabLink>
        )}
      </div>
    </section>
  );
}

export default BabyApp;
