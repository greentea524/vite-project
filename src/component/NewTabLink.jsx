/** A link to another page or site. Says so to everyone: a small arrow to look
    at, words for screen readers. */
function NewTabLink({ children, arrow = true, ...props }) {
  return (
    <a target="_blank" rel="noopener noreferrer" {...props}>
      {children}
      {arrow && <NewTabMark />}
    </a>
  );
}

export function NewTabMark() {
  return (
    <>
      <svg className="new-tab" viewBox="0 0 12 12" aria-hidden="true">
        <path d="M3 9 9 3M4.5 3H9v4.5" />
      </svg>
      <span className="visually-hidden"> (opens in a new tab)</span>
    </>
  );
}

export default NewTabLink;
