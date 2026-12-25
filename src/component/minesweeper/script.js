import {
  TILE_STATUSES,
  createBoard,
  markTile,
  revealTile,
  checkWin,
  checkLose,
  positionMatch,
  markedTilesCount,
  moveCursor,
  tileLabel,
} from "./minesweeper.js";

const BOARD_SIZE = 10;
const NUMBER_OF_MINES = 3;

let board = [];
let difficulty = 0;
let score = 0;
let scoreAdded = false;
let flagMode = false;
let nextRound = null;
// The one tile Tab stops at; arrow keys move it
let cursor = { x: 0, y: 0 };

export function newGame() {
  clearTimeout(nextRound);
  nextRound = null;
  scoreAdded = false;

  var boardSizeChoice = BOARD_SIZE;
  var numberOfMines = NUMBER_OF_MINES + difficulty;

  displayMinesLeft();
  refreshScore();
  refreshLevel();

  board = createBoard(
    boardSizeChoice,
    getMinePositions(boardSizeChoice, numberOfMines),
  );
  renderBoard();
}

function renderBoard() {
  const boardElement = document.querySelector(".board");
  // Every tile is rebuilt, so keyboard focus has to be put back
  const hadFocus = boardElement.contains(document.activeElement);
  boardElement.innerHTML = "";

  if (board) {
    checkGameEnd();

    board.forEach((row) => {
      const rowElement = document.createElement("div");
      rowElement.className = "board-row";
      rowElement.setAttribute("role", "row");
      rowElement.append(...row.map(tileToElement));
      boardElement.append(rowElement);
    });
    if (hadFocus) focusCursor({ preventScroll: true });

    listMinesLeft();
  }
}

function tileAt({ x, y }) {
  return document.querySelector(`.board [data-x="${x}"][data-y="${y}"]`);
}

function focusCursor(options) {
  tileAt(cursor).focus(options);
}

export function setListeners() {
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const boardElement = document.querySelector(".board");
  boardElement.style.setProperty("--size", BOARD_SIZE);

  // Touch has no right-click, so flag mode makes a tap place the flag instead
  const flagButton = document.querySelector(".flagmode");
  const setFlagMode = (on) => {
    flagMode = on;
    flagButton.setAttribute("aria-pressed", String(on));
  };
  setFlagMode(false);
  flagButton.addEventListener("click", () => setFlagMode(!flagMode), options);

  const play = (e, action) => {
    // nextRound is pending once a round is decided: ignore input until then
    if (nextRound || !e.target.matches("[data-status]")) return;

    cursor = {
      x: parseInt(e.target.dataset.x),
      y: parseInt(e.target.dataset.y),
    };
    board = action(board, cursor);
    renderBoard();
  };

  boardElement.addEventListener(
    "click",
    (e) => play(e, flagMode ? markTile : revealTile),
    options,
  );

  boardElement.addEventListener(
    "contextmenu",
    (e) => {
      e.preventDefault();
      play(e, markTile);
    },
    options,
  );

  boardElement.addEventListener(
    "keydown",
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const next = moveCursor(cursor, e.key, BOARD_SIZE);
      if (next) {
        tileAt(cursor).tabIndex = -1;
        cursor = next;
        tileAt(cursor).tabIndex = 0;
        focusCursor();
      } else if (e.key === "Enter" || e.key === " ") {
        play(e, flagMode ? markTile : revealTile);
      } else if (e.key.toLowerCase() === "f") {
        play(e, markTile);
      } else {
        return;
      }
      e.preventDefault();
    },
    options,
  );

  document.querySelector(".newgame").addEventListener("click", newGame, options);

  return () => {
    listeners.abort();
    // The next round draws into elements that are about to be gone
    clearTimeout(nextRound);
    nextRound = null;
  };
}

function refreshScore() {
  document.querySelector(".scoreboard").innerHTML = score;
}

function refreshLevel() {
  document.querySelector(".level").innerHTML = difficulty;
}

function displayMinesLeft() {
  document.querySelector(".subtext").innerHTML =
    "Mines Left: <span data-mine-count></span>";
}

function tileToElement(tile) {
  const element = document.createElement("div");
  element.dataset.status = tile.status;
  element.dataset.x = tile.x;
  element.dataset.y = tile.y;
  element.setAttribute("role", "gridcell");
  element.setAttribute("aria-label", tileLabel(tile));
  element.tabIndex = positionMatch(tile, cursor) ? 0 : -1;
  element.textContent =
    tile.status === TILE_STATUSES.MARKED
      ? "🚩"
      : tile.status === TILE_STATUSES.MINE
        ? "💣"
        : tile.adjacentMinesCount || "";
  return element;
}

function listMinesLeft() {
  let minesLeftText = document.querySelector("[data-mine-count]");
  const minesLeft = String(
    NUMBER_OF_MINES + difficulty - markedTilesCount(board),
  );
  // It sits in a live region: rewriting the same number would announce it again
  if (minesLeftText !== null && minesLeftText.textContent !== minesLeft) {
    minesLeftText.textContent = minesLeft;
  }
}

function checkGameEnd() {
  const win = checkWin(board);
  const lose = checkLose(board);
  var messageText = document.querySelector(".subtext");

  if (win) {
    if (!scoreAdded) {
      difficulty++;
      let thisRoundScore = difficulty * 1.5 * 1000;
      score = score + Math.round(thisRoundScore);
      scoreAdded = true;
      refreshScore();
      refreshLevel();
      messageText.textContent = "You Win" + " +" + thisRoundScore;
      nextRound = setTimeout(newGame, 2000);
    }
  }
  if (lose) {
    messageText.textContent = "You Lose";
    if (difficulty > 0) difficulty--;
    board.forEach((row) => {
      row.forEach((tile) => {
        if (tile.status === TILE_STATUSES.MARKED) board = markTile(board, tile);
        if (tile.mine) board = revealTile(board, tile);
      });
    });
    nextRound = setTimeout(newGame, 2000);
  }
}

function getMinePositions(boardSize, numberOfMines) {
  const positions = [];

  while (positions.length < numberOfMines) {
    const position = {
      x: randomNumber(boardSize),
      y: randomNumber(boardSize),
    };

    if (!positions.some(positionMatch.bind(null, position))) {
      positions.push(position);
    }
  }

  return positions;
}

function randomNumber(size) {
  return Math.floor(Math.random() * size);
}
