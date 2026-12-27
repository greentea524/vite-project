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
  brawler: { label: "Brawler", maxHp: 120, attackBonus: 2 },
  speedster: { label: "Speedster", maxHp: 95, attackBonus: 4 },
  tank: { label: "Tank", maxHp: 145, attackBonus: 0 },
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

// Top of the canvas in the ring, and how far each fighter stands from the middle
const RING_FLOOR_Y = -0.57;
const CAMERA_DISTANCE = 4.1;
const FIGHTER_X = 0.92;
// How long the CPU waits before hitting back, in seconds
const COUNTER_DELAY = 0.3;

function toHex(color) {
  return `#${color.toString(16).padStart(6, "0")}`;
}

class FightRenderer {
  constructor(parentId) {
    this.parentId = parentId;
    this.scene = null;
    this.engine = null;
    this.player = null;
    this.cpu = null;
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

    this.scene.onBeforeRenderObservable.add(() => {
      const seconds = Math.min(this.engine.getDeltaTime() / 1000, 0.05);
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
      // Step back on narrow screens so both fighters stay in view
      const shape = parentEl.clientWidth / Math.max(1, parentEl.clientHeight);
      camera.radius = Math.max(CAMERA_DISTANCE, 4.7 / Math.max(0.5, shape));
    }).observe(parentEl);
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
  }

  reset() {
    [this.player, this.cpu].forEach((boxer) => boxer && boxer.reset());
  }
}

const menuScreenEl = document.getElementById("menu-screen");
const gameScreenEl = document.getElementById("game-screen");
const newGameBtn = document.getElementById("new-game-btn");
const loadGameBtn = document.getElementById("load-game-btn");
const playerHpEl = document.getElementById("player-hp");
const cpuHpEl = document.getElementById("cpu-hp");
const playerBarEl = document.getElementById("player-bar");
const cpuBarEl = document.getElementById("cpu-bar");
const statusEl = document.getElementById("status");
const logEl = document.getElementById("log");
const punchBtn = document.getElementById("punch-btn");
const autoBtn = document.getElementById("auto-btn");
const shopBtn = document.getElementById("shop-btn");
const usePotionBtn = document.getElementById("use-potion-btn");
const nextBtn = document.getElementById("restart-btn");
const shopPanelEl = document.getElementById("shop-panel");
const buyPotionBtn = document.getElementById("buy-potion-btn");
const buyGlovesBtn = document.getElementById("buy-gloves-btn");
const classSelectEl = document.getElementById("class-select");
const applyClassBtn = document.getElementById("apply-class-btn");
const classNameEl = document.getElementById("class-name");
const levelEl = document.getElementById("level");
const xpEl = document.getElementById("xp");
const xpNextEl = document.getElementById("xp-next");
const goldEl = document.getElementById("gold");
const potionsEl = document.getElementById("potions");
const atkBonusEl = document.getElementById("atk-bonus");
const fightNumberEl = document.getElementById("fight-number");
const enemyTypeEl = document.getElementById("enemy-type");
const cpuNameEl = document.getElementById("cpu-name");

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
const AUTO_PUNCH_MS = 700;
const AUTO_NEXT_FIGHT_MS = 3000; // Long enough to see the knockout

function hasSave() {
  return Boolean(localStorage.getItem(STORAGE_KEY));
}

function refreshLoadButton() {
  loadGameBtn.disabled = !hasSave();
}

function showMenu() {
  gameScreenEl.classList.add("hidden");
  menuScreenEl.classList.remove("hidden");
  refreshLoadButton();
}

function showGame() {
  menuScreenEl.classList.add("hidden");
  gameScreenEl.classList.remove("hidden");
  shopPanelEl.classList.add("hidden");
  shopBtn.textContent = "Shop";
  setAutoButtonState();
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

function setAutoButtonState() {
  autoBtn.textContent = autoFightEnabled ? "Auto: On" : "Auto: Off";
  autoBtn.setAttribute("aria-pressed", autoFightEnabled ? "true" : "false");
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
      if (shopPanelEl.classList.contains("hidden")) {
        goToNextRound();
      } else {
        maybeStartAutoFightLoop(); // Wait until they have finished shopping
      }
    }, AUTO_NEXT_FIGHT_MS);
    return;
  }
  autoFightTimer = setInterval(playerPunch, AUTO_PUNCH_MS);
}

