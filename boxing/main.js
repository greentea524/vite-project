import { ACTIONS, Boxer, ENEMY_LOOKS, PLAYER_LOOKS } from "./boxer.js";

const BASE_CPU_HP = 100;
const MIN_DAMAGE = 8;
const MAX_DAMAGE = 20;
const XP_PER_WIN = 40;
const GOLD_PER_WIN = 25;
const POTION_COST = 20;
const GLOVES_COST = 50;
const POTION_HEAL = 30;
const STORAGE_KEY = "js-boxing-save-v1";
const BOSS_FIGHT_INTERVAL = 4;

const CLASSES = {
  brawler: { label: "Brawler", maxHp: 120, attackBonus: 2, blurb: "A bit of everything" },
  speedster: { label: "Speedster", maxHp: 95, attackBonus: 4, blurb: "Hits hardest, falls soonest" },
  tank: { label: "Tank", maxHp: 145, attackBonus: 0, blurb: "Takes the most punches" },
};

const CPU_FIGHTERS = [
  {
    name: "Scrap Bot",
    tag: "BOT",
    hpMultiplier: 1,
    damageBonus: 0,
    color: 0xf85149,
    gloveColor: 0xef4444,
    isBoss: false,
  },
  {
    name: "Street Bruiser",
    tag: "BRU",
    hpMultiplier: 1.1,
    damageBonus: 1,
    color: 0x2b5fd0,
    gloveColor: 0x3f7bf0,
    isBoss: false,
  },
  {
    name: "Ninja Punk",
    tag: "NIN",
    hpMultiplier: 0.95,
    damageBonus: 3,
    color: 0xa371f7,
    gloveColor: 0x7c4dce,
    isBoss: false,
  },
];

const BOSS_FIGHTER = {
  name: "Titan Boss",
  tag: "BOSS",
  hpMultiplier: 1.7,
  damageBonus: 5,
  color: 0xffa657,
  gloveColor: 0xf5a623,
  isBoss: true,
};

// Top of the canvas in the ring
const RING_FLOOR_Y = -0.57;
const CAMERA_DISTANCE = 4.6;
// How much of the ring, side to side, has to fit on the screen
const FIGHT_WIDTH = 3.5;
const KNOCKOUT_WIDTH = 5.1;
const BOSS_KNOCKOUT_WIDTH = 5.6;
// Room for a fighter in guard, with space above the head, and what raised
// gloves add to that
const FIGHTER_HEIGHT = 2.3;
const BOSS_HEIGHT = 2.85;
const RAISED_GLOVES = 0.5;
// How far each fighter stands from the middle
const FIGHTER_X = 0.92;
// How long the CPU waits before hitting back, in seconds
const COUNTER_DELAY = 0.3;

function toHex(color) {
  return `#${color.toString(16).padStart(6, "0")}`;
}

/** How much of the ring the health bars and buttons lie on top of. */
function coveredEdges() {
  const ring = document.getElementById("fight-canvas").getBoundingClientRect();
  const hud = document.querySelector(".hud").getBoundingClientRect();
  const deck = document.querySelector(".deck").getBoundingClientRect();
  return { top: Math.max(0, hud.bottom - ring.top), bottom: Math.max(0, ring.bottom - deck.top) };
}

