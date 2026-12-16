/** Lumiere du jour, lueurs des batiments, pluie, neige, brume... Tout est dessine par-dessus la scene, sous l'interface. */
import * as THREE from 'three';
import type { Ambient, Weather } from './climate.ts';

interface Fall {
  /** Particules pour un ecran de DS. */
  count: number; speed: [number, number]; size: [number, number]; color: number; alpha: number; sway?: number;
  /** Scintille (lucioles). */
  blink?: boolean;
  haze?: [color: number, alpha: number];
  /** Assombrit la scene. */
  dim?: number;
}
const FALLS: Partial<Record<Weather | Ambient, Fall>> = {
  soleil: { count: 0, speed: [0, 0], size: [1, 1], color: 0, alpha: 0, haze: [0xffe08a, 0.1] },
  pluie: { count: 130, speed: [-60, 400], size: [1, 8], color: 0xcfe4ff, alpha: 0.5, dim: 0.86 },
  orage: { count: 220, speed: [-140, 540], size: [1, 10], color: 0xcfe4ff, alpha: 0.55, dim: 0.68 },
  neige: { count: 90, speed: [-12, 30], size: [2, 2], color: 0xffffff, alpha: 0.9, sway: 9, dim: 0.84 },
  blizzard: { count: 260, speed: [-190, 110], size: [2, 2], color: 0xffffff, alpha: 0.9, sway: 5, dim: 0.76, haze: [0xdfe9f5, 0.22] },
  sable: { count: 170, speed: [250, 36], size: [3, 1], color: 0xe6c487, alpha: 0.75, dim: 0.95, haze: [0xd8b070, 0.24] },
  cendres: { count: 80, speed: [-8, 20], size: [2, 2], color: 0x8b8180, alpha: 0.85, sway: 7, dim: 0.85, haze: [0x6d5a58, 0.12] },
  brume: { count: 0, speed: [0, 0], size: [1, 1], color: 0, alpha: 0, haze: [0xe6edf2, 0.5] },
  petales: { count: 16, speed: [14, 20], size: [3, 2], color: 0xffb3d1, alpha: 0.9, sway: 14 },
  feuilles: { count: 16, speed: [18, 22], size: [3, 2], color: 0xd9772b, alpha: 0.95, sway: 16 },
  fonds: { count: 34, speed: [4, -26], size: [2, 2], color: 0xbfe8ff, alpha: 0.6, sway: 8, haze: [0x1a5fb0, 0.3], dim: 0.9 },
  recif: { count: 26, speed: [5, -24], size: [2, 2], color: 0xe6fff6, alpha: 0.6, sway: 8, haze: [0x38b6c8, 0.2] },
  varech: { count: 26, speed: [6, -14], size: [2, 2], color: 0xc2f0a0, alpha: 0.45, sway: 10, haze: [0x125a50, 0.36], dim: 0.88 },
  abysses: { count: 30, speed: [2, -7], size: [2, 2], color: 0x78f4ff, alpha: 0.95, sway: 14, blink: true, haze: [0x0a0c38, 0.42], dim: 0.76 },
  fumeurs: { count: 60, speed: [8, -46], size: [2, 2], color: 0xffa860, alpha: 0.7, sway: 7, haze: [0x3a1c30, 0.38], dim: 0.84 },
  glaces: { count: 40, speed: [4, -16], size: [2, 2], color: 0xffffff, alpha: 0.75, sway: 9, haze: [0x9fd4f2, 0.22] },
  geode: { count: 20, speed: [2, -8], size: [2, 2], color: 0xf0d8ff, alpha: 0.95, sway: 10, blink: true, haze: [0x3c34a0, 0.28], dim: 0.9 },
  vase: { count: 44, speed: [9, 5], size: [2, 2], color: 0xb0aa78, alpha: 0.5, sway: 9, haze: [0x4a5a38, 0.42], dim: 0.86 },
  givre: { count: 26, speed: [-6, 12], size: [2, 2], color: 0xffffff, alpha: 0.9, sway: 8, haze: [0xcfe8fa, 0.16] },
  poussiere: { count: 18, speed: [5, 5], size: [1, 1], color: 0xe8c890, alpha: 0.6, sway: 8, haze: [0x8a6038, 0.12], dim: 0.94 },
  braises: { count: 40, speed: [6, -30], size: [2, 2], color: 0xff9040, alpha: 0.9, sway: 9, haze: [0xb03818, 0.16], dim: 0.95 },
  spores: { count: 24, speed: [4, -5], size: [2, 2], color: 0xbaffc8, alpha: 0.95, sway: 13, blink: true, haze: [0x2c6048, 0.16] },
  eclats: { count: 14, speed: [1, -3], size: [2, 2], color: 0xe8e0ff, alpha: 0.95, sway: 8, blink: true },
  vapeurs: { count: 30, speed: [3, -16], size: [2, 2], color: 0xd9b0ff, alpha: 0.7, sway: 7, haze: [0x9a62d0, 0.12] },
  follets: { count: 18, speed: [5, -6], size: [2, 2], color: 0xa8f0ff, alpha: 1, sway: 16, blink: true, haze: [0x2a1a50, 0.14] },
  sylve: { count: 22, speed: [3, -4], size: [2, 2], color: 0xe6ffa8, alpha: 0.85, sway: 14, blink: true, haze: [0x1e4a38, 0.14] },
  pollen: { count: 34, speed: [16, 18], size: [3, 2], color: 0xffc4dc, alpha: 0.95, sway: 16 },
  retombees: { count: 30, speed: [2, -9], size: [2, 2], color: 0x8affd8, alpha: 0.95, sway: 12, blink: true, haze: [0x1c5a6a, 0.16], dim: 0.82 },
  sel: { count: 24, speed: [60, 10], size: [2, 1], color: 0xffffff, alpha: 0.8, sway: 4, haze: [0xfff6ea, 0.1] },
  lucioles: { count: 16, speed: [3, -2], size: [2, 2], color: 0xe2ff8a, alpha: 0.95, sway: 12, blink: true },
};
const MAX = 2600, LIGHTS = 32;
/** Secondes pour qu'un temps en remplace un autre. */
const FADE = 2.5;

