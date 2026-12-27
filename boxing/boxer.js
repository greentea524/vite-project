/*
 * The boxers: how they are built, posed and animated.
 *
 * A boxer is modelled in metres, facing +x, with the left (lead) side at +z and
 * the feet at y = 0. The CPU is the same model mirrored, so both fighters turn
 * their chest towards the camera. Poses only say where the hips, gloves and
 * feet go; elbows and knees are worked out from that every frame.
 */
const BOXER_SCALE = 1.25;
const UPPER_ARM = 0.29;
const FOREARM = 0.25;
const THIGH = 0.45;
const SHIN = 0.42;

// Body shapes. `bulk` thickens muscles, `wide` sets the shoulders.
export const PLAYER_LOOKS = {
  brawler: { bulk: 1.04, wide: 1.04, scale: 1 },
  speedster: { bulk: 0.88, wide: 0.95, scale: 0.98 },
  tank: { bulk: 1.24, wide: 1.16, scale: 1.04 },
};

export const ENEMY_LOOKS = {
  BOT: { bulk: 1.06, wide: 1.08, scale: 1, skin: "#8d99a8", head: "bot", trim: "#30363d" },
  BRU: { bulk: 1.22, wide: 1.14, scale: 1.03, skin: "#d9a07c", head: "bruiser", hair: "#3b2417", trim: "#1f2328" },
  NIN: { bulk: 0.88, wide: 0.96, scale: 0.98, skin: "#c98f68", head: "ninja", hair: "#c65cff", trim: "#1b1626" },
  BOSS: { bulk: 1.34, wide: 1.24, scale: 1.14, skin: "#a86b45", head: "titan", hair: "#1a1412", trim: "#1f2328", belt: true },
};

// Where everything goes. lx/ly/lz and rx/ry/rz are the lead and rear wrists,
// lf and rf how far forward each foot is.
const GUARD = {
  step: 0, px: 0, py: 0.84, lean: 0.14, yaw: 0.6, hipYaw: 0.45,
  lx: 0.46, ly: 1.33, lz: 0.06, rx: 0.27, ry: 1.31, rz: -0.13,
  headPitch: 0.12, headYaw: 0.3, lf: 0.27, rf: -0.28, fall: 0,
};