class FightRenderer {
  constructor(parentId) {
    this.parentId = parentId;
    this.scene = null;
    this.engine = null;
    this.player = null;
    this.cpu = null;
    this.covered = { top: 0, bottom: 0 }; // Pixels hidden by the bars and buttons
    this.enemyTag = null;
    this.playerClass = null;
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (typeof BABYLON === "undefined") {
      return;
    }

    const parentEl = document.getElementById(parentId);
    if (!parentEl) {
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    parentEl.innerHTML = "";
    parentEl.appendChild(canvas);
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Animated boxing ring");
    this.canvas = canvas;

    this.engine = new BABYLON.Engine(canvas, true, { stencil: true });
    this.engine.canvasTabIndex = 0; // Babylon defaults to 1, which breaks tab order
    this.scene = new BABYLON.Scene(this.engine);
    this.scene.clearColor = BABYLON.Color4.FromHexString("#0f141bff");

    const camera = new BABYLON.ArcRotateCamera(
      "camera",
      -Math.PI / 2,
      1.12,
      CAMERA_DISTANCE,
      new BABYLON.Vector3(0, 0.45, 0),
      this.scene
    );
    camera.lowerRadiusLimit = 3.6;
    camera.upperRadiusLimit = 12;
    camera.lowerBetaLimit = 0.9;
    camera.upperBetaLimit = 1.45;
    camera.wheelDeltaPercentage = 0.01;
    camera.attachControl(canvas, true);
    const hemi = new BABYLON.HemisphericLight("light", new BABYLON.Vector3(0, 1, -1), this.scene);
    hemi.intensity = 0.62;
    hemi.groundColor = new BABYLON.Color3(0.2, 0.24, 0.32);
    const key = new BABYLON.DirectionalLight("key", new BABYLON.Vector3(0.35, -1, 0.75), this.scene);
    key.position = new BABYLON.Vector3(-2, 6, -5);
    key.intensity = 0.85;
    key.autoCalcShadowZBounds = true; // Without this the shadows are too faint to see
    this.shadows = new BABYLON.ShadowGenerator(1024, key);
    this.shadows.usePercentageCloserFiltering = true;
    this.shadows.bias = 0.002;

    this.createRingBackground();

    this.camera = camera;
    this.framing = null;
    this.down = null; // Who is on the canvas: "player", "cpu" or nobody
    this.scene.onBeforeRenderObservable.add(() => {
      const seconds = Math.min(this.engine.getDeltaTime() / 1000, 0.05);
      this.moveCamera(seconds);
      [this.player, this.cpu].forEach((boxer) => boxer && boxer.update(seconds));
    });
    this.engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2));
    // The ring starts out hidden behind the menu, so only draw it once it shows
    this.engine.runRenderLoop(() => {
      if (canvas.clientWidth > 0) {
        this.scene.render();
      }
    });
    new ResizeObserver(() => {
      this.engine.resize();
      this.covered = coveredEdges();
      this.frame(true);
    }).observe(parentEl);
  }

  /**
   * Steps back until both fighters fit between the health bars and the
   * buttons. A knockout needs more room, on the side where the loser is lying.
   */
  frame(atOnce) {
    if (!this.scene || !this.canvas.clientWidth) {
      return;
    }
    const { clientWidth, clientHeight } = this.canvas;
    const { top, bottom } = this.covered;
    const shape = Math.max(0.4, clientWidth / clientHeight);
    const boss = this.enemyTag === "BOSS";
    const knockoutWidth = boss ? BOSS_KNOCKOUT_WIDTH : KNOCKOUT_WIDTH;
    const width = this.down ? knockoutWidth : FIGHT_WIDTH;
    const height = (boss ? BOSS_HEIGHT : FIGHTER_HEIGHT) + (this.down ? RAISED_GLOVES : 0);
    const clear = Math.max(0.3, (clientHeight - top - bottom) / clientHeight);
    const perStep = 2 * Math.tan(this.camera.fov / 2); // How much more is seen for each step back
    const radius = Math.max(CAMERA_DISTANCE, width / (shape * perStep), height / (clear * perStep));
    const visible = radius * shape * perStep;
    const lean = Math.max(0, Math.min(0.75, (knockoutWidth + 1.2 - visible) / 2));
    this.framing = {
      radius,
      x: this.down ? lean * (this.down === "cpu" ? 1 : -1) : 0,
      y: RING_FLOOR_Y + height / 2 + (((top - bottom) / 2) * radius * perStep) / clientHeight,
    };
    if (atOnce || this.calm) {
      this.moveCamera(Infinity);
    }
  }

  moveCamera(seconds) {
    if (!this.framing) {
      return;
    }
    const { camera, framing } = this;
    const step = 1 - Math.exp(-4 * seconds);
    camera.radius += (framing.radius - camera.radius) * step;
    camera.target.x += (framing.x - camera.target.x) * step;
    camera.target.y += (framing.y - camera.target.y) * step;
    // Once there, leave the camera to anyone turning it by hand
    const left =
      Math.abs(framing.radius - camera.radius) +
      Math.abs(framing.x - camera.target.x) +
      Math.abs(framing.y - camera.target.y);
    if (left < 0.005) {
      this.framing = null;
    }
  }

  /** Where a fighter's head is on the canvas, in CSS pixels. */
  headAt(side) {
    const boxer = side === "player" ? this.player : this.cpu;
    if (!boxer || !this.canvas.clientWidth) {
      return null;
    }
    const { clientWidth, clientHeight } = this.canvas;
    const spot = BABYLON.Vector3.Project(
      boxer.head.getAbsolutePosition(),
      BABYLON.Matrix.IdentityReadOnly,
      this.scene.getTransformMatrix(),
      new BABYLON.Viewport(0, 0, clientWidth, clientHeight)
    );
    return { x: spot.x, y: spot.y - clientHeight * 0.07 };
  }

  createRingBackground() {
    const roomFloor = BABYLON.MeshBuilder.CreateGround("room-floor", { width: 18, height: 9 }, this.scene);
    roomFloor.position.y = -1.02;
    const roomFloorMat = new BABYLON.StandardMaterial("room-floor-mat", this.scene);
    roomFloorMat.diffuseColor = BABYLON.Color3.FromHexString("#121820");
    roomFloor.material = roomFloorMat;

    const ringBase = BABYLON.MeshBuilder.CreateBox("ring-base", { width: 12.5, depth: 5.5, height: 0.35 }, this.scene);
    ringBase.position.y = -0.88;
    const ringBaseMat = new BABYLON.StandardMaterial("ring-base-mat", this.scene);
    ringBaseMat.diffuseColor = BABYLON.Color3.FromHexString("#1e2936");
    ringBase.material = ringBaseMat;

    const ringMat = BABYLON.MeshBuilder.CreateBox("ring-mat", { width: 11.7, depth: 4.7, height: 0.12 }, this.scene);
    ringMat.position.y = -0.63;
    const ringMatMat = new BABYLON.StandardMaterial("ring-mat-mat", this.scene);
    ringMatMat.diffuseColor = BABYLON.Color3.FromHexString("#2d3f54");
    ringMat.material = ringMatMat;
    ringMat.receiveShadows = true;

    const postMat = new BABYLON.StandardMaterial("ring-post-mat", this.scene);
    postMat.diffuseColor = BABYLON.Color3.FromHexString("#9aa4b2");
    const ropeMat = new BABYLON.StandardMaterial("ring-rope-mat", this.scene);
    ropeMat.diffuseColor = BABYLON.Color3.FromHexString("#ff5f73");

    const corners = [
      [-5.8, -2.3],
      [5.8, -2.3],
      [-5.8, 2.3],
      [5.8, 2.3],
    ];
    for (let i = 0; i < corners.length; i += 1) {
      const post = BABYLON.MeshBuilder.CreateCylinder(`ring-post-${i}`, { height: 2.2, diameter: 0.24 }, this.scene);
      post.position = new BABYLON.Vector3(corners[i][0], 0.2, corners[i][1]);
      post.material = postMat;
    }

    const createRope = (name, y, a, b) => {
      const rope = BABYLON.MeshBuilder.CreateTube(
        name,
        {
          path: [
            new BABYLON.Vector3(a[0], y, a[1]),
            new BABYLON.Vector3(b[0], y, b[1]),
          ],
          radius: 0.04,
          tessellation: 12,
          cap: BABYLON.Mesh.CAP_ALL,
        },
        this.scene
      );
      rope.material = ropeMat;
    };

    const ropeLevels = [0.2, 0.55, 0.9];
    for (let i = 0; i < ropeLevels.length; i += 1) {
      const y = ropeLevels[i];
      createRope(`rope-front-${i}`, y, [-5.8, -2.3], [5.8, -2.3]);
      createRope(`rope-back-${i}`, y, [-5.8, 2.3], [5.8, 2.3]);
      createRope(`rope-left-${i}`, y, [-5.8, -2.3], [-5.8, 2.3]);
      createRope(`rope-right-${i}`, y, [5.8, -2.3], [5.8, 2.3]);
    }
  }

  createBoxer(side, look, trunksHex, gloveHex) {
    const boxer = new Boxer(this.scene, {
      look,
      trunks: trunksHex,
      glove: gloveHex,
      x: side === "player" ? -FIGHTER_X : FIGHTER_X,
      floorY: RING_FLOOR_Y,
      mirrored: side === "cpu",
      calm: this.calm,
    });
    boxer.meshes().forEach((mesh) => this.shadows.addShadowCaster(mesh, false));
    return boxer;
  }

  removeBoxer(boxer) {
    if (boxer) {
      boxer.meshes().forEach((mesh) => this.shadows.removeShadowCaster(mesh, false));
      boxer.dispose();
    }
  }

  setEnemy(enemy) {
    if (!this.scene || this.enemyTag === enemy.tag) {
      return;
    }
    this.enemyTag = enemy.tag;
    this.removeBoxer(this.cpu);
    this.cpu = this.createBoxer("cpu", ENEMY_LOOKS[enemy.tag], toHex(enemy.color), toHex(enemy.gloveColor));
  }

  setPlayer(className, glovesBonus) {
    if (!this.scene) {
      return;
    }
    let gloveHex = "#e5344f";
    if (glovesBonus >= 6) {
      gloveHex = "#ffd23f";
    } else if (glovesBonus >= 4) {
      gloveHex = "#ff7a1a";
    } else if (glovesBonus >= 2) {
      gloveHex = "#ff2e63";
    }
    if (this.playerClass !== className) {
      this.playerClass = className;
      this.removeBoxer(this.player);
      const look = { ...PLAYER_LOOKS[className], skin: "#c68a63", hair: "#241812", trim: "#20262e", head: "player" };
      this.player = this.createBoxer("player", look, "#2ea043", gloveHex);
    }
    this.player.setGloves(gloveHex);
  }

  /**
   * One exchange. The game settles both punches at once, so they are spread
   * out here: the attacker lands, then the other fighter answers.
   */
  punch(side) {
    const attacker = side === "player" ? this.player : this.cpu;
    const defender = side === "player" ? this.cpu : this.player;
    if (!attacker || attacker.isPunching()) {
      return;
    }
    const name = attacker.nextPunch();
    const delay = side === "player" ? 0 : COUNTER_DELAY;
    attacker.play(name, delay);
    defender.play("hit", delay + ACTIONS[name].impact);
  }

  /** The loser goes down and the winner celebrates. */
  finish(winnerSide) {
    if (!this.player || !this.cpu) {
      return;
    }
    const playerWon = winnerSide === "player";
    const loser = playerWon ? this.cpu : this.player;
    const winner = playerWon ? this.player : this.cpu;
    const delay = playerWon ? 0.16 : COUNTER_DELAY + 0.16;
    loser.waiting = loser.waiting.filter((next) => next.name !== "hit" || next.delay < delay - 0.1);
    loser.play("knockout", delay);
    winner.play("victory", delay + 0.35);
    this.down = playerWon ? "cpu" : "player";
    this.frame(false);
  }

  reset() {
    this.down = null;
    this.frame(false);
    [this.player, this.cpu].forEach((boxer) => boxer && boxer.reset());
  }
}

