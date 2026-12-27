// Draws the game in 3D. It only ever reads the rules' state.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  FRUIT_TILE,
  HEIGHT,
  CAVE,
  STEP,
  WIDTH,
  type Direction,
  type Maze,
} from "./maze";
import {
  position,
  type Bat,
  type Hunter,
  type Mover,
  type LumibugGame,
} from "./rules";
import { toWorld, wallOutlines, type Point } from "./walls";

const WALL_HEIGHT = 0.5;
const DAZED_COLOR = new THREE.Color(0xb9cdf5);
const GLOW_COLOR = new THREE.Color(0xe4ff57);
const FLASH_COLOR = new THREE.Color(0xf2f4ff);
// How strongly the firefly lights up the walls near it
const LIGHT = 5;
// Seconds before the end at which dazed bats start to flash
const FLASH_SECONDS = 2;

const BAT_COLORS: Record<Hunter, THREE.Color> = {
  chaser: new THREE.Color(0xff3355),
  ambusher: new THREE.Color(0xa45cff),
  flanker: new THREE.Color(0xff8a1f),
  shy: new THREE.Color(0x2f9bff),
};

/** Each level glows in the next colour. */
const LEVEL_COLORS = [0x18b56a, 0x8a4dff, 0x0fa9c4, 0xe0558f, 0xc98a1a, 0x4d74ff];

// Up from the horizon: high enough to read the maze, low enough to look 3D
const CAMERA_ANGLE = THREE.MathUtils.degToRad(66);
// Upright phones have height to spare, and a higher view fills it
const UPRIGHT_CAMERA_ANGLE = THREE.MathUtils.degToRad(80);
// Characters lean back so their faces can be seen from up there
const LEAN = -0.75;

const FACING: Record<Direction, number> = {
  right: 0,
  up: Math.PI / 2,
  left: Math.PI,
  down: -Math.PI / 2,
};

const PARTICLES = 160;

interface BatModel {
  root: THREE.Group;
  figure: THREE.Group;
  skin: THREE.MeshStandardMaterial;
  wings: THREE.Object3D[];
  pupils: THREE.Object3D[];
  eyes: THREE.Group;
  /** Crossed-out eyes, for when it is dazed */
  crosses: THREE.Group;
  glow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
}