// Each step is [seconds, what changes from the guard, "snap" for a fast start].
// Every action then settles back into the guard, unless it is held.
export const ACTIONS = {
  jab: {
    impact: 0.14,
    steps: [
      [0.06, { step: -0.03, lx: 0.38, yaw: 0.5 }],
      [0.08, { step: 0.31, yaw: 0.98, hipYaw: 0.6, lean: 0.2, lx: 1.0, ly: 1.5, lz: 0.02 }, "snap"],
      [0.05, { step: 0.31, yaw: 0.98, hipYaw: 0.6, lean: 0.2, lx: 1.0, ly: 1.5, lz: 0.02 }],
    ],
  },
  cross: {
    impact: 0.17,
    steps: [
      [0.08, { step: -0.05, yaw: 0.8, rx: 0.18, ry: 1.28 }],
      [0.09, { step: 0.32, yaw: -0.5, hipYaw: -0.1, lean: 0.26, px: 0.06, rx: 1.0, ry: 1.47, rz: 0, lx: 0.34 }, "snap"],
      [0.05, { step: 0.32, yaw: -0.5, hipYaw: -0.1, lean: 0.26, px: 0.06, rx: 1.0, ry: 1.47, rz: 0, lx: 0.34 }],
    ],
  },
  hook: {
    impact: 0.18,
    steps: [
      [0.09, { yaw: 0.25, lean: 0.12, lx: 0.3, ly: 1.36, lz: 0.42, py: 0.81 }],
      [0.09, { step: 0.42, yaw: 1.15, hipYaw: 0.8, lean: 0.2, lx: 0.74, ly: 1.48, lz: -0.02 }, "snap"],
      [0.05, { step: 0.42, yaw: 1.25, hipYaw: 0.85, lean: 0.2, lx: 0.7, ly: 1.48, lz: -0.14 }],
    ],
  },
  uppercut: {
    impact: 0.2,
    steps: [
      [0.1, { py: 0.74, yaw: 0.85, lean: 0.26, rx: 0.3, ry: 0.98, rz: -0.2 }],
      [0.1, { step: 0.44, py: 0.88, yaw: -0.4, hipYaw: 0, lean: 0.06, rx: 0.62, ry: 1.5, rz: -0.02 }, "snap"],
      [0.05, { step: 0.44, py: 0.88, yaw: -0.4, hipYaw: 0, lean: 0.03, rx: 0.6, ry: 1.58, rz: -0.02 }],
    ],
  },
  hit: {
    steps: [
      [0.06, { step: -0.12, lean: -0.14, yaw: 0.4, headPitch: -0.5, headYaw: 0.65, lx: 0.4, ly: 1.24, rx: 0.2, ry: 1.22 }, "snap"],
      [0.07, { step: -0.12, lean: -0.1, yaw: 0.45, headPitch: -0.32, headYaw: 0.5, lx: 0.4, ly: 1.25, rx: 0.2, ry: 1.24 }],
    ],
  },
  knockout: {
    hold: true,
    steps: [
      [0.1, { step: -0.12, lean: -0.24, headPitch: -0.65, headYaw: 0.7, lx: 0.35, ly: 1.15, rx: 0.1, ry: 1.1 }, "snap"],
      [0.5, { step: 0.12, lean: -0.05, yaw: 0.15, hipYaw: 0.1, py: 0.9, headPitch: -0.1, headYaw: 0.5, lx: 0.02, ly: 1.5, lz: 0.62, rx: 0.02, ry: 1.2, rz: -0.66, lf: 0.05, rf: -0.03, fall: 1 }],
    ],
  },
  victory: {
    hold: true,
    steps: [
      [0.35, {}],
      [0.35, { lean: -0.04, yaw: 0.95, hipYaw: 0.8, py: 0.88, headPitch: -0.15, headYaw: 0.85, lx: 0.2, ly: 1.74, lz: 0.3, rx: -0.02, ry: 1.74, rz: -0.42 }],
    ],
  },
};
const PUNCHES = ["jab", "cross", "hook", "uppercut"];
const RECOVER_SECONDS = 0.16;

function vec(x, y, z) {
  return new BABYLON.Vector3(x, y, z);
}

function paint(scene, hex, shine, glow) {
  const material = new BABYLON.StandardMaterial("boxer-paint", scene);
  material.diffuseColor = BABYLON.Color3.FromHexString(hex);
  material.specularColor = new BABYLON.Color3(shine, shine, shine);
  material.specularPower = 40;
  if (glow) {
    material.emissiveColor = BABYLON.Color3.FromHexString(hex);
  }
  return material;
}

/**
 * A smooth solid along the y axis. Each ring is
 * [height, radius front to back, radius side to side, forward offset].
 * `relief(height, across)` can raise the front, `across` going from -1 to 1.
 */