const byId = (id) => document.getElementById(id);
const menuScreenEl = byId("menu-screen");
const menuStartEl = byId("menu-start");
const menuClassEl = byId("menu-class");
const gameScreenEl = byId("game-screen");
const newGameBtn = byId("new-game-btn");
const loadGameBtn = byId("load-game-btn");
const statusEl = byId("status");
const logEl = byId("log");
const popsEl = byId("pops");
const punchBtn = byId("punch-btn");
const autoBtn = byId("auto-btn");
const cornerEl = byId("corner");
const cornerStatusEl = byId("corner-status");

const renderer = new FightRenderer("fight-canvas");

let selectedClass = "brawler";
let level = 1;
let xp = 0;
let gold = 0;
let potions = 0;
let glovesBonus = 0;
let fightNumber = 1;
let autoFightEnabled = false;
let playerMaxHp = CLASSES[selectedClass].maxHp;
let cpuMaxHp = BASE_CPU_HP;
let playerHp = playerMaxHp;
let cpuHp = cpuMaxHp;
let isGameOver = false;
let currentEnemy = CPU_FIGHTERS[0];
let autoFightTimer = null;
let nextFightTimer = null;
let nextButtonTimer = null;
const AUTO_PUNCH_MS = 700;
const AUTO_NEXT_FIGHT_MS = 3000; // Long enough to see the knockout
const NEXT_BUTTON_MS = 1200; // So that quick taps don't skip the result
// When each side's punch lands on screen, to time the damage numbers
const PLAYER_HIT_MS = 150;
const CPU_HIT_MS = 450;

