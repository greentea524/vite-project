// Standalone entry for Lumibug, served at /lumibug/ as a Vite page (see
// rollupOptions.input in vite.config.js). Joins the rules, the 3D view, the
// sound and the controls, and runs the menus around them.

import { LumibugAudio } from "./audio";
import { DIRECTIONS, FRUIT_TILE, OPPOSITE, STEP, type Direction } from "./maze";
import { LumibugGame, position, type GameEvent } from "./rules";
import { LumibugView } from "./view";

const byId = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el as T;
};

// --- Remembered between visits ----------------------------------------------

const BEST_KEY = "lumibugBestScore";
const MUTE_KEY = "lumibugMuted";

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage is blocked; play on without it
  }
}

function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // As above
  }
}

let best = Math.max(0, Number(load(BEST_KEY)) || 0);
let muted = load(MUTE_KEY) === "true";

// --- State --------------------------------------------------------------------

type Mode = "menu" | "playing" | "paused" | "over";

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const stage = byId("stage");
const view = new LumibugView(stage, calm);
const audio = new LumibugAudio(muted);
view.canvas.setAttribute("role", "img");
view.canvas.setAttribute("aria-label", "Garden maze");

let mode: Mode = "menu";
// Behind the menu the game plays itself
let game = new LumibugGame();

const screens: Record<Exclude<Mode, "playing">, HTMLElement> = {
  menu: byId("menu"),
  paused: byId("paused"),
  over: byId("over"),
};
const mainButton: Record<Exclude<Mode, "playing">, HTMLElement> = {
  menu: byId("play"),
  paused: byId("resume"),
  over: byId("again"),
};

function setMode(next: Mode): void {
  mode = next;
  for (const [name, screen] of Object.entries(screens)) screen.hidden = name !== next;
  for (const id of ["bar", "stage", "pad"]) byId(id).inert = next !== "playing";
  if (next === "playing") {
    // Off the button that was pressed, so that Space or Enter can't repeat it
    (document.activeElement as HTMLElement | null)?.blur();
  } else {
    mainButton[next].focus();
  }
}

function newGame(): void {
  audio.unlock();
  game = new LumibugGame();
  shownLives = -1;
  beatBest = false;
  setMode("playing");
  audio.start();
  announce("Level 1. Get ready!");
}

function pause(): void {
  if (mode !== "playing") return;
  saveBest();
  setMode("paused");
}

function resume(): void {
  audio.unlock();
  setMode("playing");
}

function toMenu(): void {
  saveBest();
  game = new LumibugGame();
  shownLives = -1;
  setMode("menu");
}

let beatBest = false;

function saveBest(): void {
  if (game.score <= best || mode === "menu") return;
  beatBest = true;
  best = game.score;
  save(BEST_KEY, String(best));
}

// --- Score bar ------------------------------------------------------------------

const scoreText = byId("score");
const bestText = byId("best");
const levelText = byId("level");
const lives = byId("lives");
const readyText = byId("ready");
let shownLives = -1;

const setText = (el: HTMLElement, text: string): void => {
  if (el.textContent !== text) el.textContent = text;
};

function drawBar(): void {
  const demo = mode === "menu";
  const score = demo ? 0 : game.score;
  setText(scoreText, score.toLocaleString("en"));
  setText(bestText, Math.max(best, score).toLocaleString("en"));
  setText(levelText, String(demo ? 1 : game.level));
  // One is in the maze; the bar shows those still waiting
  const spare = Math.max(0, game.lives - (game.phase === "dying" ? 0 : 1));
  if (spare !== shownLives) {
    shownLives = spare;
    lives.replaceChildren(
      ...Array.from({ length: spare }, () => document.createElement("i")),
    );
    lives.setAttribute("aria-label", `Spare lives: ${spare}`);
  }

  const ready = mode !== "menu" && game.phase === "ready";
  readyText.hidden = !ready;
  if (ready) {
    const { left, top } = view.project(FRUIT_TILE.x, FRUIT_TILE.y);
    readyText.style.left = `${left}px`;
    readyText.style.top = `${top}px`;
  }
}