function loft(scene, rings, material, parent, relief) {
  const DETAIL = relief ? 12 : 4;
  const SIDES = relief ? 80 : 20;
  const ringAt = (i) => rings[Math.max(0, Math.min(rings.length - 1, i))];
  const smooth = [];
  for (let i = 0; i < rings.length - 1; i += 1) {
    const around = [ringAt(i - 1), ringAt(i), ringAt(i + 1), ringAt(i + 2)];
    for (let j = 0; j < DETAIL; j += 1) {
      const t = j / DETAIL;
      smooth.push(
        [0, 1, 2, 3].map((k) => {
          const [a, b, c, d] = around.map((ring) => ring[k] || 0);
          return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
        })
      );
    }
  }
  smooth.push([0, 1, 2, 3].map((k) => rings[rings.length - 1][k] || 0));

  const pathArray = smooth.map(([y, front, side, offset]) => {
    const path = [];
    for (let i = 0; i < SIDES; i += 1) {
      const angle = (i / SIDES) * Math.PI * 2;
      const raised = relief && Math.cos(angle) > 0 ? relief(y, Math.sin(angle)) : 0;
      path.push(
        vec(offset + raised + Math.max(front, 0.0005) * Math.cos(angle), y, Math.max(side, 0.0005) * Math.sin(angle))
      );
    }
    return path;
  });
  const mesh = BABYLON.MeshBuilder.CreateRibbon(
    "boxer-part",
    { pathArray, closePath: true, sideOrientation: BABYLON.Mesh.DOUBLESIDE },
    scene
  );
  mesh.material = material;
  mesh.parent = parent;
  return mesh;
}

/** 0 below `from`, 1 above `to`, and a smooth slope between. */
function ramp(from, to, value) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/**
 * Chest and stomach muscles as a shallow relief on the torso. The chest is two
 * flat, wide plates, not round shapes: straight along the bottom, split by a
 * thin line, and fading into the shoulders.
 */
function muscles(y, across) {
  const u = Math.abs(across);
  const edge = 0.325 + 0.03 * u;
  const chest =
    ramp(0, 0.07, u) * (1 - ramp(0.72, 0.98, u)) * ramp(edge, edge + 0.022, y) * (1 - ramp(0.4, 0.52, y));
  const row = (((y - 0.108) / 0.066) % 1 + 1) % 1;
  const stomach =
    ramp(0, 0.06, u) * (1 - ramp(0.3, 0.42, u)) * ramp(0, 0.16, row) * (1 - ramp(0.84, 1, row)) *
    ramp(0.09, 0.11, y) * (1 - ramp(0.3, 0.31, y));
  return 0.011 * chest + 0.005 * stomach;
}

/** An egg shape: size and position are [x, y, z]. */
function blob(scene, size, position, material, parent) {
  const mesh = BABYLON.MeshBuilder.CreateSphere(
    "boxer-part",
    { diameterX: size[0], diameterY: size[1], diameterZ: size[2], segments: 12 },
    scene
  );
  mesh.position = vec(...position);
  mesh.material = material;
  mesh.parent = parent;
  return mesh;
}

function block(scene, size, position, material, parent) {
  const mesh = BABYLON.MeshBuilder.CreateBox(
    "boxer-part",
    { width: size[0], height: size[1], depth: size[2] },
    scene
  );
  mesh.position = vec(...position);
  mesh.material = material;
  mesh.parent = parent;
  return mesh;
}

/** Thickens every ring of a limb without making it longer. */
function thicken(rings, amount) {
  return rings.map(([y, front, side, offset]) => [y, front * amount, (side || front) * amount, (offset || 0) * amount]);
}

/** Puts a part at `from`, pointing its y axis along `direction`. */
function aim(node, from, direction, sideways) {
  const y = direction.normalizeToNew();
  const z = sideways.subtract(y.scale(BABYLON.Vector3.Dot(sideways, y))).normalize();
  const x = BABYLON.Vector3.Cross(y, z);
  node.position.copyFrom(from);
  node.rotationQuaternion = BABYLON.Quaternion.RotationQuaternionFromAxis(x, y, z);
}

/** The elbow or knee between two points, bending towards `bend`. */
function joint(from, to, upper, lower, bend) {
  const line = to.subtract(from);
  const reach = Math.min(line.length(), (upper + lower) * 0.995);
  const along = line.normalize();
  const end = from.add(along.scale(reach));
  const near = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, upper * upper - near * near));
  const side = bend.subtract(along.scale(BABYLON.Vector3.Dot(bend, along))).normalize();
  return { middle: from.add(along.scale(near)).add(side.scale(out)), end };
}