function updatePlayerVisual() {
  renderer.setPlayer(selectedClass, glovesBonus);
}

function updateEnemyVisual() {
  cpuNameEl.textContent = currentEnemy.name;
  renderer.setEnemy(currentEnemy);
}

function updateUi() {
  playerHpEl.textContent = playerHp;
  cpuHpEl.textContent = cpuHp;
  playerBarEl.style.width = `${(playerHp / playerMaxHp) * 100}%`;
  cpuBarEl.style.width = `${(cpuHp / cpuMaxHp) * 100}%`;

  classNameEl.textContent = CLASSES[selectedClass].label;
  levelEl.textContent = level;
  xpEl.textContent = xp;
  xpNextEl.textContent = getXpToNextLevel();
  goldEl.textContent = gold;
  potionsEl.textContent = potions;
  atkBonusEl.textContent = getPlayerAttackBonus();
  fightNumberEl.textContent = fightNumber;
  enemyTypeEl.textContent = currentEnemy.isBoss ? "Boss" : "Normal";
  classSelectEl.value = selectedClass;
  setAutoButtonState();
  updatePlayerVisual();
  updateEnemyVisual();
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
    statusText: statusEl.textContent,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
  refreshLoadButton();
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

  punchBtn.disabled = isGameOver;
  nextBtn.disabled = !isGameOver;
  statusEl.textContent = data.statusText || "Save loaded.";
  updateUi();
  renderer.reset();
  if (isGameOver) {
    renderer.finish(cpuHp === 0 ? "player" : "cpu");
  }
  maybeStartAutoFightLoop();
  return true;
}

function awardVictoryRewards() {
  const rewardMultiplier = currentEnemy.isBoss ? 2 : 1;
  const xpGain = XP_PER_WIN * rewardMultiplier;
  const goldGain = GOLD_PER_WIN * rewardMultiplier;
  xp += xpGain;
  gold += goldGain;
  addLog(`Rewards: +${xpGain} XP, +${goldGain} gold.`);
  while (xp >= getXpToNextLevel()) {
    xp -= getXpToNextLevel();
    level += 1;
    playerMaxHp += 10;
    playerHp = playerMaxHp;
    addLog(`Level up! You are now level ${level}. Max HP +10.`);
  }
}

function endGame(winner) {
  isGameOver = true;
  punchBtn.disabled = true;
  nextBtn.disabled = false;
  clearAutoFightLoop();
  if (winner === "Player") {
    awardVictoryRewards();
  }
  renderer.finish(winner === "Player" ? "player" : "cpu");
  statusEl.textContent = `${winner} wins! ${autoFightEnabled ? "Next fight coming up..." : "Press Next for next round."}`;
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
  addLog(`Player punches ${currentEnemy.name} for ${playerDamage} damage.`);
  updateUi();

  if (cpuHp === 0) {
    endGame("Player");
    return;
  }

  renderer.punch("cpu");
  const cpuDamage = getRandomDamage() + Math.floor(level / 2) + currentEnemy.damageBonus;
  playerHp = Math.max(0, playerHp - cpuDamage);
  addLog(`${currentEnemy.name} hits back for ${cpuDamage} damage.`);
  updateUi();

  if (playerHp === 0) {
    endGame(currentEnemy.name);
  } else {
    statusEl.textContent = currentEnemy.isBoss ? "Boss fight in progress!" : "Fight in progress!";
    saveProgress();
  }
}

function startRound(advanceFightNumber) {
  clearAutoFightLoop();
  if (advanceFightNumber) {
    if (!isGameOver) {
      return;
    }
    fightNumber += 1;
  }

  currentEnemy = getEnemyForFight();
  cpuMaxHp = Math.floor((BASE_CPU_HP + (level - 1) * 10) * currentEnemy.hpMultiplier);
  playerHp = playerMaxHp;
  cpuHp = cpuMaxHp;
  isGameOver = false;
  punchBtn.disabled = false;
  nextBtn.disabled = true;
  shopPanelEl.classList.add("hidden");
  shopBtn.textContent = "Shop";
  logEl.innerHTML = "";

  if (currentEnemy.isBoss) {
    statusEl.textContent = `Boss fight! ${currentEnemy.name} enters the ring.`;
  } else {
    statusEl.textContent = `${currentEnemy.name} steps into the ring.`;
  }
  updateUi();
  renderer.reset();
  maybeStartAutoFightLoop();
  saveProgress();
}

