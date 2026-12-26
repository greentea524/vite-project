// The space background: a Milky Way, stars, planets and a sun, all generated.
// It is its own scene, drawn before the game from a camera that only turns, so
// everything in it stays infinitely far away.
//
// The costly noise is drawn once into textures (bake); each frame then only
// samples them, which keeps phones cool.

import * as THREE from "three";

const STAR_COUNT = 18000; // about half are discarded, see addStars
const STAR_DISTANCE = 400;
const SUN_DISTANCE = 300;
const PLANET_DISTANCE = 100;

// The plane of the Milky Way, and the direction of its bright centre within it
const GALAXY_POLE = new THREE.Vector3(0.45, 0.8, -0.4).normalize();
const GALAXY_CORE = new THREE.Vector3(-0.6, 0, -0.8)
  .projectOnPlane(GALAXY_POLE)
  .normalize();

const NOISE = /* glsl */ `
  float hash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
          mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
          mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  // Cloudy noise, 0..1 and mostly between 0.3 and 0.7. Each layer is turned,
  // or their grids would line up into visible straight edges.
  const mat3 TURN = mat3(0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64);
  float fbm(vec3 p) {
    float sum = 0.0;
    float size = 0.5;
    p = TURN * p;
    for (int i = 0; i < 6; i++) {
      sum += size * noise(p);
      p = TURN * p * 2.03 + vec3(17.1, 9.2, 5.7);
      size *= 0.5;
    }
    return sum / 0.984;
  }
`;

const GALAXY_FRAGMENT = /* glsl */ `
  uniform vec3 pole;
  uniform vec3 core;
  varying vec3 vDirection;
  ${NOISE}
  void main() {
    vec3 d = normalize(vDirection);
    float height = dot(d, pole) + (fbm(d * 3.0) - 0.5) * 0.14;
    float centre = smoothstep(-0.3, 1.0, dot(d, core));
    float width = mix(0.09, 0.2, centre * centre);
    float band = exp(-height * height / (width * width));
    float clouds = smoothstep(0.3, 0.72, fbm(d * 7.0 + 3.0));
    float lane = exp(-height * height / (width * width * 0.2));
    float dust = lane * smoothstep(0.4, 0.62, fbm(d * 8.0 + fbm(d * 4.0) * 2.0));

    vec3 glow = mix(vec3(0.42, 0.55, 0.9), vec3(1.0, 0.76, 0.52), centre * band);
    vec3 color = glow * band * (0.15 + clouds) * mix(0.035, 0.22, centre * centre);
    color *= 1.0 - 0.88 * dust;

    // Faint gas clouds, pink where hydrogen glows and blue where dust reflects
    float gas = smoothstep(0.52, 0.8, fbm(d * 2.3 + 40.0 + fbm(d * 3.0) * 1.2));
    vec3 tint = mix(vec3(0.75, 0.16, 0.32), vec3(0.12, 0.35, 0.6),
                    smoothstep(0.4, 0.6, fbm(d * 1.6 + 80.0)));
    color += tint * gas * (0.2 + clouds) * 0.06;

    color += vec3(0.0012, 0.0016, 0.003);
    // Grain hides the steps between such dark shades
    color *= 1.0 + (hash(d * 4000.0) - 0.5) * 0.12;
    gl_FragColor = vec4(color, 1.0);
  }
`;

