import { DEMOS, TOOLS } from "../content.js";
import { NewTabMark } from "./NewTabLink.jsx";

function Utilities() {
  return (
    <>
      <h1>Utilities</h1>
      <div className="tool-grid">
        {TOOLS.map((tool) => (
          <a className="tool" key={tool.key} href={`#utilities/${tool.key}`}>
            <strong>{tool.title}</strong>
            <span>{tool.description}</span>
          </a>
        ))}
      </div>
      <h2>Screen demos</h2>
      <p className="lede">
        Fake screens that run by themselves, for recordings and jokes.
      </p>
      <ul className="demo-list">
        {DEMOS.map((demo) => (
          <li key={demo.title}>
            <a href={demo.href} target="_blank" rel="noopener noreferrer">
              <strong>
                {demo.title}
                <NewTabMark />
              </strong>
              <span>{demo.description}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

export default Utilities;