export class Boxer {
  constructor(scene, options) {
    this.scene = scene;
    this.look = options.look;
    this.calm = options.calm;
    this.baseX = options.x;
    this.size = BOXER_SCALE * this.look.scale;
    this.facing = options.mirrored ? -1 : 1;

    this.root = new BABYLON.TransformNode("boxer", scene);
    this.root.position = vec(options.x, options.floorY, 0);
    this.root.scaling = vec(this.size * this.facing, this.size, this.size);
    this.body = new BABYLON.TransformNode("boxer-body", scene);
    this.body.parent = this.root;

    this.paints = {
      skin: paint(scene, this.look.skin, this.look.head === "bot" ? 0.5 : 0.14),
      trunks: paint(scene, options.trunks, 0.22),
      glove: paint(scene, options.glove, 0.55),
      trim: paint(scene, this.look.trim, 0.15),
      white: paint(scene, "#f4f6f8", 0.2),
      dark: paint(scene, "#14161a", 0.2),
    };

    this.pose = { ...GUARD };
    this.time = options.mirrored ? 1.7 : 0;
    this.waiting = [];
    this.action = null;
    this.punchCount = 0;

    this.buildTorso();
    this.buildHead();
    this.arms = { lead: this.buildArm(), rear: this.buildArm() };
    this.legs = { lead: this.buildLeg(), rear: this.buildLeg() };
    this.applyPose(this.pose);
  }

  node() {
    const node = new BABYLON.TransformNode("boxer-joint", this.scene);
    node.parent = this.body;
    return node;
  }

  buildTorso() {
    const { scene, paints } = this;
    const { bulk, wide } = this.look;
    this.leaning = this.node();
    this.chest = new BABYLON.TransformNode("boxer-chest", scene);
    this.chest.parent = this.leaning;
    this.hips = new BABYLON.TransformNode("boxer-hips", scene);
    this.hips.parent = this.leaning;

    const deep = 0.5 + bulk / 2;
    this.shoulderWidth = 0.205 * wide;
    loft(
      scene,
      [
        [-0.03, 0.1, 0.14], [0.08, 0.098, 0.134], [0.18, 0.104, 0.146], [0.3, 0.12, 0.178],
        [0.4, 0.124, 0.196], [0.48, 0.1, 0.178], [0.535, 0.07, 0.115], [0.58, 0.058, 0.066], [0.7, 0.054, 0.056],
      ].map(([y, front, side]) => [y, front * deep, side * (y > 0.5 ? deep : wide), 0]),
      paints.skin,
      this.chest,
      muscles
    );
    for (const side of [-1, 1]) {
      blob(scene, [0.15 * bulk, 0.16 * bulk, 0.15 * bulk], [0, 0.465, this.shoulderWidth * side], paints.skin, this.chest);
      blob(scene, [0.11, 0.07, 0.2 * bulk], [-0.015, 0.505, 0.085 * side * wide], paints.skin, this.chest);
    }

    // Trunks and waistband
    loft(
      scene,
      thicken([[-0.15, 0.03, 0.05], [-0.12, 0.1, 0.14], [-0.02, 0.128, 0.172], [0.07, 0.117, 0.158], [0.1, 0.11, 0.15]], deep),
      paints.trunks,
      this.hips
    );
    loft(
      scene,
      thicken([[0.055, 0.1, 0.14], [0.06, 0.122, 0.163], [0.11, 0.115, 0.156], [0.116, 0.095, 0.135]], deep),
      this.look.belt ? paints.trim : paints.white,
      this.hips
    );
    if (this.look.belt) {
      paints.gold = paint(scene, "#ffc83d", 0.9);
      blob(scene, [0.05, 0.17, 0.2], [0.13 * deep, 0.085, 0], paints.gold, this.hips);
      blob(scene, [0.05, 0.08, 0.09], [0.145 * deep, 0.085, 0], paints.glove, this.hips);
      for (const side of [-1, 1]) {
        blob(scene, [0.08, 0.1, 0.09], [0.09 * deep, 0.085, 0.12 * side * deep], paints.gold, this.hips);
      }
    }
  }