// Each returns rgb plus how glossy the surface is (open water)
const SURFACES = {
  gasGiant: /* glsl */ `
    float y = d.y * 7.0 + (fbm(d * vec3(3.0, 9.0, 3.0)) - 0.5) * 1.1;
    float bands = fbm(vec3(y, 4.0, 1.0));
    float streaks = fbm(d * vec3(5.0, 50.0, 5.0));
    vec3 c = mix(vec3(0.42, 0.25, 0.13), vec3(0.86, 0.7, 0.47),
                 smoothstep(0.3, 0.62, bands));
    c = mix(c, vec3(0.93, 0.86, 0.72), smoothstep(0.55, 0.75, bands));
    return vec4(c * (0.75 + 0.5 * streaks), 0.0);
  `,
  ocean: /* glsl */ `
    vec3 q = d * 1.7 + 11.0;
    float land = fbm(q + fbm(q * 1.5) * 0.9);
    float isLand = smoothstep(0.53, 0.545, land);
    float dry = fbm(d * 3.0 + 60.0);
    vec3 water = mix(vec3(0.006, 0.025, 0.09), vec3(0.02, 0.12, 0.2),
                     smoothstep(0.44, 0.535, land));
    vec3 ground = mix(vec3(0.045, 0.1, 0.025), vec3(0.36, 0.25, 0.12),
                      smoothstep(0.42, 0.6, dry));
    ground *= 0.6 + 0.8 * fbm(d * 14.0);
    vec3 c = mix(water, ground, isLand);
    float ice = smoothstep(0.86, 0.9, abs(d.y) + (fbm(d * 7.0) - 0.5) * 0.25);
    c = mix(c, vec3(0.8, 0.85, 0.9), ice);
    vec3 w = d * vec3(2.6, 4.2, 2.6);
    float cloud = smoothstep(0.5, 0.72, fbm(w + fbm(w * 1.8) * 1.6));
    c = mix(c, vec3(0.88), cloud * 0.92);
    return vec4(c, (1.0 - isLand) * (1.0 - ice) * (1.0 - cloud));
  `,
  moon: /* glsl */ `
    float seas = smoothstep(0.44, 0.58, fbm(d * 1.9 + 5.0));
    float shade = mix(0.34, 0.15, seas) * (0.7 + 0.6 * fbm(d * 16.0));
    shade *= craters(d * 5.0) * craters(d * 11.0 + 3.0) * craters(d * 23.0 + 7.0);
    return vec4(vec3(1.0, 0.97, 0.92) * shade, 0.0);
  `,
  desert: /* glsl */ `
    float dark = smoothstep(0.42, 0.6, fbm(d * 2.4 + 21.0 + fbm(d * 5.0)));
    vec3 c = mix(vec3(0.52, 0.2, 0.08), vec3(0.17, 0.07, 0.04), dark);
    c *= (0.7 + 0.6 * fbm(d * 13.0)) * craters(d * 9.0);
    float ice = smoothstep(0.9, 0.93, abs(d.y) + (fbm(d * 8.0) - 0.5) * 0.15);
    return vec4(mix(c, vec3(0.85), ice), 0.0);
  `,
  iceGiant: /* glsl */ `
    float bands = fbm(vec3(d.y * 4.0 + fbm(d * 2.0) * 0.5, 2.0, 7.0));
    return vec4(mix(vec3(0.07, 0.2, 0.5), vec3(0.24, 0.5, 0.72), bands), 0.0);
  `,
};

const surfaceFragment = (body: string): string => /* glsl */ `
  varying vec2 vUv;
  ${NOISE}
  // Brightness from impact craters: dark floors inside bright rims
  float craters(vec3 p) {
    float shade = 1.0;
    vec3 cell = floor(p);
    for (int x = -1; x <= 1; x++)
    for (int y = -1; y <= 1; y++)
    for (int z = -1; z <= 1; z++) {
      vec3 c = cell + vec3(x, y, z);
      vec3 centre = c + vec3(hash(c), hash(c + 19.0), hash(c + 47.0));
      float r = distance(p, centre) / (0.12 + 0.38 * hash(c + 83.0));
      shade *= 1.0 - 0.28 * (1.0 - smoothstep(0.6, 0.9, r));
      shade *= 1.0 + 0.3 * exp(-pow((r - 1.0) * 7.0, 2.0));
    }
    return shade;
  }
  vec4 surface(vec3 d) {
    ${body}
  }
  void main() {
    float longitude = vUv.x * 6.2831853;
    float latitude = (vUv.y - 0.5) * 3.1415927;
    gl_FragColor = surface(vec3(
      cos(longitude) * cos(latitude), sin(latitude), sin(longitude) * cos(latitude)));
  }
`;

// Shared by everything drawn live: position and normal in the sky's own space,
// whose origin is the viewer
const WORLD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLocal;
  varying vec3 vPosition;
  varying vec3 vNormal2;
  void main() {
    vUv = uv;
    vLocal = position;
    vPosition = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormal2 = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPosition, 1.0);
  }