function popup(text: string, x: number, y: number, color: string): void {
  const { left, top } = view.project(x, y);
  const label = document.createElement("b");
  label.textContent = text;
  label.style.cssText = `left:${left}px;top:${top}px;color:${color}`;
  label.addEventListener("animationend", () => label.remove());
  byId("popups").append(label);
}

const announce = (message: string): void => {
  byId("announcer").textContent = message;
};

// --- What happens in the game -----------------------------------------------------

function react(event: GameEvent): void {
  switch (event.type) {
    case "spark":
      audio.spark();
      break;
    case "flower":
      audio.flower();
      view.burst(event.tile.x, event.tile.y, 0xff8fd2, 24);
      announce("Flower! The bats are dazed; catch them.");
      break;
    case "bat":
      audio.catchBat();
      view.burst(event.x, event.y, 0xb9cdf5, 36);
      popup(String(event.score), event.x, event.y, "#d9e6ff");
      break;
    case "fruit":
      audio.eatFruit();
      view.burst(event.x, event.y, 0xff5566, 28);
      popup(String(event.score), event.x, event.y, "#ffb3c1");
      break;
    case "fruitAppeared":
      announce("Fruit below the bat cave.");
      break;
    case "extraLife":
      audio.extraLife();
      popup("Extra life!", position(game.player).x, position(game.player).y, "#ffe663");
      announce("Extra life!");
      break;
    case "died": {
      const at = position(game.player);
      audio.died();
      view.burst(at.x, at.y, 0xe4ff57, 40);
      view.jolt();
      saveBest();
      announce(`Caught! Lives left: ${game.lives}. Score: ${game.score}.`);
      break;
    }
    case "cleared":
      audio.cleared();
      saveBest();
      announce(`Level ${game.level} cleared! Score: ${game.score}.`);
      break;
    case "ready":
      break;
    case "over": {
      saveBest();
      const score = game.score.toLocaleString("en");
      byId("result").textContent = beatBest
        ? `${score} points — a new best!`
        : `${score} points. Your best is ${best.toLocaleString("en")}.`;
      setMode("over");
      announce(`Game over. ${byId("result").textContent}`);
      break;
    }
  }
}

/** Wanders about behind the menu. */
function playDemo(): void {
  if (game.phase === "over") game = new LumibugGame();
  const { tile, dir, progress, moving } = game.player;
  if (progress > 0.5 || !moving) {
    const at = moving ? { x: tile.x + STEP[dir].x, y: tile.y + STEP[dir].y } : tile;
    const ways = DIRECTIONS.filter(
      (way) =>
        way !== OPPOSITE[dir] && game.maze.isPath(at.x + STEP[way].x, at.y + STEP[way].y),
    );
    if (demoTile !== `${at.x},${at.y}` && ways.length > 0) {
      demoTile = `${at.x},${at.y}`;
      game.steer(ways[Math.floor(Math.random() * ways.length)]);
    }
  }
}
let demoTile = "";

// --- Frame loop -------------------------------------------------------------------

let last = performance.now();
let clock = 0;

function frame(now: number): void {
  requestAnimationFrame(frame);
  // After a stall, slow down rather than jump
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const demo = mode === "menu" && !calm;
  if (mode === "playing") {
    for (const event of game.step(dt)) react(event);
  } else if (demo) {
    playDemo();
    game.step(dt);
  }
  if (mode === "playing" && game.phase === "playing") audio.playTune(game.daze > 0);
  const running = mode === "playing" || demo;
  if (running) clock += dt;
  view.render(game, running ? dt : 0, clock);
  drawBar();
}

// --- Controls ---------------------------------------------------------------------