export class LumibugView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(24, 1, 1, 300);
  private readonly glowTexture = makeGlowTexture();

  private maze: Maze | null = null;
  private level = 0;
  private world = new THREE.Group();
  private rims: THREE.MeshBasicMaterial | null = null;
  private rimColor = new THREE.Color();
  private sparks: { mesh: THREE.InstancedMesh; keys: number[]; left: number } | null = null;
  private flowers: { key: number; mesh: THREE.Group }[] = [];

  private readonly player = new THREE.Group();
  private readonly wings: THREE.Object3D[] = [];
  private readonly tail = new THREE.MeshBasicMaterial({ color: GLOW_COLOR });
  private readonly tailGlow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly playerLight = new THREE.PointLight(GLOW_COLOR, LIGHT, 8, 1.5);
  private playerAngle = Math.PI;

  private readonly bats = new Map<Hunter, BatModel>();
  private readonly fruits: THREE.Group[];

  private readonly particles: THREE.Points;
  private readonly particleState = Array.from({ length: PARTICLES }, () => ({
    velocity: new THREE.Vector3(),
    color: new THREE.Color(),
    life: 0,
  }));
  private nextParticle = 0;
  private shake = 0;

  constructor(
    private readonly container: HTMLElement,
    private readonly calm: boolean,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x05060f);
    container.appendChild(this.renderer.domElement);

    this.scene.add(this.world);
    this.scene.add(new THREE.HemisphereLight(0xcfd8ff, 0x20204a, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 2);
    key.position.set(-6, 14, 9);
    this.scene.add(key);

    this.tailGlow = this.buildPlayer();
    for (const hunter of Object.keys(BAT_COLORS) as Hunter[]) {
      const model = this.buildBat(BAT_COLORS[hunter]);
      this.bats.set(hunter, model);
      this.scene.add(model.root);
    }
    this.fruits = buildFruits();
    for (const fruit of this.fruits) {
      const { x, z } = toWorld(FRUIT_TILE.x, FRUIT_TILE.y);
      fruit.position.set(x, 0.55, z);
      this.scene.add(fruit);
    }
    this.particles = this.buildParticles();
    this.scene.add(this.particles);

    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  /** Where a tile appears, in pixels from the container's top left. */
  project(x: number, y: number): { left: number; top: number } {
    const at = toWorld(x, y);
    const point = new THREE.Vector3(at.x, 0.5, at.z).project(this.camera);
    return {
      left: ((point.x + 1) / 2) * this.container.clientWidth,
      top: ((1 - point.y) / 2) * this.container.clientHeight,
    };
  }

  burst(x: number, y: number, color: THREE.ColorRepresentation, count: number): void {
    const at = toWorld(x, y);
    const positions = this.particles.geometry.attributes.position;
    for (let i = 0; i < count; i++) {
      const index = this.nextParticle++ % PARTICLES;
      const particle = this.particleState[index];
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 3.5;
      particle.velocity.set(
        Math.cos(angle) * speed,
        1 + Math.random() * 3,
        Math.sin(angle) * speed,
      );
      particle.color.set(color);
      particle.life = 0.5 + Math.random() * 0.4;
      positions.setXYZ(index, at.x, 0.5, at.z);
    }
  }

  jolt(): void {
    if (!this.calm) this.shake = 0.5;
  }

  render(game: LumibugGame, dt: number, time: number): void {
    if (this.maze !== game.maze || this.level !== game.level) this.buildWorld(game);
    this.drawSparks(game, time);
    this.drawPlayer(game, time, dt);
    for (const [hunter, model] of this.bats) {
      const bat = game.bats.find((g) => g.hunter === hunter);
      const hidden = game.phase === "dying" && game.phaseTime > 0.35;
      model.root.visible = !!bat && !hidden && game.phase !== "cleared";
      if (bat) this.drawBat(model, bat, game, time);
    }
    this.fruits.forEach((fruit, kind) => {
      fruit.visible = game.fruit?.kind === kind;
      fruit.position.y = 0.55 + Math.sin(time * 3) * 0.08;
    });
    this.drawParticles(dt);

    const flash = game.phase === "cleared" && Math.floor(game.phaseTime / 0.25) % 2 === 1;
    this.rims?.color.copy(flash && !this.calm ? FLASH_COLOR : this.rimColor);

    this.shake = Math.max(0, this.shake - dt);
    this.placeCamera();
    this.renderer.render(this.scene, this.camera);
  }

  private resize(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.fitCamera();
  }

  private readonly cameraHome = new THREE.Vector3();
  private readonly cameraTarget = new THREE.Vector3();

  /** As close as the camera can get with the whole maze in view. */
  private fitCamera(): void {
    const angle = this.camera.aspect < 0.85 ? UPRIGHT_CAMERA_ANGLE : CAMERA_ANGLE;
    const back = new THREE.Vector3(0, Math.sin(angle), Math.cos(angle));
    const halfWidth = WIDTH / 2 - 0.2;
    const halfDepth = HEIGHT / 2 - 0.2;
    const corners = [-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) => new THREE.Vector3(sx * halfWidth, 0, sz * halfDepth)),
    );
    const point = new THREE.Vector3();
    let shift = 0;
    let distance = 40;
    // Perspective makes the near edge larger, so centring takes a few rounds
    for (let i = 0; i < 12; i++) {
      this.cameraTarget.set(0, 0, shift);
      this.cameraHome.copy(back).multiplyScalar(distance).add(this.cameraTarget);
      this.camera.position.copy(this.cameraHome);
      this.camera.lookAt(this.cameraTarget);
      this.camera.updateMatrixWorld();
      let widest = 0;
      let top = -Infinity;
      let bottom = Infinity;
      for (const corner of corners) {
        point.copy(corner).project(this.camera);
        widest = Math.max(widest, Math.abs(point.x));
        top = Math.max(top, point.y);
        bottom = Math.min(bottom, point.y);
      }
      shift -= ((top + bottom) / 2) * distance * 0.3;
      distance *= Math.max(widest, (top - bottom) / 2) / 0.97;
    }
  }

  private placeCamera(): void {
    this.camera.position.copy(this.cameraHome);
    if (this.shake > 0) {
      this.camera.position.x += Math.sin(this.shake * 70) * this.shake * 0.5;
      this.camera.position.z += Math.cos(this.shake * 55) * this.shake * 0.4;
    }
  }

  // --- The maze -----------------------------------------------------------

  private buildWorld(game: LumibugGame): void {
    this.maze = game.maze;
    this.level = game.level;
    this.world.traverse((object) => {
      if (object instanceof THREE.InstancedMesh) object.dispose();
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      const material = object.material as THREE.MeshBasicMaterial;
      if (material.map !== this.glowTexture) material.map?.dispose();
      material.dispose();
    });
    this.scene.remove(this.world);
    this.world = new THREE.Group();
    this.scene.add(this.world);

    const color = new THREE.Color(LEVEL_COLORS[(game.level - 1) % LEVEL_COLORS.length]);
    const outlines = wallOutlines(game.maze);
    this.world.add(this.buildFloor(outlines, color));

    const blocks = outlines.map((outline) => {
      const shape = new THREE.Shape(outline.map(({ x, z }) => new THREE.Vector2(x, -z)));
      return new THREE.ExtrudeGeometry(shape, {
        depth: WALL_HEIGHT,
        bevelEnabled: false,
      }).rotateX(-Math.PI / 2);
    });
    this.world.add(
      new THREE.Mesh(
        mergeGeometries(blocks),
        new THREE.MeshStandardMaterial({
          color: color.clone().multiplyScalar(0.16),
          emissive: color,
          emissiveIntensity: 0.07,
          roughness: 0.35,
          metalness: 0.2,
        }),
      ),
    );

    // A neon tube round the top of every wall
    const tubes = outlines.map((outline) => {
      const curve = new THREE.CatmullRomCurve3(
        outline.map(({ x, z }) => new THREE.Vector3(x, WALL_HEIGHT, z)),
        true,
        "centripetal",
      );
      curve.arcLengthDivisions = outline.length * 12;
      return new THREE.TubeGeometry(
        curve,
        Math.ceil(curve.getLength() * 8),
        0.055,
        6,
        true,
      );
    });
    this.rimColor = color.clone().lerp(new THREE.Color(0xffffff), 0.28);
    this.rims = new THREE.MeshBasicMaterial({ color: this.rimColor });
    this.world.add(new THREE.Mesh(mergeGeometries(tubes), this.rims));

    const doorAt = toWorld(CAVE.x, CAVE.y - 1);
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.44, 0.12, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xe9d5ff }),
    );
    door.position.set(doorAt.x, 0.3, doorAt.z);
    this.world.add(door);

    const keys = [...game.maze.tiles(".")].map(({ x, y }) => y * WIDTH + x);
    const sparks = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.14),
      new THREE.MeshBasicMaterial({ color: 0xfff0a8 }),
      keys.length,
    );
    this.world.add(sparks);
    this.sparks = { mesh: sparks, keys, left: -1 };

    this.flowers = game.maze.tiles("o").map(({ x, y }) => {
      const at = toWorld(x, y);
      const mesh = buildFlower();
      mesh.position.set(at.x, 0.35, at.z);
      mesh.add(this.buildGlow(0xff7ac8, 2.4, 0.7));
      this.world.add(mesh);
      return { key: y * WIDTH + x, mesh };
    });
  }

  /** The floor carries the light that the neon walls throw onto it. */
  private buildFloor(outlines: Point[][], color: THREE.Color): THREE.Mesh {
    const margin = 1.5;
    const scale = 48;
    const width = WIDTH + margin * 2;
    const depth = HEIGHT + margin * 2;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = depth * scale;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#05060f";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0a0c1c";
    ctx.fillRect(
      (margin + 0.3) * scale,
      (margin + 0.3) * scale,
      (WIDTH - 0.6) * scale,
      (HEIGHT - 0.6) * scale,
    );

    const css = `#${color.getHexString()}`;
    ctx.strokeStyle = css;
    ctx.shadowColor = css;
    ctx.lineWidth = 0.1 * scale;
    for (const [blur, alpha] of [
      [0.9, 0.5],
      [0.3, 0.6],
    ]) {
      ctx.shadowBlur = blur * scale;
      ctx.globalAlpha = alpha;
      for (const outline of outlines) {
        ctx.beginPath();
        for (const { x, z } of outline) {
          ctx.lineTo((x + width / 2) * scale, (z + depth / 2) * scale);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshBasicMaterial({ map: texture }),
    );
    floor.rotation.x = -Math.PI / 2;
    return floor;
  }

  /** A pool of light lying on the floor. */
  private buildGlow(
    color: THREE.ColorRepresentation,
    size: number,
    opacity: number,
  ): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: this.glowTexture,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = -0.28;
    return glow;
  }

  private drawSparks(game: LumibugGame, time: number): void {
    if (this.sparks && this.sparks.left !== game.sparks.size) {
      const { mesh, keys } = this.sparks;
      const matrix = new THREE.Matrix4();
      keys.forEach((key, i) => {
        const { x, z } = toWorld(key % WIDTH, Math.floor(key / WIDTH));
        const size = game.sparks.has(key) ? 1 : 0;
        matrix.makeScale(size, size, size).setPosition(x, 0.3, z);
        mesh.setMatrixAt(i, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      this.sparks.left = game.sparks.size;
    }
    for (const { key, mesh } of this.flowers) {
      mesh.visible = game.flowers.has(key);
      mesh.scale.setScalar(1 + Math.sin(time * 4) * 0.1);
      mesh.rotation.y = time * 0.7;
    }
  }

  // --- The characters -------------------------------------------------------

  /** A firefly, facing +x; returns the light it casts on the floor. */
  private buildPlayer(): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
    const shell = new THREE.MeshStandardMaterial({
      color: 0xff7038,
      emissive: 0xff5a1f,
      emissiveIntensity: 0.25,
      roughness: 0.3,
    });
    const dark = new THREE.MeshStandardMaterial({ color: 0x4a3f7a, roughness: 0.5 });
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const black = new THREE.MeshBasicMaterial({ color: 0x0c0c18 });
    const gauze = new THREE.MeshBasicMaterial({
      color: 0xd9f3ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ball = (
      material: THREE.Material,
      radius: number,
      at: [number, number, number],
      scale: [number, number, number] = [1, 1, 1],
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 18), material);
      mesh.position.set(...at);
      mesh.scale.set(...scale);
      this.player.add(mesh);
      return mesh;
    };

    ball(this.tail, 0.34, [-0.38, 0, 0], [1.15, 0.9, 0.95]);
    ball(shell, 0.31, [0.02, 0.06, 0], [1.1, 1, 1.05]);
    ball(dark, 0.27, [0.38, 0.06, 0]);
    for (const side of [-1, 1]) {
      ball(white, 0.13, [0.47, 0.22, side * 0.15]);
      ball(black, 0.075, [0.53, 0.3, side * 0.15]);
      const feeler = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.5, 0.2, side * 0.07),
        new THREE.Vector3(0.7, 0.36, side * 0.14),
        new THREE.Vector3(0.8, 0.34, side * 0.27),
      ]);
      this.player.add(new THREE.Mesh(new THREE.TubeGeometry(feeler, 8, 0.025, 6), dark));

      const wing = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), gauze);
      wing.scale.set(1.35, 0.62, 1);
      wing.rotation.x = -Math.PI / 2;
      wing.position.set(-0.3, 0, side * 0.2);
      const hinge = new THREE.Group();
      hinge.position.set(0.05, 0.34, side * 0.1);
      hinge.rotation.y = side * 0.5;
      hinge.add(wing);
      this.wings.push(hinge);
      this.player.add(hinge);
    }

    this.playerLight.position.set(-0.2, 1.1, 0);
    const glow = this.buildGlow(GLOW_COLOR, 3.4, 0.45);
    glow.position.set(-0.3, -0.4, 0);
    this.player.add(this.playerLight, glow);
    this.scene.add(this.player);
    return glow;
  }

  private drawPlayer(game: LumibugGame, time: number, dt: number): void {
    const { player, phase } = game;
    this.place(this.player, player, 0.45);
    const turn = wrapAngle(FACING[player.dir] - this.playerAngle);
    this.playerAngle += turn * Math.min(1, dt * 22);
    this.player.rotation.y = this.playerAngle;
    this.wings.forEach((wing, i) => {
      const side = i === 0 ? -1 : 1;
      wing.rotation.x = side * (Math.sin(time * 38) * 0.35 - 0.25);
    });

    // Brighter while the bats are dazed, and out when caught
    let light = 0.85 + Math.sin(time * 5) * 0.15;
    if (game.daze > 0) light = 1.5 + Math.sin(time * 12) * 0.25;
    if (phase === "dying") {
      const t = THREE.MathUtils.clamp(game.phaseTime / 1.3, 0, 1);
      light *= 1 - t;
      this.player.rotation.y += t * t * 14;
      this.player.scale.multiplyScalar(Math.max(0.001, 1 - t ** 3));
    }
    this.tail.color.copy(GLOW_COLOR).multiplyScalar(0.25 + Math.min(1, light) * 0.75);
    this.tailGlow.material.opacity = 0.45 * light;
    this.playerLight.intensity = phase === "over" ? 0 : LIGHT * light;
    this.player.visible = phase !== "over";
  }

  private buildBat(color: THREE.Color): BatModel {
    const root = new THREE.Group();
    const figure = new THREE.Group();
    figure.rotation.x = LEAN;
    root.add(figure);
    const skin = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.3,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const white = new THREE.MeshBasicMaterial({ color: 0xfff6d8 });
    const black = new THREE.MeshBasicMaterial({ color: 0x14101f });
    const add = (
      parent: THREE.Object3D,
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      at: [number, number, number],
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...at);
      parent.add(mesh);
      return mesh;
    };

    add(figure, new THREE.SphereGeometry(0.4, 28, 20), skin, [0, 0, 0]);
    const eyes = new THREE.Group();
    const crosses = new THREE.Group();
    figure.add(eyes, crosses);
    const pupils: THREE.Object3D[] = [];
    const wings: THREE.Object3D[] = [];
    // Out from the shoulder to the tip, then back along a scalloped edge
    const outline = new THREE.Shape()
      .moveTo(0, 0.16)
      .quadraticCurveTo(0.22, 0.42, 0.52, 0.34)
      .quadraticCurveTo(0.5, 0.1, 0.52, -0.14)
      .quadraticCurveTo(0.4, -0.02, 0.32, -0.2)
      .quadraticCurveTo(0.2, -0.06, 0.1, -0.22)
      .lineTo(0, -0.14);
    for (const side of [-1, 1]) {
      const ear = add(figure, new THREE.ConeGeometry(0.15, 0.36, 14), skin, [
        side * 0.23,
        0.42,
        0,
      ]);
      ear.rotation.z = -side * 0.35;

      const eye = add(eyes, new THREE.SphereGeometry(0.14, 18, 14), white, [
        side * 0.17,
        0.08,
        0.31,
      ]);
      eye.scale.z = 0.6;
      pupils.push(add(eye, new THREE.SphereGeometry(0.075, 14, 10), black, [0, 0, 0.1]));

      const fang = add(figure, new THREE.ConeGeometry(0.045, 0.14, 8), white, [
        side * 0.09,
        -0.17,
        0.36,
      ]);
      fang.rotation.x = Math.PI;

      for (const tilt of [-1, 1]) {
        const bar = add(crosses, new THREE.BoxGeometry(0.21, 0.05, 0.04), black, [
          side * 0.17,
          0.08,
          0.38,
        ]);
        bar.rotation.z = (tilt * Math.PI) / 4;
      }

      const wing = new THREE.Group();
      wing.position.set(side * 0.3, 0.02, -0.05);
      const sheet = add(wing, new THREE.ShapeGeometry(outline), skin, [0, 0, 0]);
      sheet.scale.x = side;
      wings.push(wing);
      figure.add(wing);
    }
    const glow = this.buildGlow(color, 2.6, 0.5);
    root.add(glow);
    return { root, figure, skin, wings, pupils, eyes, crosses, glow };
  }

  private drawBat(model: BatModel, bat: Bat, game: LumibugGame, time: number): void {
    const beat = time + BAT_PHASE[bat.hunter];
    this.place(model.root, bat, 0.32);
    const homing = bat.state === "homing";
    const flap = Math.sin(beat * (homing ? 32 : 15));
    model.figure.position.y = 0.32 - flap * 0.05;
    model.figure.scale.setScalar(homing ? 0.55 : 1);
    model.wings.forEach((wing, i) => {
      wing.rotation.y = (i === 0 ? -1 : 1) * (0.35 + flap * 0.6);
    });
    model.glow.visible = !homing;

    const limp = bat.dazed || homing;
    model.eyes.visible = !limp;
    model.crosses.visible = limp;
    const ending = game.daze < FLASH_SECONDS && Math.floor(game.daze / 0.2) % 2 === 1;
    const color = limp && !(bat.dazed && ending) ? DAZED_COLOR : BAT_COLORS[bat.hunter];
    model.skin.color.copy(color);
    model.skin.emissive.copy(color);
    model.skin.emissiveIntensity = limp ? 0.12 : 0.3;
    model.glow.material.color.copy(color);
    model.figure.rotation.z = limp ? Math.sin(beat * 6) * 0.25 : 0;

    const look = STEP[bat.dir];
    for (const pupil of model.pupils) {
      pupil.position.set(look.x * 0.06, -look.y * 0.06, 0.1);
    }
  }

  /** Puts a character on the floor, slipping away at the ends of the tunnel. */
  private place(object: THREE.Object3D, mover: Mover, height: number): void {
    const at = position(mover);
    if (at.x < -0.5) at.x += WIDTH;
    if (at.x > WIDTH - 0.5) at.x -= WIDTH;
    const { x, z } = toWorld(at.x, at.y);
    object.position.set(x, height, z);
    const fromEdge = Math.min(at.x + 0.5, WIDTH - 0.5 - at.x);
    object.scale.setScalar(THREE.MathUtils.clamp(fromEdge * 2, 0.001, 1));
  }

  // --- Sparks ---------------------------------------------------------------

  private buildParticles(): THREE.Points {
    const geometry = new THREE.BufferGeometry();
    for (const name of ["position", "color"]) {
      geometry.setAttribute(
        name,
        new THREE.BufferAttribute(new Float32Array(PARTICLES * 3), 3),
      );
    }
    const points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: 0.5,
        map: this.glowTexture,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    points.frustumCulled = false;
    return points;
  }

  private drawParticles(dt: number): void {
    const { position: positions, color: colors } = this.particles.geometry.attributes;
    this.particleState.forEach((particle, i) => {
      particle.life = Math.max(0, particle.life - dt);
      particle.velocity.y -= 9 * dt;
      positions.setXYZ(
        i,
        positions.getX(i) + particle.velocity.x * dt,
        Math.max(0.05, positions.getY(i) + particle.velocity.y * dt),
        positions.getZ(i) + particle.velocity.z * dt,
      );
      const bright = Math.min(1, particle.life * 2.5);
      const { r, g, b } = particle.color;
      colors.setXYZ(i, r * bright, g * bright, b * bright);
    });
    positions.needsUpdate = true;
    colors.needsUpdate = true;
  }
}

