import { newGame, setListeners } from "./script.js";

/** Starts a game and returns the cleanup to run when the component unmounts. */
export function newMineGame() {
  newGame();
  return setListeners();
}