  buildHead() {
    const { scene, paints } = this;
    const kind = this.look.head;
    this.head = this.node();
    this.head.scaling = vec(1.16, 1.16, 1.16);
    const head = this.head;

    if (kind === "bot") {
      paints.eye = paint(scene, "#59e0ff", 0, true);
      loft(
        scene,
        [[-0.01, 0.04, 0.04], [0, 0.075, 0.07], [0.03, 0.092, 0.084], [0.17, 0.1, 0.09], [0.21, 0.08, 0.072], [0.225, 0.001, 0.001]],
        paints.skin,
        head
      );
      block(scene, [0.05, 0.05, 0.15], [0.075, 0.13, 0], paints.dark, head);
      for (const side of [-1, 1]) {
        blob(scene, [0.02, 0.028, 0.034], [0.1, 0.13, 0.036 * side], paints.eye, head);
        blob(scene, [0.06, 0.06, 0.035], [0, 0.11, 0.092 * side], paints.trim, head);
      }
      for (let bar = -1; bar <= 1; bar += 1) {
        block(scene, [0.02, 0.034, 0.01], [0.09, 0.05, bar * 0.024], paints.dark, head);
      }
      block(scene, [0.01, 0.09, 0.01], [-0.02, 0.26, 0], paints.trim, head);
      blob(scene, [0.032, 0.032, 0.032], [-0.02, 0.31, 0], paints.glove, head);
      return;
    }

    loft(
      scene,
      [
        [-0.008, 0.02, 0.02, 0.02], [0, 0.048, 0.044, 0.02], [0.03, 0.07, 0.058, 0.018], [0.07, 0.083, 0.07, 0.008],
        [0.12, 0.092, 0.076], [0.17, 0.093, 0.077, -0.004], [0.21, 0.077, 0.066, -0.006], [0.235, 0.045, 0.04, -0.006],
        [0.243, 0.001, 0.001, -0.006],
      ],
      paints.skin,
      head
    );
    paints.hair = paint(scene, this.look.hair, 0.1);
    for (const side of [-1, 1]) {
      blob(scene, [0.03, 0.024, 0.036], [0.08, 0.124, 0.034 * side], paints.white, head);
      blob(scene, [0.014, 0.018, 0.018], [0.092, 0.123, 0.034 * side], paints.dark, head);
      const brow = blob(scene, [0.026, 0.016, 0.052], [0.087, 0.147, 0.035 * side], kind === "ninja" ? paints.dark : paints.hair, head);
      brow.rotation.x = -0.28 * side;
      blob(scene, [0.034, 0.055, 0.02], [-0.006, 0.112, 0.077 * side], paints.skin, head);
    }
    blob(scene, [0.05, 0.05, 0.034], [0.093, 0.096, 0], paints.skin, head);

    if (kind === "ninja") {
      // Mask over the nose and mouth, a headband with loose ends, and a mohawk
      loft(
        scene,
        [[-0.016, 0.02, 0.02, 0.02], [-0.006, 0.055, 0.052, 0.02], [0.03, 0.08, 0.066, 0.019], [0.07, 0.095, 0.077, 0.013], [0.1, 0.102, 0.08, 0.008], [0.104, 0.09, 0.074]],
        paints.trim,
        head
      );
      loft(scene, [[0.158, 0.088, 0.073], [0.16, 0.099, 0.082, -0.002], [0.185, 0.096, 0.08, -0.004], [0.188, 0.08, 0.07]], paints.trim, head);
      for (const side of [-1, 1]) {
        const tail = block(scene, [0.15, 0.026, 0.006], [-0.15, 0.135 - 0.02 * side, 0.016 * side], paints.trim, head);
        tail.rotation.z = 0.35 + 0.15 * side;
      }
      for (let i = 0; i < 6; i += 1) {
        const angle = -0.55 + i * 0.42;
        const spike = blob(scene, [0.06, 0.15, 0.024], [Math.sin(-angle) * 0.1 - 0.004, 0.13 + Math.cos(angle) * 0.125, 0], paints.hair, head);
        spike.rotation.z = angle;
      }
      return;
    }

    if (kind === "bruiser" || kind === "titan") {
      loft(
        scene,
        [[-0.034, 0.014, 0.016, 0.034], [-0.012, 0.05, 0.05, 0.026], [0.02, 0.078, 0.066, 0.02], [0.05, 0.088, 0.074, 0.009], [0.075, 0.06, 0.076, -0.02], [0.1, 0.02, 0.079, -0.02]],
        paints.hair,
        head
      );
      blob(scene, [0.02, 0.012, 0.05], [0.1, 0.045, 0], paints.white, head);
    } else {
      paints.mouth = paint(scene, "#7a3b33", 0.1);
      blob(scene, [0.016, 0.013, 0.05], [0.088, 0.05, 0], paints.mouth, head);
    }
    if (kind === "bruiser") {
      loft(scene, [[0.158, 0.088, 0.073], [0.16, 0.099, 0.082, -0.002], [0.2, 0.09, 0.075, -0.005], [0.236, 0.055, 0.049, -0.006], [0.252, 0.001, 0.001, -0.006]], paints.trunks, head);
    } else if (kind !== "titan") {
      loft(scene, [[0.1, 0.05, 0.079, -0.05], [0.15, 0.076, 0.083, -0.026], [0.19, 0.092, 0.077, -0.008], [0.228, 0.068, 0.058, -0.004], [0.256, 0.001, 0.001, -0.004]], paints.hair, head);
    }
  }