// Keeps the bats from flapping in step
const BAT_PHASE: Record<Hunter, number> = {
  chaser: 0,
  ambusher: 1.7,
  flanker: 3.1,
  shy: 4.6,
};

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function makeGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.35, "rgba(255,255,255,0.38)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

/** What dazes the bats: petals round a glowing heart. */
function buildFlower(): THREE.Group {
  const flower = new THREE.Group();
  const petal = new THREE.MeshBasicMaterial({ color: 0xff8fd2 });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), petal);
    mesh.scale.set(1.25, 0.5, 0.8);
    mesh.position.set(Math.cos(angle) * 0.25, 0, Math.sin(angle) * 0.25);
    mesh.rotation.y = -angle;
    flower.add(mesh);
  }
  const heart = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff6b0 }),
  );
  heart.position.y = 0.06;
  flower.add(heart);
  return flower;
}

/** Strawberry, blueberry, orange, apple and melon, in the order of FRUITS. */
function buildFruits(): THREE.Group[] {
  const shiny = (color: number): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.25,
      roughness: 0.3,
    });
  const ball = (
    color: number,
    radius: number,
    at: [number, number, number],
    scale: [number, number, number] = [1, 1, 1],
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 16), shiny(color));
    mesh.position.set(...at);
    mesh.scale.set(...scale);
    return mesh;
  };
  const stem = (from: [number, number], to: [number, number]): THREE.Mesh => {
    const line = new THREE.LineCurve3(
      new THREE.Vector3(...from, 0),
      new THREE.Vector3(...to, 0),
    );
    return new THREE.Mesh(new THREE.TubeGeometry(line, 1, 0.035, 6), shiny(0x5fae3a));
  };
  const leaf = (x: number, y: number): THREE.Mesh =>
    ball(0x4fc04a, 0.15, [x, y, 0], [1, 0.45, 0.3]);

  const models: THREE.Object3D[][] = [
    [
      ball(0xff2f4f, 0.36, [0, -0.02, 0], [0.9, 1.15, 0.9]),
      leaf(-0.14, 0.38),
      leaf(0.14, 0.38),
    ],
    [
      ball(0x4a6bff, 0.24, [-0.19, -0.12, 0]),
      ball(0x3f5cf0, 0.24, [0.2, -0.1, 0.05]),
      ball(0x5a7aff, 0.24, [0, 0.2, 0]),
      leaf(0.16, 0.44),
    ],
    [ball(0xff9020, 0.38, [0, 0, 0]), stem([0, 0.3], [0, 0.48]), leaf(0.14, 0.45)],
    [ball(0xe3202c, 0.37, [0, 0, 0], [1.08, 0.95, 1]), stem([0, 0.3], [0.06, 0.52]), leaf(0.2, 0.46)],
    [
      ball(0x57c84d, 0.4, [0, 0, 0]),
      ball(0x2f8f35, 0.405, [0, 0, 0], [0.55, 1, 1.005]),
      stem([0, 0.35], [0, 0.52]),
    ],
  ];
  return models.map((parts) => {
    const fruit = new THREE.Group();
    fruit.add(...parts);
    fruit.rotation.x = LEAN;
    return fruit;
  });
}
