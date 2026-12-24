import React, { useEffect } from "react";
import "./minesweeper/styles.css";
import { newMineGame } from "./minesweeper/initGame.js";

function Minesweeper() {
  useEffect(() => newMineGame(), []);

  return (
    <div className="minesweeper-container">
      <h3>Minesweeper</h3>
      <div className="title">
        Level: <span className="level odometer"></span> · Points:{" "}
        <span className="scoreboard odometer"></span>
      </div>
      <div className="subtext" role="status"></div>
      <div className="minesweeper-actions">
        <button type="button" className="newgame">
          New Game
        </button>
        <button type="button" className="flagmode" aria-pressed="false">
          🚩 Flag mode
        </button>
      </div>
      <p className="minesweeper-help">
        Click to reveal a tile. Right-click, or turn on flag mode, to mark a
        mine.
      </p>

      <div className="board-wrapper">
        <div className="board"></div>
      </div>
      <div id="footertext">
        <p>
          Made by
          <a
            href="https://github.com/WebDevSimplified"
            target="_blank"
            rel="noreferrer"
          >
            {" "}
            WebDevSimplified{" "}
          </a>
        </p>
        {/* <p>
          Using{" "}
          <a
            href="https://github.hubspot.com/odometer/docs/welcome/"
            target="_blank"
          >
            {" "}
            Odometer{" "}
          </a>
        </p> */}
        <p>
          <a href="https://greentea524.github.io/">
            https://greentea524.github.io/
          </a>
        </p>
      </div>
    </div>
  );
}

export default Minesweeper;