  buildArm() {
    const { scene, paints } = this;
    const { bulk } = this.look;
    const upper = this.node();
    const lower = this.node();
    const glove = this.node();
    loft(scene, thicken([[-0.01, 0.045], [0.05, 0.056], [0.13, 0.064], [0.21, 0.05], [UPPER_ARM, 0.041]], bulk), paints.skin, upper);
    blob(scene, [0.086 * bulk, 0.086 * bulk, 0.086 * bulk], [0, 0, 0], paints.skin, lower);
    loft(scene, thicken([[0, 0.042], [0.06, 0.054], [0.13, 0.047], [0.2, 0.036], [FOREARM, 0.034]], bulk), paints.skin, lower);

    glove.scaling = vec(1.12, 1.12, 1.12);
    loft(scene, [[-0.075, 0.036, 0.036], [-0.07, 0.05, 0.05], [-0.01, 0.052, 0.052], [0.012, 0.05, 0.05]], paints.white, glove);
    loft(
      scene,
      [[0, 0.046, 0.046], [0.035, 0.07, 0.066], [0.09, 0.096, 0.086, 0.006], [0.15, 0.1, 0.09, 0.01], [0.2, 0.082, 0.078, 0.012], [0.232, 0.045, 0.045, 0.012], [0.243, 0.001, 0.001, 0.012]],
      paints.glove,
      glove
    );
    const thumb = blob(scene, [0.066, 0.13, 0.06], [0.03, 0.085, 0.078], paints.glove, glove);
    thumb.rotation.x = 0.2;
    return { upper, lower, glove };
  }