function toggleAutoFight() {
  autoFightEnabled = !autoFightEnabled;
  setAutoButtonState();
  if (autoFightEnabled) {
    statusEl.textContent = isGameOver ? "Next fight coming up..." : "Auto fight running...";
    maybeStartAutoFightLoop();
  } else {
    clearAutoFightLoop();
    statusEl.textContent = isGameOver
      ? "Auto fight stopped. Press Next for next round."
      : "Auto fight stopped. Throw a punch!";
  }
  saveProgress();
}

function toggleShop() {
  const isHidden = shopPanelEl.classList.contains("hidden");
  shopPanelEl.classList.toggle("hidden");
  shopBtn.textContent = isHidden ? "Close Shop" : "Shop";
}

function usePotion() {
  if (potions <= 0) {
    statusEl.textContent = "No potions left.";
    return;
  }
  if (playerHp === playerMaxHp) {
    statusEl.textContent = "HP is already full.";
    return;
  }
  potions -= 1;
  playerHp = Math.min(playerMaxHp, playerHp + POTION_HEAL);
  addLog(`Used potion and healed ${POTION_HEAL} HP.`);
  statusEl.textContent = "Potion used.";
  updateUi();
  saveProgress();
}

function buyPotion() {
  if (gold < POTION_COST) {
    statusEl.textContent = "Not enough gold for potion.";
    return;
  }
  gold -= POTION_COST;
  potions += 1;
  addLog("Bought 1 potion.");
  statusEl.textContent = "Potion purchased.";
  updateUi();
  saveProgress();
}

function buyGloves() {
  if (gold < GLOVES_COST) {
    statusEl.textContent = "Not enough gold for gloves.";
    return;
  }
  gold -= GLOVES_COST;
  glovesBonus += 2;
  addLog("Bought gloves upgrade. Attack +2.");
  statusEl.textContent = "Gloves upgraded.";
  updateUi();
  saveProgress();
}

function applyClass() {
  const nextClass = classSelectEl.value;
  if (nextClass === selectedClass) {
    return;
  }
  selectedClass = nextClass;
  playerMaxHp = CLASSES[selectedClass].maxHp + (level - 1) * 10;
  playerHp = playerMaxHp;
  addLog(`Class changed to ${CLASSES[selectedClass].label}. HP fully restored.`);
  statusEl.textContent = `${CLASSES[selectedClass].label} selected.`;
  updateUi();
  saveProgress();
}

function resetProgress() {
  selectedClass = "brawler";
  level = 1;
  xp = 0;
  gold = 0;
  potions = 0;
  glovesBonus = 0;
  fightNumber = 1;
  autoFightEnabled = false;
  playerMaxHp = CLASSES[selectedClass].maxHp;
  playerHp = playerMaxHp;
  currentEnemy = getEnemyForFight();
  cpuMaxHp = Math.floor(BASE_CPU_HP * currentEnemy.hpMultiplier);
  cpuHp = cpuMaxHp;
  isGameOver = false;
}

function startNewGame() {
  clearAutoFightLoop();
  localStorage.removeItem(STORAGE_KEY);
  resetProgress();
  showGame();
  startRound(false);
}

function startLoadedGame() {
  clearAutoFightLoop();
  if (!loadProgress()) {
    return;
  }
  showGame();
  addLog("Loaded saved progression.");
}

function goToNextRound() {
  startRound(true);
}

newGameBtn.addEventListener("click", startNewGame);
loadGameBtn.addEventListener("click", startLoadedGame);
punchBtn.addEventListener("click", playerPunch);
autoBtn.addEventListener("click", toggleAutoFight);
shopBtn.addEventListener("click", toggleShop);
usePotionBtn.addEventListener("click", usePotion);
nextBtn.addEventListener("click", goToNextRound);
buyPotionBtn.addEventListener("click", buyPotion);
buyGlovesBtn.addEventListener("click", buyGloves);
applyClassBtn.addEventListener("click", applyClass);

resetProgress();
updateUi();
showMenu();

if (import.meta.env.DEV) {
  window.__boxing = { renderer, startRound, endGame, playerPunch };
}
