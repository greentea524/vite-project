/**
 * Placeholder shown while the contribution history is in flight: shaped like
 * the dashboard rather than a bare line of text, so the wait shows what is
 * coming.
 */
function LoadingState() {
  return (
    <div className="viz-dashboard">
      <h1>GitHub activity</h1>
      {/* One live region for the whole placeholder: a screen reader should
          hear "loading" once, not once per skeleton block. */}
      <p className="viz-loading" role="status">
        <span className="viz-spinner" aria-hidden="true" />
        Loading a year of contributions…
      </p>
      <div className="viz-panel" aria-hidden="true">
        <span className="viz-skeleton viz-skeleton-label" />
        <span className="viz-skeleton viz-skeleton-timeline" />
      </div>
      <div className="viz-panel" aria-hidden="true">
        <span className="viz-skeleton viz-skeleton-label" />
        <span className="viz-skeleton viz-skeleton-calendar" />
      </div>
    </div>
  );
}

export default LoadingState;