  buildLeg() {
    const { scene, paints } = this;
    const { bulk } = this.look;
    const thick = 0.45 + bulk * 0.55;
    const upper = this.node();
    const lower = this.node();
    const foot = this.node();
    loft(scene, thicken([[0, 0.09], [0.1, 0.098], [0.25, 0.082], [0.38, 0.06], [THIGH, 0.055]], thick), paints.skin, upper);
    loft(scene, thicken([[-0.05, 0.1], [0.05, 0.124], [0.16, 0.13], [0.27, 0.136], [0.275, 0.12]], thick), paints.trunks, upper);
    loft(scene, thicken([[0.24, 0.12], [0.243, 0.137], [0.276, 0.14], [0.28, 0.118]], thick), this.look.belt ? paints.trim : paints.white, upper);

    // The calf sits behind the shin, and the boot laces up over both
    blob(scene, [0.116 * thick, 0.12 * thick, 0.116 * thick], [0, 0, 0], paints.skin, lower);
    loft(scene, thicken([[0, 0.054], [0.1, 0.064, 0.06, 0.012], [0.22, 0.05, 0.05, 0.006], [0.34, 0.038], [SHIN, 0.037]], thick), paints.skin, lower);
    loft(scene, thicken([[0.19, 0.045], [0.193, 0.06, 0.06, 0.004], [0.3, 0.052], [0.4, 0.048], [0.45, 0.05]], thick), paints.trim, lower);
    loft(scene, thicken([[0.185, 0.045], [0.188, 0.063, 0.063, 0.004], [0.212, 0.062, 0.062, 0.004], [0.216, 0.045]], thick), paints.white, lower);

    const shoe = loft(
      scene,
      [[-0.09, 0.001, 0.001], [-0.082, 0.034, 0.034, 0.012], [-0.03, 0.054, 0.045, -0.004], [0.05, 0.046, 0.05, 0.006], [0.12, 0.034, 0.052, 0.018], [0.165, 0.022, 0.036, 0.026], [0.176, 0.001, 0.001, 0.03]],
      paints.trim,
      foot
    );
    shoe.rotation.z = -Math.PI / 2; // Built upright, so lay it flat with the toes forward
    const sole = loft(scene, [[-0.085, 0.001, 0.001], [-0.078, 0.012, 0.036], [0.05, 0.012, 0.053], [0.15, 0.012, 0.042], [0.178, 0.001, 0.001]], paints.white, foot);
    sole.rotation.z = -Math.PI / 2;
    sole.position.y = -0.048;
    return { upper, lower, foot };
  }

  meshes() {
    return this.root.getChildMeshes();
  }

  setGloves(hex) {
    this.paints.glove.diffuseColor = BABYLON.Color3.FromHexString(hex);
  }

  isPunching() {
    const busy = (name) => PUNCHES.includes(name);
    return Boolean(this.action && busy(this.action.name)) || this.waiting.some((next) => busy(next.name));
  }

  nextPunch() {
    const name = PUNCHES[this.punchCount % PUNCHES.length];
    this.punchCount += 1;
    return name;
  }

  play(name, delay) {
    this.waiting.push({ name, delay });
  }

  /** Straight back to the guard, for a new round. */
  reset() {
    this.waiting = [];
    this.action = null;
    this.pose = { ...GUARD };
  }

  startAction(name) {
    const { steps, hold } = ACTIONS[name];
    this.action = { name, hold, step: 0, elapsed: 0, from: { ...this.pose }, steps: hold ? steps : [...steps, [RECOVER_SECONDS, {}]] };
  }

  update(seconds) {
    this.time += seconds;
    for (const next of this.waiting) {
      next.delay -= seconds;
    }
    const due = this.waiting.filter((next) => next.delay <= 0);
    this.waiting = this.waiting.filter((next) => next.delay > 0);
    if (due.length > 0) {
      this.startAction(due[due.length - 1].name);
    }

    if (this.action) {
      this.advance(seconds);
    }

    const pose = { ...this.pose };
    if (!this.calm && pose.fall < 0.05) {
      // Light on their feet, with the gloves never quite still
      const bounce = Math.sin(this.time * 6.2);
      const sway = Math.sin(this.time * 2.3);
      pose.py += bounce * 0.014;
      pose.px += sway * 0.022;
      pose.lean += sway * 0.02;
      pose.ly += bounce * 0.01 + sway * 0.008;
      pose.ry += bounce * 0.012 - sway * 0.008;
      pose.lx += Math.sin(this.time * 3.1) * 0.014;
    }
    this.applyPose(pose);
  }