function hasSave() {
  return Boolean(localStorage.getItem(STORAGE_KEY));
}

function refreshLoadButton() {
  loadGameBtn.classList.toggle("hidden", !hasSave());
}

function showMenu() {
  document.body.classList.remove("playing");
  gameScreenEl.classList.add("hidden");
  menuScreenEl.classList.remove("hidden");
  menuClassEl.classList.add("hidden");
  menuStartEl.classList.remove("hidden");
  refreshLoadButton();
}

function showClassPicker() {
  menuStartEl.classList.add("hidden");
  menuClassEl.classList.remove("hidden");
  byId("save-warning").classList.toggle("hidden", !hasSave());
  byId("pick-class").focus();
}

function showGame() {
  document.body.classList.add("playing");
  menuScreenEl.classList.add("hidden");
  gameScreenEl.classList.remove("hidden");
  punchBtn.focus({ preventScroll: true });
}

/** Draws the three boxer cards into the menu or the corner. */
function buildClassCards(parentId, onPick) {
  for (const [key, { label, maxHp, attackBonus, blurb }] of Object.entries(CLASSES)) {
    const card = document.createElement("button");
    card.type = "button";
    card.dataset.boxer = key;
    for (const [tag, text] of [["strong", label], ["span", blurb], ["span", `Health ${maxHp}, attack +${attackBonus}`]]) {
      const line = document.createElement(tag);
      line.textContent = text;
      card.append(line, " ");
    }
    card.addEventListener("click", () => onPick(key));
    byId(parentId).append(card);
  }
}

