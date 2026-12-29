import React, { useEffect } from "react";
import "./minesweeper/styles.css";
import { newMineGame } from "./minesweeper/initGame.js";
import NewTabLink from "./NewTabLink.jsx";

function Minesweeper() {
  useEffect(() => newMineGame(), []);

  return (
    <div className="play minesweeper">
      <h1>Minesweeper</h1>
      <div className="play-stats">
        <span>
          Level: <strong className="level"></strong>
        </span>
        <span>
          Points: <strong className="scoreboard"></strong>
        </span>
      </div>
      <div className="subtext play-status" role="status"></div>
      <div className="play-actions">
        <button type="button" className="newgame">
          New game
        </button>
        <button type="button" className="flagmode" aria-pressed="false">
          🚩 Flag mode
        </button>
      </div>
      <p className="play-help">
        Click to reveal a tile. Right-click, or turn on flag mode, to mark a
        mine. On a keyboard, move with the arrow keys, press Enter to reveal
        and F to flag.
      </p>

      <div className="board-wrapper">
        <div
          className="board"
          role="grid"
          aria-label="Minesweeper board"
        ></div>
      </div>
      <p className="play-help">
        Made by{" "}
        <NewTabLink href="https://github.com/WebDevSimplified">
          WebDevSimplified
        </NewTabLink>
      </p>
    </div>
  );
}

export default Minesweeper;