  advance(seconds) {
    const { action } = this;
    action.elapsed += seconds;
    while (action.step < action.steps.length) {
      const [duration, change, ease] = action.steps[action.step];
      const target = { ...GUARD, ...change };
      const t = Math.min(1, action.elapsed / duration);
      const eased = ease === "snap" ? 1 - (1 - t) ** 3 : t * t * (3 - 2 * t);
      for (const key of Object.keys(GUARD)) {
        this.pose[key] = action.from[key] + (target[key] - action.from[key]) * eased;
      }
      if (t < 1) {
        return;
      }
      action.elapsed -= duration;
      action.from = target;
      action.step += 1;
    }
    if (!action.hold) {
      this.action = null;
    }
  }

  applyPose(pose) {
    const { size } = this;
    this.root.position.x = this.baseX + pose.step * size * this.facing;
    // Knocked out: the whole body tips over backwards and rests on its back
    this.body.rotation.z = (pose.fall * Math.PI) / 2;
    this.body.position.y = pose.fall * 0.15;

    const pelvis = vec(pose.px, pose.py, 0);
    this.leaning.position.copyFrom(pelvis);
    this.leaning.rotation.z = -pose.lean;
    this.chest.rotation.y = pose.yaw;
    this.hips.rotation.y = pose.hipYaw;

    // From a point on the chest or hips to a point on the body
    const place = (x, y, z, yaw) => {
      const forward = x * Math.cos(yaw) + z * Math.sin(yaw);
      return vec(
        pelvis.x + forward * Math.cos(pose.lean) + y * Math.sin(pose.lean),
        pelvis.y - forward * Math.sin(pose.lean) + y * Math.cos(pose.lean),
        z * Math.cos(yaw) - x * Math.sin(yaw)
      );
    };

    this.head.position.copyFrom(place(0.012, 0.64, 0, pose.yaw));
    this.head.rotation = vec(0, pose.headYaw, -pose.headPitch);

    for (const [name, side] of [["lead", 1], ["rear", -1]]) {
      const arm = this.arms[name];
      const wrist = name === "lead" ? vec(pose.lx, pose.ly, pose.lz) : vec(pose.rx, pose.ry, pose.rz);
      const shoulder = place(0, 0.465, this.shoulderWidth * side, pose.yaw);
      const elbow = joint(shoulder, wrist, UPPER_ARM, FOREARM, vec(-0.25, -1, 0.45 * side));
      const inwards = vec(0.1, 0.4, -side);
      const forearm = elbow.end.subtract(elbow.middle);
      aim(arm.upper, shoulder, elbow.middle.subtract(shoulder), inwards);
      aim(arm.lower, elbow.middle, forearm, inwards);
      aim(arm.glove, elbow.end, forearm, inwards);

      const leg = this.legs[name];
      const hip = place(0, -0.03, 0.09 * side, pose.hipYaw);
      const heel = name === "rear" ? 0.05 * (1 - pose.fall) : 0;
      const ankle = vec(name === "lead" ? pose.lf : pose.rf, 0.1 + heel, 0.13 * side);
      const knee = joint(hip, ankle, THIGH, SHIN, vec(1, 0.1, name === "rear" ? -0.55 : 0.1));
      const across = vec(0, 0, 1);
      aim(leg.upper, hip, knee.middle.subtract(hip), across);
      aim(leg.lower, knee.middle, knee.end.subtract(knee.middle), across);
      leg.foot.position = vec(knee.end.x + 0.01, knee.end.y - 0.04, knee.end.z);
      leg.foot.rotation = vec(0, name === "rear" ? 0.65 : 0.2, name === "rear" ? -0.3 * (1 - pose.fall) : 0);
    }
  }

  dispose() {
    this.root.dispose(false, false);
    Object.values(this.paints).forEach((material) => material.dispose());
  }
}