`;

const PLANET_FRAGMENT = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 sun;
  uniform vec3 air;
  varying vec2 vUv;
  varying vec3 vPosition;
  varying vec3 vNormal2;
  void main() {
    vec4 surface = texture2D(map, vUv);
    vec3 n = normalize(vNormal2);
    vec3 eye = normalize(-vPosition);
    float light = max(dot(n, sun), 0.0);
    float shine = pow(max(dot(n, normalize(sun + eye)), 0.0), 50.0) * surface.a;
    float haze = pow(1.0 - max(dot(n, eye), 0.0), 3.0);
    vec3 color = surface.rgb * (light * 1.5 + 0.002);
    color += vec3(1.0, 0.9, 0.75) * shine * light * 0.5;
    color += air * haze * smoothstep(-0.15, 0.5, dot(n, sun));
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

// The thin glow of air seen past the planet's edge
const AIR_FRAGMENT = /* glsl */ `
  uniform vec3 sun;
  uniform vec3 air;
  uniform vec3 centre;
  uniform float radius;
  uniform float thickness;
  varying vec3 vPosition;
  void main() {
    vec3 ray = normalize(vPosition);
    vec3 nearest = ray * dot(ray, centre) - centre;
    float height = (length(nearest) / radius - 1.0) / thickness;
    float glow = pow(clamp(1.0 - height, 0.0, 1.0), 3.0);
    glow *= smoothstep(-0.3, 0.6, dot(normalize(nearest), sun));
    gl_FragColor = vec4(air * glow, 1.0);
    #include <colorspace_fragment>
  }
`;

const RING_INNER = 1.35;
const RING_OUTER = 2.3;
const RING_FRAGMENT = /* glsl */ `
  uniform vec3 sun;
  uniform vec3 centre;
  uniform float radius;
  varying vec3 vLocal;
  varying vec3 vPosition;
  ${NOISE}
  void main() {
    float r = length(vLocal.xy);
    float t = (r - ${RING_INNER}) / ${(RING_OUTER - RING_INNER).toFixed(2)};
    float grooves = fbm(vec3(r * 16.0, 1.0, 2.0));
    float density = smoothstep(0.25, 0.65, grooves) * mix(0.55, 1.0, smoothstep(0.1, 0.4, t));
    density *= smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.96, 1.0, t));
    density *= 1.0 - 0.92 * smoothstep(0.66, 0.67, t) * (1.0 - smoothstep(0.71, 0.72, t));

    // The planet's shadow falls across the far side of the rings
    vec3 offset = vPosition - centre;
    float along = dot(offset, sun);
    float miss = length(offset - along * sun) / radius;
    float lit = along > 0.0 ? 1.0 : smoothstep(0.97, 1.02, miss);

    vec3 color = mix(vec3(0.5, 0.38, 0.25), vec3(0.85, 0.74, 0.58), grooves);
    gl_FragColor = vec4(color * (0.02 + 0.8 * lit), density * 0.9);
    #include <colorspace_fragment>
  }
`;

const SUN_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float disc = 1.0 - smoothstep(0.035, 0.045, r);
    float glow = 0.0022 / (r * r + 0.0015) + 0.05 * exp(-r * 5.0);
    glow *= 1.0 - smoothstep(0.5, 1.0, r);
    gl_FragColor = vec4(vec3(1.0, 0.95, 0.86) * disc * 2.0 + vec3(1.0, 0.82, 0.6) * glow, 1.0);
    #include <colorspace_fragment>
  }
`;

const STAR_VERTEX = /* glsl */ `
  uniform float pixelRatio;
  attribute float size;
  attribute vec3 tint;
  varying vec3 vTint;
  void main() {
    vTint = tint;
    gl_PointSize = size * pixelRatio;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const STAR_FRAGMENT = /* glsl */ `
  varying vec3 vTint;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vTint * pow(max(1.0 - r, 0.0), 1.5), 1.0);
    #include <colorspace_fragment>
  }