function getXpToNextLevel() {
  return level * 100;
}

function getRandomDamage() {
  return Math.floor(Math.random() * (MAX_DAMAGE - MIN_DAMAGE + 1)) + MIN_DAMAGE;
}

function getPlayerAttackBonus() {
  return CLASSES[selectedClass].attackBonus + glovesBonus;
}

function isBossFight() {
  return fightNumber % BOSS_FIGHT_INTERVAL === 0;
}

function getEnemyForFight() {
  if (isBossFight()) {
    return BOSS_FIGHTER;
  }
  const normalFightIndex = fightNumber - 1 - Math.floor((fightNumber - 1) / BOSS_FIGHT_INTERVAL);
  return CPU_FIGHTERS[normalFightIndex % CPU_FIGHTERS.length];
}

/** Changing boxer refills your health, so not once punches have been thrown. */
function canChangeClass() {
  return isGameOver || (playerHp === playerMaxHp && cpuHp === cpuMaxHp);
}

function setAutoButtonState() {
  autoBtn.textContent = autoFightEnabled ? "Auto: On" : "Auto: Off";
  autoBtn.setAttribute("aria-pressed", autoFightEnabled ? "true" : "false");
}

/** The big button throws punches, then starts the next fight. */
function setMainButton(ready) {
  clearTimeout(nextButtonTimer);
  punchBtn.textContent = isGameOver ? "Next fight" : "Punch";
  punchBtn.setAttribute("aria-disabled", ready ? "false" : "true");
  if (!ready) {
    nextButtonTimer = setTimeout(() => setMainButton(true), NEXT_BUTTON_MS);
  }
}

function pressMainButton() {
  if (punchBtn.getAttribute("aria-disabled") === "true") {
    return;
  }
  if (isGameOver) {
    goToNextRound();
  } else {
    playerPunch();
  }
}

/** Text that floats up from a fighter's head, or from the middle of the ring. */
function showPop(side, text, kind, delay) {
  setTimeout(() => {
    const across = { player: 0.3, middle: 0.5, cpu: 0.7 }[side];
    const spot = (side !== "middle" && renderer.headAt(side)) || {
      x: popsEl.clientWidth * across,
      y: popsEl.clientHeight * 0.45,
    };
    const pop = document.createElement("span");
    pop.className = `pop ${kind}`;
    pop.textContent = text;
    pop.style.left = `${spot.x + (Math.random() - 0.5) * 24}px`;
    popsEl.append(pop);
    // Above the head, but not behind the health bars
    pop.style.top = `${Math.max(spot.y, renderer.covered.top + pop.offsetHeight)}px`;
    pop.addEventListener("animationend", () => pop.remove());
  }, delay);
}

function clearAutoFightLoop() {
  if (autoFightTimer) {
    clearInterval(autoFightTimer);
    autoFightTimer = null;
  }
  clearTimeout(nextFightTimer);
  nextFightTimer = null;
}

