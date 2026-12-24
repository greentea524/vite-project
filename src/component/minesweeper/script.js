import {
  TILE_STATUSES,
  createBoard,
  markTile,
  revealTile,
  checkWin,
  checkLose,
  positionMatch,
  markedTilesCount,
} from "./minesweeper.js";

const BOARD_SIZE = 10;
const NUMBER_OF_MINES = 3;

let board = [];
let difficulty = 0;
let score = 0;
let scoreAdded = false;
let flagMode = false;
let nextRound = null;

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
  document.querySelector(".board").innerHTML = "";

  if (board) {
    checkGameEnd();

    getTileElements().forEach((element) => {
      document.querySelector(".board").append(element);
    });

    listMinesLeft();
  }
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
    // nextRound is pending once a round is decided: ignore clicks until then
    if (nextRound || !e.target.matches("[data-status]")) return;

    board = action(board, {
      x: parseInt(e.target.dataset.x),
      y: parseInt(e.target.dataset.y),
    });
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

function getTileElements() {
  return board.flatMap((row) => {
    return row.map(tileToElement);
  });
}

function tileToElement(tile) {
  const element = document.createElement("div");
  element.dataset.status = tile.status;
  element.dataset.x = tile.x;
  element.dataset.y = tile.y;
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
  if (minesLeftText !== null) {
    minesLeftText.innerHTML =
      NUMBER_OF_MINES + difficulty - markedTilesCount(board);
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