const KEYS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowLeft: "left",
  ArrowDown: "down",
  ArrowRight: "right",
  KeyW: "up",
  KeyA: "left",
  KeyS: "down",
  KeyD: "right",
};

function toggleMute(): void {
  muted = !muted;
  audio.setMuted(muted);
  save(MUTE_KEY, String(muted));
  byId("mute").setAttribute("aria-pressed", String(muted));
}

window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "KeyM" && !e.repeat) toggleMute();
  if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
    if (mode === "playing") pause();
    else if (mode === "paused") resume();
  }
  const direction = KEYS[e.code];
  if (direction && mode === "playing") {
    e.preventDefault();
    game.steer(direction);
  }
});

const towards = (dx: number, dy: number): Direction =>
  Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";

// Swiping: every short stretch of a drag can steer, without lifting the finger
const SWIPE = 18;
let swipe: { id: number; x: number; y: number } | null = null;
stage.addEventListener("pointerdown", (e) => {
  swipe ??= { id: e.pointerId, x: e.clientX, y: e.clientY };
});
window.addEventListener("pointermove", (e) => {
  if (e.pointerId !== swipe?.id) return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  if (Math.hypot(dx, dy) < SWIPE) return;
  game.steer(towards(dx, dy));
  swipe.x = e.clientX;
  swipe.y = e.clientY;
});
for (const type of ["pointerup", "pointercancel"] as const) {
  window.addEventListener(type, (e) => {
    if (e.pointerId === swipe?.id) swipe = null;
    if (e.pointerId === stickPointer) releaseStick();
  });
}

// The stick answers anywhere in its area, so a thumb needn't aim
const pad = byId("pad");
const stick = byId("stick");
const knob = byId("knob");
let stickPointer: number | null = null;

function moveStick(e: PointerEvent): void {
  const rect = stick.getBoundingClientRect();
  const dx = e.clientX - (rect.left + rect.width / 2);
  const dy = e.clientY - (rect.top + rect.height / 2);
  const distance = Math.hypot(dx, dy);
  const reach = Math.min(1, (rect.width * 0.32) / (distance || 1));
  knob.style.transform = `translate(${dx * reach}px, ${dy * reach}px)`;
  if (distance > rect.width * 0.12) game.steer(towards(dx, dy));
}
function releaseStick(): void {
  stickPointer = null;
  knob.style.transform = "";
}
pad.addEventListener("pointerdown", (e) => {
  if (stickPointer !== null) return;
  stickPointer = e.pointerId;
  moveStick(e);
});
window.addEventListener("pointermove", (e) => {
  if (e.pointerId === stickPointer) moveStick(e);
});
for (const el of [stage, pad]) {
  el.addEventListener("contextmenu", (e) => e.preventDefault());
}

// Starts from the main pointer, then follows whatever is really used, for
// laptops that have both a touchscreen and a mouse
const root = document.documentElement;
root.classList.toggle("touch", matchMedia("(pointer: coarse)").matches);
document.addEventListener(
  "pointerdown",
  (e) => root.classList.toggle("touch", e.pointerType !== "mouse"),
  { capture: true },
);

byId("play").addEventListener("click", newGame);
byId("again").addEventListener("click", newGame);
byId("resume").addEventListener("click", resume);
byId("quit").addEventListener("click", toMenu);
byId("to-menu").addEventListener("click", toMenu);
byId("pause").addEventListener("click", pause);
byId("mute").addEventListener("click", toggleMute);
byId("mute").setAttribute("aria-pressed", String(muted));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
window.addEventListener("pagehide", saveBest);

if (import.meta.env.DEV) {
  // Debug handle for poking at the game from the console
  Object.assign(window, {
    __lumibug: { game: () => game, mode: () => mode, view, react, setMode },
  });
}

const play = byId<HTMLButtonElement>("play");
play.disabled = false;
play.textContent = "Play";
setMode("menu");
requestAnimationFrame(frame);