function maybeStartAutoFightLoop() {
  if (!autoFightEnabled || autoFightTimer || nextFightTimer) {
    return;
  }
  if (isGameOver) {
    nextFightTimer = setTimeout(() => {
      nextFightTimer = null;
      if (cornerEl.open) {
        maybeStartAutoFightLoop(); // Wait until they are back from the corner
      } else {
        goToNextRound();
      }
    }, AUTO_NEXT_FIGHT_MS);
    return;
  }
  autoFightTimer = setInterval(() => {
    if (!cornerEl.open) {
      playerPunch();
    }
  }, AUTO_PUNCH_MS);
}

function setAll(selector, text) {
  document.querySelectorAll(selector).forEach((el) => {
    el.textContent = text;
  });
}

function updateUi() {
  byId("class-name").textContent = CLASSES[selectedClass].label;
  byId("player-hp").textContent = playerHp;
  byId("player-max").textContent = playerMaxHp;
  byId("player-bar").style.width = `${(playerHp / playerMaxHp) * 100}%`;
  byId("cpu-name").textContent = currentEnemy.name;
  byId("cpu-hp").textContent = cpuHp;
  byId("cpu-max").textContent = cpuMaxHp;
  byId("cpu-bar").style.width = `${(cpuHp / cpuMaxHp) * 100}%`;
  byId("enemy-type").textContent = currentEnemy.isBoss ? "Boss" : "";
  byId("fight-number").textContent = fightNumber;
  byId("xp").textContent = xp;
  byId("xp-next").textContent = getXpToNextLevel();
  byId("xp-bar").style.width = `${(xp / getXpToNextLevel()) * 100}%`;
  byId("atk-bonus").textContent = getPlayerAttackBonus();
  setAll(".level", level);
  setAll(".gold", gold);
  setAll(".potions", potions);

  const locked = !canChangeClass();
  byId("class-note").classList.toggle("hidden", !locked);
  byId("corner-classes").querySelectorAll("button").forEach((card) => {
    card.setAttribute("aria-pressed", card.dataset.boxer === selectedClass ? "true" : "false");
    card.disabled = locked;
  });

  setAutoButtonState();
  renderer.setPlayer(selectedClass, glovesBonus);
  renderer.setEnemy(currentEnemy);
}

function addLog(message) {
  const item = document.createElement("li");
  item.textContent = message;
  logEl.prepend(item);
}