const screen = /* glsl */`varying vec2 at; void main() { at = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const overlay = (order: number, more: THREE.ShaderMaterialParameters) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: screen, transparent: true, depthTest: false, depthWrite: false, ...more }));
  m.frustumCulled = false;
  m.renderOrder = order;
  return m;
};
const plain = (hex: number) => new THREE.Vector3((hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255);

export class Sky {
  /** Lumieres a l'ecran : x et y en pixels de sprite depuis le bas gauche, puis rayon. */
  readonly lights = Array.from({ length: LIGHTS }, () => new THREE.Vector3(0, 0, 0));
  private tint: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private haze: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Sous la mer : reflets au sol, rayons de la surface, bancs de poissons, bulles, bords assombris. */
  private sea: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private under = 0;
  private drops: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private size = new THREE.Vector2(1, 1);
  private shown: Weather | Ambient | null = null;
  private wanted: Weather | Ambient | null = null;
  private level = 0;
  private time = 0;
  private flash = 0;
  private storm = 6;
  private shade = 0;

  constructor(scene: THREE.Scene) {
    this.drops = new THREE.Mesh(Sky.grid(), new THREE.ShaderMaterial({
      uniforms: { size: { value: this.size }, time: { value: 0 }, scroll: { value: new THREE.Vector2() }, speed: { value: new THREE.Vector2() }, grain: { value: new THREE.Vector2(1, 1) }, color: { value: new THREE.Vector3() }, alpha: { value: 0 }, sway: { value: 0 }, blink: { value: 0 } },
      vertexShader: /* glsl */`
        attribute vec4 seed;
        uniform vec2 size, scroll, speed, grain; uniform float time, sway, blink, alpha;
        varying float a;
        void main() {
          vec2 room = size + 24.0;
          vec2 p = seed.xy * room + speed * time * (0.7 + 0.6 * seed.z) - scroll * (0.85 + 0.3 * seed.z);
          p.x += sin(time * (0.8 + seed.w) + seed.w * 40.0) * sway;
          p = mod(p, room) - 12.0;
          a = alpha * (blink > 0.5 ? pow(max(0.0, sin(time * (1.0 + seed.w) + seed.z * 50.0)), 2.0) : 0.6 + 0.4 * seed.z);
          vec2 q = floor(p) + position.xy * grain;
          // Les gouttes suivent le vent.
          q.x += position.y * grain.y * (abs(speed.y) > 200.0 ? speed.x / speed.y : 0.0);
          gl_Position = vec4(q.x / size.x * 2.0 - 1.0, 1.0 - q.y / size.y * 2.0, 0.0, 1.0);
        }`,
      fragmentShader: 'uniform vec3 color; varying float a; void main() { gl_FragColor = vec4(color, a); }',
      transparent: true, depthTest: false, depthWrite: false,
    }));
    this.drops.frustumCulled = false;
    this.drops.renderOrder = 90;
    this.tint = overlay(91, {
      uniforms: { light: { value: new THREE.Vector3(1, 1, 1) }, canopy: { value: 0 }, time: { value: 0 }, scroll: { value: new THREE.Vector2() }, dark: { value: 0 }, lamp: { value: 0.5 }, lights: { value: this.lights }, size: { value: this.size } },
      fragmentShader: /* glsl */`
        uniform vec3 light; uniform float dark, lamp, canopy, time; uniform vec2 scroll; uniform vec3 lights[${LIGHTS}]; uniform vec2 size; varying vec2 at;
        float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float blur(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rnd(i), rnd(i + vec2(1, 0)), f.x), mix(rnd(i + vec2(0, 1)), rnd(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec2 p = floor(at * size); float glow = 0.0;
          // Sous les arbres : une ombre verte, percee de taches de soleil qui bougent avec les feuilles.
          vec2 q = floor(p / 2.0) * 2.0 + vec2(scroll.x, -scroll.y);
          float leaf = blur(q / 26.0 + vec2(sin(time * 0.5) * 0.25, 0.0)) * 0.6 + blur(q / 11.0 + vec2(0.0, sin(time * 0.8) * 0.3)) * 0.4;
          float sun = floor(smoothstep(0.56, 0.72, leaf) * 4.0) / 4.0;
          vec3 base = light * mix(vec3(1.0), mix(vec3(0.5, 0.66, 0.6), vec3(1.0, 1.0, 0.9), sun), canopy);
          for (int i = 0; i < ${LIGHTS}; i++) if (lights[i].z > 0.0) { float d = length((p - lights[i].xy) * vec2(1.0, 1.35)) / lights[i].z; glow = max(glow, 1.0 - d * d); }
          // Paliers nets, comme un halo dessine.
          glow = floor(clamp(glow, 0.0, 1.0) * 8.0) / 8.0;
          gl_FragColor = vec4(mix(base, vec3(1.0, 0.84, 0.6), glow * dark * lamp), 1.0);
        }`,
      blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, premultipliedAlpha: false,
    });
    this.haze = overlay(92, {
      uniforms: { color: { value: new THREE.Vector3() }, alpha: { value: 0 }, flash: { value: 0 }, time: { value: 0 }, size: { value: this.size }, scroll: { value: new THREE.Vector2() } },
      fragmentShader: /* glsl */`
        uniform vec3 color; uniform float alpha, flash, time; uniform vec2 size, scroll; varying vec2 at;
        float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float blur(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rnd(i), rnd(i + vec2(1, 0)), f.x), mix(rnd(i + vec2(0, 1)), rnd(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec2 p = floor(at * size / 2.0) * 2.0 + vec2(scroll.x, -scroll.y);
          float n = blur(p / 70.0 + vec2(time * 0.12, 0.0)) * 0.65 + blur(p / 31.0 - vec2(time * 0.17, 0.0)) * 0.35;
          float a = alpha * (0.45 + 1.1 * n);
          gl_FragColor = vec4(mix(color, vec3(0.93, 0.95, 1.0), flash / max(0.001, flash + a)), min(0.85, a + flash));
        }`,
    });
    this.sea = overlay(93, {
      uniforms: { alpha: { value: 0 }, depth: { value: 0.4 }, time: { value: 0 }, size: { value: this.size }, scroll: { value: new THREE.Vector2() }, diver: { value: new THREE.Vector2() } },
      fragmentShader: /* glsl */`
        uniform float alpha, depth, time; uniform vec2 size, scroll, diver; varying vec2 at;
        float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float blur(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rnd(i), rnd(i + vec2(1, 0)), f.x), mix(rnd(i + vec2(0, 1)), rnd(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec2 p = floor(at * size), w = floor(p / 2.0) * 2.0 + vec2(scroll.x, -scroll.y);
          // Reflets de la surface sur le fond : un filet de lumiere qui ondule, colle au decor.
          vec2 q = w / 22.0;
          float c = abs(blur(q + vec2(time * 0.21, time * 0.13)) - blur(q * 1.35 + vec2(4.7 - time * 0.17, 1.3 + time * 0.11)));
          float net = (1.0 - smoothstep(0.0, 0.075, c)) * (1.0 - depth * 0.85);
          net = floor(net * 3.0) / 3.0;
          // Rayons obliques venus d'en haut, qui se balancent lentement.
          float r = (p.x + p.y * 0.42) / 46.0;
          float ray = smoothstep(0.58, 0.86, blur(vec2(r + sin(time * 0.11) * 0.8, time * 0.05))) * smoothstep(0.1, 1.0, at.y) * (1.0 - depth);
          ray = floor(ray * 4.0) / 4.0;
          // Ombres de bancs de poissons, qui passent sur le decor.
          float fish = 0.0;
          vec2 room = vec2(760.0, 560.0), m = mod(w, room);
          for (int i = 0; i < 3; i++) {
            float fi = float(i), dir = mod(fi, 2.0) * 2.0 - 1.0;
            vec2 s = vec2(mod(time * (13.0 + fi * 3.0) * dir + fi * 251.0, room.x), 90.0 + fi * 180.0 + sin(time * 0.35 + fi * 2.0) * 30.0);
            for (int j = 0; j < 8; j++) {
              float fj = float(j);
              vec2 off = vec2(rnd(vec2(fi, fj)) - 0.5, rnd(vec2(fj, fi + 7.0)) - 0.5) * vec2(70.0, 34.0);
              off.y += sin(time * 1.7 + fj) * 2.0;
              vec2 d = m - s - off; d -= floor(d / room + 0.5) * room;
              float body = (d.x * d.x) / 30.0 + (d.y * d.y) / 4.0, tail = abs(d.y) < 2.5 - abs(d.x + dir * 6.0) && abs(d.x + dir * 6.0) < 2.5 ? 1.0 : 0.0;
              fish = max(fish, max(body < 1.0 ? 1.0 : 0.0, tail));
            }
          }
          // Bulles qui montent du plongeur.
          float bub = 0.0;
          for (int k = 0; k < 6; k++) {
            float fk = float(k), ph = fract(time * 0.32 + fk / 6.0);
            vec2 b = diver + vec2(sin(ph * 11.0 + fk * 2.0) * 3.0 + mod(fk, 2.0) * 5.0 - 2.5, 14.0 + ph * 90.0);
            float d = length(p + 0.5 - b), rad = 1.0 + mod(fk, 3.0) * 0.6;
            bub = max(bub, (d < rad + 0.7 && d > rad - 0.7 ? 1.0 : d < rad * 0.5 ? 0.6 : 0.0) * (1.0 - ph));
          }
          // Plus on descend, plus les bords se perdent dans le bleu sombre.
          float e = length((at - 0.5) * vec2(1.0, 1.25)), vig = floor(smoothstep(0.38, 0.85, e) * 5.0) / 5.0 * (0.3 + depth * 0.4);
          vec3 col = vec3(0.02, 0.07, 0.2); float a = vig;
          col = mix(col, vec3(0.0, 0.1, 0.22), fish * 0.22); a = max(a, fish * 0.22);
          float glow = max(max(net * 0.16, ray * 0.14), bub * 0.85);
          col = mix(col, vec3(0.82, 0.97, 1.0), glow / max(0.001, glow + a * (1.0 - glow))); a = a + glow - a * glow;
          gl_FragColor = vec4(col, a * alpha);
        }`,
    });
    scene.add(this.drops, this.tint, this.haze, this.sea);
  }

  private static grid(): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1, 0, 0], 3));
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: MAX * 4 }, Math.random), 4));
    g.instanceCount = 0;
    return g;
  }

  /**
   * `size` : ecran en pixels de sprite. `scroll` : position du point de vue. `weather` nul : a l'abri.
   * `now` : sans transition, apres un changement de lieu.
   */
  update(dt: number, o: { width: number; height: number; scroll: [number, number]; light: [number, number, number] | null; /** Force des halos, de 0 a 1. */ lamp: number; weather: Weather | null; ambient: Ambient | null; /** Sous le couvert des arbres. */ canopy?: boolean; /** Sous la mer : profondeur de 0 a 1, et position du joueur a l'ecran. */ sea?: { depth: number; diver: [number, number] } | null }, now = false): void {
    this.size.set(o.width, o.height);
    this.time += dt;
    this.wanted = o.weather === 'clair' || !o.weather ? o.ambient : o.weather;
    if (now) { this.shown = this.wanted; this.level = this.shown ? 1 : 0; }
    else if (this.shown !== this.wanted && (this.level = Math.max(0, this.level - dt / FADE)) === 0) this.shown = this.wanted;
    else if (this.shown === this.wanted) this.level = Math.min(1, this.level + dt / FADE);
    const f = this.shown ? FALLS[this.shown] ?? null : null;

    const d = this.drops.material.uniforms, h = this.haze.material.uniforms, t = this.tint.material.uniforms;
    // Au-dela d'une heure, la precision du calcul baisserait.
    const time = this.time % 3600;
    d.time.value = h.time.value = t.time.value = time;
    this.shade = now ? Number(!!o.canopy) : Math.max(0, Math.min(1, this.shade + (o.canopy ? dt : -dt) / 1.6));
    t.canopy.value = this.shade;
    t.scroll.value.set(...o.scroll);
    d.scroll.value.set(...o.scroll); h.scroll.value.set(...o.scroll);
    this.drops.geometry.instanceCount = f ? Math.min(MAX, Math.round(f.count * o.width * o.height / (256 * 192) * this.level)) : 0;
    this.drops.visible = this.drops.geometry.instanceCount > 0;
    if (f) {
      d.speed.value.set(...f.speed); d.grain.value.set(...f.size); d.color.value.copy(plain(f.color)); d.alpha.value = f.alpha; d.sway.value = f.sway ?? 0; d.blink.value = f.blink ? 1 : 0;
      if (f.haze) h.color.value.copy(plain(f.haze[0]));
    }
    h.alpha.value = (f?.haze?.[1] ?? 0) * this.level;
    // Eclairs : rares et doux, jamais en rafale.
    if (this.shown === 'orage' && this.level === 1 && (this.storm -= dt) < 0) { this.flash = 0.3; this.storm = 7 + Math.random() * 10; }
    this.flash = Math.max(0, this.flash - dt * 0.6);
    h.flash.value = this.flash;
    this.haze.visible = h.alpha.value > 0 || this.flash > 0;

    const dim = 1 - (1 - (f?.dim ?? 1)) * this.level, [r, g, b] = o.light ?? [1, 1, 1];
    t.light.value.set(r * dim, g * dim, b * Math.min(1, dim * 1.04));
    t.lamp.value = o.lamp;
    t.dark.value = o.light ? Math.min(1, Math.max(0, (1 - g * dim) * 2.2)) : 0;
    this.tint.visible = !!o.light && (dim < 1 || g < 1 || this.shade > 0);

    const s = this.sea.material.uniforms;
    this.under = now ? Number(!!o.sea) : Math.max(0, Math.min(1, this.under + (o.sea ? dt : -dt) / 1.2));
    s.alpha.value = this.under; s.time.value = time; s.scroll.value.set(...o.scroll);
    if (o.sea) { s.depth.value += (o.sea.depth - s.depth.value) * Math.min(1, dt * 1.5); s.diver.value.set(...o.sea.diver); }
    this.sea.visible = this.under > 0;
  }

  dispose(): void { for (const m of [this.drops, this.tint, this.haze, this.sea]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }
}
