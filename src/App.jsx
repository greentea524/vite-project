import "./App.css";
import ReactTabHeader from "./component/ReactTabHeader.jsx";
import React, { useReducer, useEffect, useRef } from "react";

const ACTIONS = {
  CHANGE_THEME: "CHANGE_THEME",
};

// Self-hosted theme stylesheets (see public/themes/README.md); the keys are
// the radio-button values, kept as the historical package names
const THEME_FILES = {
  "98.css": "themes/98/98.css",
  "xp.css": "themes/xp/XP.css",
  "7.css": "themes/7/7.css",
};

function reducer(state, action) {
  switch (action.type) {
    case ACTIONS.CHANGE_THEME:
      return { ...state, theme: action.payload.theme };
    default:
      return state;
  }
}

const DEFAULT_THEME = "xp.css";

// Storage can throw (blocked cookies, some private modes); a theme choice is
// not worth failing to render over. index.html reads the same key before first
// paint, so a remembered theme does not flash XP on load.
function readSavedTheme() {
  try {
    const saved = localStorage.getItem("theme");
    return Object.hasOwn(THEME_FILES, saved) ? saved : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function skipToContent(event) {
  event.preventDefault();
  const panel = document.querySelector("#main-content .tab-pane.active");
  panel.tabIndex = -1;
  panel.focus();
}

function App() {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    theme: readSavedTheme(),
  }));
  const creditsRef = useRef(null);

  useEffect(() => {
    // The default theme is a static <link id="theme-css"> in index.html so
    // the first paint is already styled; switching just retargets its href
    const link = document.getElementById("theme-css");
    link.href = `${import.meta.env.BASE_URL}${THEME_FILES[state.theme]}`;
    try {
      localStorage.setItem("theme", state.theme);
    } catch {
      // Not remembered this time; the switch itself still worked
    }
  }, [state.theme]);

  const handleThemeChange = (event) => {
    dispatch({
      type: ACTIONS.CHANGE_THEME,
      payload: { theme: event.target.value },
    });
  };

  return (
    <>
      <div className="App" data-theme={state.theme}>
        {/* Moves focus itself: following a real #fragment would be read as a
            route by ReactTabHeader and land on Home. */}
        <a className="skip-link" href="#main-content" onClick={skipToContent}>
          Skip to content
        </a>
        <div className="theme-switcher">
          <section className="field-row" style={{ gap: '12px' }}>
            <div className="field-row" style={{ gap: '4px', margin: 0 }}>
              <input 
                type="radio" 
                id="theme-98" 
                name="theme" 
                value="98.css" 
                checked={state.theme === "98.css"} 
                onChange={handleThemeChange} 
              />
              <label htmlFor="theme-98">Windows 98</label>
            </div>
            <div className="field-row" style={{ gap: '4px', margin: 0 }}>
              <input 
                type="radio" 
                id="theme-xp" 
                name="theme" 
                value="xp.css" 
                checked={state.theme === "xp.css"} 
                onChange={handleThemeChange} 
              />
              <label htmlFor="theme-xp">Windows XP</label>
            </div>
            <div className="field-row" style={{ gap: '4px', margin: 0 }}>
              <input 
                type="radio" 
                id="theme-7" 
                name="theme" 
                value="7.css" 
                checked={state.theme === "7.css"} 
                onChange={handleThemeChange} 
              />
              <label htmlFor="theme-7">Windows 7</label>
            </div>
            {/* Kept as a span rather than promoted to a <button>: the
                retro themes style every <button> with their own beveled
                box-shadow and colour, which drew this as a black square in
                98.css. What the ticket actually asked for is the hit area
                (it was 22x26), and Space now activates it as well as Enter —
                a real button responds to both, and this only handled Enter
                (#148). */}
            <span
              className="theme-credits-btn"
              onClick={() => creditsRef.current.showModal()}
              aria-label="Theme Credits"
              title="Theme Credits"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  creditsRef.current.showModal();
                }
              }}
            >
              ℹ️
            </span>
          </section>
        </div>

        {/* showModal() supplies what the hand-built overlay lacked: Escape to
            close, focus kept inside, and focus returned to the button. A click
            whose target is the dialog itself landed on the backdrop. */}
        <dialog
          ref={creditsRef}
          className="credits-dialog"
          aria-labelledby="credits-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
        >
          <div className="window">
            <div className="title-bar">
              <div className="title-bar-text" id="credits-title">
                Theme Credits
              </div>
              <div className="title-bar-controls">
                <button aria-label="Close" onClick={() => creditsRef.current.close()}></button>
              </div>
            </div>
            <div className="window-body" style={{ padding: '16px' }}>
              <p>These awesome CSS themes are open-source projects created by the community:</p>
              <ul style={{ margin: '16px 0', paddingLeft: '24px' }}>
                <li style={{ marginBottom: '8px' }}>
                  <strong>Windows 98</strong> (<code>98.css</code>) by Jordan Scales (<a href="https://github.com/jdan" target="_blank" rel="noreferrer">@jdan</a>)
                </li>
                <li style={{ marginBottom: '8px' }}>
                  <strong>Windows XP</strong> (<code>xp.css</code>) by <a href="https://github.com/botoxparty" target="_blank" rel="noreferrer">@botoxparty</a>
                </li>
                <li>
                  <strong>Windows 7</strong> (<code>7.css</code>) by Khang Nguyen (<a href="https://github.com/khang-nd" target="_blank" rel="noreferrer">@khang-nd</a>)
                </li>
              </ul>
              <div style={{ textAlign: 'center', marginTop: '24px' }}>
                <button onClick={() => creditsRef.current.close()}>Awesome!</button>
              </div>
            </div>
          </div>
        </dialog>

        <div className="window">
          <div className="title-bar">
            <div className="title-bar-text">
              {"C:\\Windows\\User\\¯|_(ツ)_/¯.exe"}
            </div>
            <div className="title-bar-controls">
              {/* Decoration, not controls (#148). None of these has ever
                  had an onClick, but as <button>s with accessible names they
                  took keyboard focus and announced as "Minimize, button" —
                  three tab stops before the real navigation that promised an
                  action and delivered nothing. aria-hidden takes them out of
                  the accessibility tree; the aria-label has to stay because
                  the XP theme draws each glyph with
                  button[aria-label=Minimize] and friends. The Close button
                  inside the Theme Credits dialog below is a real control and
                  is untouched. */}
              <button type="button" aria-label="Minimize" aria-hidden="true" tabIndex={-1}></button>
              <button type="button" aria-label="Maximize" aria-hidden="true" tabIndex={-1}></button>
              <button type="button" aria-label="Close" aria-hidden="true" tabIndex={-1}></button>
            </div>
          </div>
          <main className="window-body" id="main-content">
            <ReactTabHeader theme={state.theme} />
          </main>
        </div>
      </div>
    </>
  );
}

export default App;