function saveProgress() {
  const saveData = {
    selectedClass,
    level,
    xp,
    gold,
    potions,
    glovesBonus,
    fightNumber,
    autoFightEnabled,
    playerHp,
    cpuHp,
    cpuMaxHp,
    isGameOver,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
}

function loadProgress() {
  const rawSave = localStorage.getItem(STORAGE_KEY);
  if (!rawSave) {
    return false;
  }

  let data;
  try {
    data = JSON.parse(rawSave);
  } catch (error) {
    localStorage.removeItem(STORAGE_KEY);
    refreshLoadButton();
    return false;
  }

  selectedClass = CLASSES[data.selectedClass] ? data.selectedClass : "brawler";
  level = Number.isFinite(data.level) && data.level > 0 ? Math.floor(data.level) : 1;
  xp = Number.isFinite(data.xp) && data.xp >= 0 ? Math.floor(data.xp) : 0;
  gold = Number.isFinite(data.gold) && data.gold >= 0 ? Math.floor(data.gold) : 0;
  potions = Number.isFinite(data.potions) && data.potions >= 0 ? Math.floor(data.potions) : 0;
  glovesBonus =
    Number.isFinite(data.glovesBonus) && data.glovesBonus >= 0 ? Math.floor(data.glovesBonus) : 0;
  fightNumber = Number.isFinite(data.fightNumber) && data.fightNumber > 0 ? Math.floor(data.fightNumber) : 1;
  autoFightEnabled = Boolean(data.autoFightEnabled);
  playerMaxHp = CLASSES[selectedClass].maxHp + (level - 1) * 10;
  currentEnemy = getEnemyForFight();
  cpuMaxHp =
    Number.isFinite(data.cpuMaxHp) && data.cpuMaxHp > 0
      ? Math.floor(data.cpuMaxHp)
      : Math.floor((BASE_CPU_HP + (level - 1) * 10) * currentEnemy.hpMultiplier);
  playerHp =
    Number.isFinite(data.playerHp) && data.playerHp >= 0
      ? Math.min(playerMaxHp, Math.floor(data.playerHp))
      : playerMaxHp;
  cpuHp = Number.isFinite(data.cpuHp) && data.cpuHp >= 0 ? Math.min(cpuMaxHp, Math.floor(data.cpuHp)) : cpuMaxHp;
  isGameOver = Boolean(data.isGameOver);

  logEl.innerHTML = "";
  addLog("Loaded your saved game.");
  statusEl.textContent = isGameOver ? "Welcome back. Ready for the next fight?" : `Welcome back. ${currentEnemy.name} is waiting.`;
  setMainButton(true);
  updateUi();
  renderer.reset();
  if (isGameOver) {
    renderer.finish(cpuHp === 0 ? "player" : "cpu");
  }
  return true;
}

/** Pays out for a win, and says what was earned. */
function awardVictoryRewards() {
  const rewardMultiplier = currentEnemy.isBoss ? 2 : 1;
  const xpGain = XP_PER_WIN * rewardMultiplier;
  const goldGain = GOLD_PER_WIN * rewardMultiplier;
  xp += xpGain;
  gold += goldGain;
  let message = `+${xpGain} XP and +${goldGain} gold.`;
  addLog(`Rewards: ${message}`);
  while (xp >= getXpToNextLevel()) {
    xp -= getXpToNextLevel();
    level += 1;
    playerMaxHp += 10;
    playerHp = playerMaxHp;
    addLog(`Level up! You are now level ${level}. Max health +10.`);
    message += ` You reached level ${level}!`;
  }
  return message;
}

function endGame(winner) {
  const playerWon = winner === "Player";
  isGameOver = true;
  clearAutoFightLoop();
  statusEl.textContent = playerWon ? `You win! ${awardVictoryRewards()}` : `${winner} wins this one.`;
  addLog(playerWon ? "You win!" : `${winner} wins.`);
  renderer.finish(playerWon ? "player" : "cpu");
  showPop("middle", "K.O.", "ko", (playerWon ? PLAYER_HIT_MS : CPU_HIT_MS) + 250);
  setMainButton(false);
  updateUi();
  saveProgress();
  maybeStartAutoFightLoop();
}

function playerPunch() {
  if (isGameOver) {
    return;
  }

  renderer.punch("player");
  const playerDamage = getRandomDamage() + getPlayerAttackBonus();
  cpuHp = Math.max(0, cpuHp - playerDamage);
  addLog(`You hit ${currentEnemy.name} for ${playerDamage}.`);
  showPop("cpu", `-${playerDamage}`, "", PLAYER_HIT_MS);

  if (cpuHp === 0) {
    endGame("Player");
    return;
  }

  renderer.punch("cpu");
  const cpuDamage = getRandomDamage() + Math.floor(level / 2) + currentEnemy.damageBonus;
  playerHp = Math.max(0, playerHp - cpuDamage);
  addLog(`${currentEnemy.name} hits back for ${cpuDamage}.`);
  showPop("player", `-${cpuDamage}`, "hurt", CPU_HIT_MS);

  if (playerHp === 0) {
    endGame(currentEnemy.name);
    return;
  }
  statusEl.textContent = `You hit for ${playerDamage}. ${currentEnemy.name} hits back for ${cpuDamage}.`;
  updateUi();
  saveProgress();
}

function startRound() {
  clearAutoFightLoop();
  currentEnemy = getEnemyForFight();
  cpuMaxHp = Math.floor((BASE_CPU_HP + (level - 1) * 10) * currentEnemy.hpMultiplier);
  playerHp = playerMaxHp;
  cpuHp = cpuMaxHp;
  isGameOver = false;
  logEl.innerHTML = "";
  statusEl.textContent = currentEnemy.isBoss
    ? `Boss fight! ${currentEnemy.name} enters the ring.`
    : `${currentEnemy.name} steps into the ring.`;
  addLog(statusEl.textContent);
  setMainButton(true);
  updateUi();
  renderer.reset();
  maybeStartAutoFightLoop();
  saveProgress();
}

function goToNextRound() {
  if (!isGameOver) {
    return;
  }
  fightNumber += 1;
  startRound();
}

function toggleAutoFight() {
  autoFightEnabled = !autoFightEnabled;
  setAutoButtonState();
  if (autoFightEnabled) {
    statusEl.textContent = isGameOver ? "Auto is on. Next fight coming up..." : "Auto is on.";
    maybeStartAutoFightLoop();
  } else {
    clearAutoFightLoop();
    statusEl.textContent = isGameOver ? "Auto is off. Press Next fight when you're ready." : "Auto is off. Throw a punch!";
  }
  saveProgress();
}

function openCorner() {
  cornerStatusEl.textContent = "";
  cornerEl.showModal();
  cornerEl.scrollTop = 0;
}

function usePotion() {
  if (potions <= 0) {
    statusEl.textContent = "No potions left. Buy one in your corner.";
    return;
  }
  if (isGameOver) {
    statusEl.textContent = "Save it for the next fight.";
    return;
  }
  if (playerHp === playerMaxHp) {
    statusEl.textContent = "Your health is already full.";
    return;
  }
  const healed = Math.min(POTION_HEAL, playerMaxHp - playerHp);
  potions -= 1;
  playerHp += healed;
  addLog(`Used a potion and healed ${healed}.`);
  statusEl.textContent = `Potion used. +${healed} health.`;
  showPop("player", `+${healed}`, "heal", 0);
  updateUi();
  saveProgress();
}

function buy(cost, name, apply) {
  if (gold < cost) {
    cornerStatusEl.textContent = `${name} costs ${cost} gold. You have ${gold}.`;
    return;
  }
  gold -= cost;
  cornerStatusEl.textContent = apply();
  addLog(cornerStatusEl.textContent);
  updateUi();
  saveProgress();
}

function buyPotion() {
  buy(POTION_COST, "A potion", () => {
    potions += 1;
    return `Bought a potion. You have ${potions}.`;
  });
}

function buyGloves() {
  buy(GLOVES_COST, "A pair of gloves", () => {
    glovesBonus += 2;
    return `Bought better gloves. Your attack is now +${getPlayerAttackBonus()}.`;
  });
}

function changeClass(nextClass) {
  if (nextClass === selectedClass || !canChangeClass()) {
    return;
  }
  selectedClass = nextClass;
  playerMaxHp = CLASSES[selectedClass].maxHp + (level - 1) * 10;
  playerHp = isGameOver ? Math.min(playerHp, playerMaxHp) : playerMaxHp;
  cornerStatusEl.textContent = `You're now a ${CLASSES[selectedClass].label}.`;
  addLog(cornerStatusEl.textContent);
  updateUi();
  if (isGameOver) {
    renderer.finish(cpuHp === 0 ? "player" : "cpu"); // The new boxer takes over the pose
  }
  saveProgress();
}

function resetProgress(boxer) {
  selectedClass = boxer;
  level = 1;
  xp = 0;
  gold = 0;
  potions = 0;
  glovesBonus = 0;
  fightNumber = 1;
  autoFightEnabled = false;
  playerMaxHp = CLASSES[selectedClass].maxHp;
}

function startNewGame(boxer) {
  resetProgress(boxer);
  showGame();
  startRound();
}

function startLoadedGame() {
  if (!loadProgress()) {
    return;
  }
  showGame();
  maybeStartAutoFightLoop();
}

buildClassCards("start-classes", startNewGame);
buildClassCards("corner-classes", changeClass);

newGameBtn.addEventListener("click", showClassPicker);
loadGameBtn.addEventListener("click", startLoadedGame);
byId("menu-back-btn").addEventListener("click", () => {
  showMenu();
  newGameBtn.focus();
});
punchBtn.addEventListener("click", pressMainButton);
autoBtn.addEventListener("click", toggleAutoFight);
byId("use-potion-btn").addEventListener("click", usePotion);
byId("buy-potion-btn").addEventListener("click", buyPotion);
byId("buy-gloves-btn").addEventListener("click", buyGloves);
byId("corner-btn").addEventListener("click", openCorner);
byId("corner-close-btn").addEventListener("click", () => cornerEl.close());
cornerEl.addEventListener("click", (event) => {
  if (event.target === cornerEl) {
    cornerEl.close(); // A click on the dimmed part around it
  }
});

// Space punches from anywhere in the fight. A focused button handles its own.
document.addEventListener("keydown", (event) => {
  const playing = !gameScreenEl.classList.contains("hidden") && !cornerEl.open;
  if (event.code !== "Space" || !playing || event.target.closest("button, a")) {
    return;
  }
  event.preventDefault();
  if (!event.repeat) {
    pressMainButton();
  }
});

showMenu();

if (import.meta.env.DEV) {
  window.__boxing = { renderer, endGame, playerPunch };
}