`;

interface PlanetSpec {
  surface: keyof typeof SURFACES;
  /** Degrees right of, and above, the view the game starts with */
  azimuth: number;
  elevation: number;
  /** Apparent radius in degrees */
  size: number;
  tilt: number;
  spin: number;
  air?: { color: number; strength: number };
  rings?: boolean;
}

const PLANETS: PlanetSpec[] = [
  {
    surface: "gasGiant",
    azimuth: 9,
    elevation: 11,
    size: 6,
    tilt: 24,
    spin: 0.012,
    air: { color: 0xffd9a0, strength: 0.12 },
    rings: true,
  },
  {
    surface: "ocean",
    azimuth: -58,
    elevation: 7,
    size: 11,
    tilt: -20,
    spin: 0.006,
    air: { color: 0x4d9dff, strength: 0.7 },
  },
  { surface: "moon", azimuth: -39, elevation: 17, size: 2.2, tilt: 5, spin: 0.002 },
  {
    surface: "desert",
    azimuth: 158,
    elevation: 9,
    size: 5,
    tilt: 25,
    spin: 0.008,
    air: { color: 0xffa070, strength: 0.15 },
  },
  {
    surface: "iceGiant",
    azimuth: 88,
    elevation: 22,
    size: 3.5,
    tilt: 60,
    spin: 0.01,
    air: { color: 0x8fd0ff, strength: 0.3 },
  },
];

export class SpaceSky {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 1, 1000);
  private readonly galaxy = new THREE.WebGLCubeRenderTarget(1024, {
    colorSpace: THREE.SRGBColorSpace,
  });
  private readonly surfaces: { target: THREE.WebGLRenderTarget; body: string }[] = [];
  private readonly spinning: { mesh: THREE.Mesh; speed: number }[] = [];
  private readonly sun: THREE.Vector3;
  private readonly starPixelRatio = { value: 1 };

  /** `sun` points towards the light that shines on the game itself. */
  constructor(sun: THREE.Vector3) {
    this.sun = sun.clone().normalize();
    this.scene.background = this.galaxy.texture;
    this.addStars();
    this.addSun();
    for (const planet of PLANETS) this.addPlanet(planet);
  }

  /** Draws the textures; needed once, and again if the GPU drops them. */
  bake(renderer: THREE.WebGLRenderer): void {
    const galaxyMaterial = new THREE.ShaderMaterial({
      uniforms: { pole: { value: GALAXY_POLE }, core: { value: GALAXY_CORE } },
      vertexShader: /* glsl */ `
        varying vec3 vDirection;
        void main() {
          vDirection = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: GALAXY_FRAGMENT,
      side: THREE.BackSide,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), galaxyMaterial);
    const boxScene = new THREE.Scene().add(box);
    new THREE.CubeCamera(0.1, 20, this.galaxy).update(renderer, boxScene);
    box.geometry.dispose();
    galaxyMaterial.dispose();

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    const quadScene = new THREE.Scene().add(quad);
    const quadCamera = new THREE.Camera();
    for (const { target, body } of this.surfaces) {
      const material = new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.0, 1.0);
          }
        `,
        fragmentShader: surfaceFragment(body),
        blending: THREE.NoBlending, // alpha carries the gloss
      });
      quad.material = material;
      renderer.setRenderTarget(target);
      renderer.render(quadScene, quadCamera);
      material.dispose();
    }
    renderer.setRenderTarget(null);
    quad.geometry.dispose();
  }

  /** Draws the sky as `viewer` sees it, leaving depth clear for the game. */
  render(
    renderer: THREE.WebGLRenderer,
    viewer: THREE.PerspectiveCamera,
    dt: number,
  ): void {
    for (const { mesh, speed } of this.spinning) mesh.rotateY(speed * dt);
    this.starPixelRatio.value = renderer.getPixelRatio();
    this.camera.quaternion.copy(viewer.quaternion);
    this.camera.fov = viewer.fov;
    this.camera.aspect = viewer.aspect;
    this.camera.updateProjectionMatrix();
    renderer.render(this.scene, this.camera);
    renderer.clearDepth();
  }

  private addStars(): void {
    // Seeded, so the constellations are the same in every game
    let seed = 20260;
    const random = (): number => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const positions: number[] = [];
    const tints: number[] = [];
    const sizes: number[] = [];
    const direction = new THREE.Vector3();
    const color = new THREE.Color();
    for (let i = 0; i < STAR_COUNT; i++) {
      direction.set(random() - 0.5, random() - 0.5, random() - 0.5);
      // Keep only the ball inside the cube, for an even spread
      if (direction.lengthSq() > 0.25 || direction.lengthSq() < 0.001) continue;
      direction.normalize();
      // Half of them crowd towards the Milky Way
      if (random() < 0.5) {
        const height = direction.dot(GALAXY_POLE);
        direction.addScaledVector(GALAXY_POLE, -height * 0.8).normalize();
      }
      positions.push(...direction.multiplyScalar(STAR_DISTANCE).toArray());

      // Many faint stars, very few bright ones
      const brightness = Math.pow(random(), 12);
      sizes.push(1.5 + brightness * 4);
      // From orange through white to blue, as real stars run
      const heat = random();
      if (heat < 0.3) color.setRGB(1, 0.68 + heat * 0.6, 0.42 + heat * 1.2);
      else if (heat < 0.7) color.setRGB(1, 0.96, 0.9);
      else color.setRGB(0.66, 0.79, 1);
      color.multiplyScalar(0.12 + random() * 0.35 + brightness * 1.4);
      tints.push(color.r, color.g, color.b);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("tint", new THREE.Float32BufferAttribute(tints, 3));
    geometry.setAttribute("size", new THREE.Float32BufferAttribute(sizes, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: { pixelRatio: this.starPixelRatio },
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.scene.add(new THREE.Points(geometry, material));
  }

  private addSun(): void {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(SUN_DISTANCE, SUN_DISTANCE),
      new THREE.ShaderMaterial({
        vertexShader: WORLD_VERTEX,
        fragmentShader: SUN_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    mesh.position.copy(this.sun).multiplyScalar(SUN_DISTANCE);
    mesh.lookAt(0, 0, 0);
    this.scene.add(mesh);
  }

  private addPlanet(spec: PlanetSpec): void {
    const { degToRad } = THREE.MathUtils;
    const radius = PLANET_DISTANCE * Math.sin(degToRad(spec.size));
    const centre = new THREE.Vector3(0, 0, -PLANET_DISTANCE).applyEuler(
      new THREE.Euler(degToRad(spec.elevation), degToRad(-spec.azimuth), 0, "YXZ"),
    );
    const air = new THREE.Color(spec.air?.color ?? 0).multiplyScalar(
      spec.air?.strength ?? 0,
    );
    const uniforms = {
      sun: { value: this.sun },
      air: { value: air },
      centre: { value: centre },
      radius: { value: radius },
    };

    const width = spec.size > 4 ? 2048 : 1024;
    const target = new THREE.WebGLRenderTarget(width, width / 2, {
      colorSpace: THREE.SRGBColorSpace,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      wrapS: THREE.RepeatWrapping,
      anisotropy: 4,
    });
    this.surfaces.push({ target, body: SURFACES[spec.surface] });

    const sphere = new THREE.SphereGeometry(1, 96, 64);
    const planet = new THREE.Mesh(
      sphere,
      new THREE.ShaderMaterial({
        uniforms: { ...uniforms, map: { value: target.texture } },
        vertexShader: WORLD_VERTEX,
        fragmentShader: PLANET_FRAGMENT,
      }),
    );
    planet.position.copy(centre);
    planet.scale.setScalar(radius);
    planet.rotation.set(degToRad(14), 0, degToRad(spec.tilt));
    this.scene.add(planet);
    this.spinning.push({ mesh: planet, speed: spec.spin });

    if (spec.air) {
      const thickness = 0.05;
      const halo = new THREE.Mesh(
        sphere,
        new THREE.ShaderMaterial({
          uniforms: { ...uniforms, thickness: { value: thickness } },
          vertexShader: WORLD_VERTEX,
          fragmentShader: AIR_FRAGMENT,
          side: THREE.BackSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      halo.position.copy(centre);
      halo.scale.setScalar(radius * (1 + thickness * 1.2));
      this.scene.add(halo);
    }

    if (spec.rings) {
      const rings = new THREE.Mesh(
        new THREE.RingGeometry(RING_INNER, RING_OUTER, 160),
        new THREE.ShaderMaterial({
          uniforms,
          vertexShader: WORLD_VERTEX,
          fragmentShader: RING_FRAGMENT,
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
        }),
      );
      rings.position.copy(centre);
      rings.scale.setScalar(radius);
      // Lie in the planet's equator
      rings.quaternion.copy(planet.quaternion);
      rings.rotateX(Math.PI / 2);
      this.scene.add(rings);
    }
  }
}
