import * as THREE from 'three';
import type { Dir } from '../game/types.ts';
import type { Pack } from './assets.ts';
import { DELTA, type Prop, type PropKind, type World } from './map.ts';
import type { Puzzle } from './puzzle.ts';
import { CLIMATE, ambientAt, hourAt, lightAt, seasonAt, weatherAt } from './climate.ts';
import { Effects } from './effects.ts';
import { flat, PITCH, view } from './flat.ts';
import { Sky } from './sky.ts';
import { drawn } from './tiles.ts';
import { chamber, buildTerrain, lying, mouth, CELL, sky, standing, WATER_DROP, type Builder } from './terrain.ts';
export { CELL };

const CHUNK = 32;
/** Paillasson des sorties. */
const MAT = 78;
/** Distance a laquelle les blocs sont prepares, en cases. */
const REACH = 36;
/** Couleur du sol de chaque biome : fond de l'image, qui masque les jointures d'un pixel entre cases. */
const BACKGROUND: Record<string, number> = {
  prairie: 0x52ff94, automne: 0xaebf56, calcaire: 0xcedb8a, marais: 0x7fa095, gorge: 0xbfa67f, dorsale: 0x8c9099, cristal: 0xd3cee9, canyon: 0xd19a6b, volcan: 0x665c5c, neige: 0xf8ffff, sylve: 0x1d3a2c, cerisaie: 0x9ed88c, lueur: 0x2c4658, salar: 0xf0eee8, jungle: 0x2f7a3c, mangrove: 0x66744a, savane: 0xd9b765, bambous: 0x9cc86a, ville: 0xb9bdd6, 'arene-roche': 0x78bef4, 'arene-ciel': 0x78bef4, 'souterrain-roc': 0x241f2a, souterrain: 0x241f2a, egouts: 0x241f2a, fonds: 0x0f2c4a, 'fonds-roc': 0x0f2c4a,
  recif: 0x184c64, varech: 0x0c2c2c, abysses: 0x090b23, fumeurs: 0x191622, glaces: 0x305b8b, geode: 0x221b4a, vase: 0x212a26, glaciere: 0x253655, mine: 0x291d1c, magma: 0x201216, racines: 0x1c201e, bunker: 0x20222e,
  'temple-argent': 0x0b1d3a, 'temple-argent-roc': 0x0b1d3a, 'temple-abysses': 0x05080f, 'temple-abysses-roc': 0x05080f,
  'arene-maree': 0x7549b0, 'arene-serre': 0x553826, 'arene-serre-roc': 0x553826, 'arene-reflets': 0x1d1537, 'arene-dojo': 0x4a2f24, 'arene-dojo-roc': 0x4a2f24, 'arene-centrale': 0xd8501c, 'arene-aimants': 0x2a1f4e, 'arene-glaciale': 0x142a4e,
};
const FOV = 24;
const AIR = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false });
const PULL = { rouge: new THREE.MeshBasicMaterial({ color: 0xff8a7a, transparent: true, opacity: 0.95, depthWrite: false }), bleu: new THREE.MeshBasicMaterial({ color: 0x8ac4ff, transparent: true, opacity: 0.95, depthWrite: false }) };
const DUST = new THREE.MeshBasicMaterial({ color: 0xfff0c4, transparent: true, opacity: 0.9, depthWrite: false });
/** Salle obscure : lumiere ambiante, et halo de la lanterne de chaque joueur en pixels. */
const GLOOM: [number, number, number] = [0.24, 0.2, 0.42], LANTERN = 66;
/** Sous la mer : la lumiere filtree par l'eau, et la profondeur de chaque biome des fonds (0 : sous la surface, 1 : abysses). */
const SEA_LIGHT: [number, number, number] = [0.74, 0.9, 1], DEPTH: Record<string, number> = { recif: 0.1, glaces: 0.2, fonds: 0.35, varech: 0.5, vase: 0.6, fumeurs: 0.6, geode: 0.65, abysses: 0.9 };
let starMap: THREE.Texture | null = null;

/**
 * Grandes etendues d'eau, de lave ou de sol : des nappes de teinte lentes, en paliers tramees comme un dessin,
 * calees sur le monde. Le motif d'une case ne se repete plus a l'identique d'un bout a l'autre.
 */
const LIQUID = /^sol\/(eau|mer|lave|toxique)[^/]*\.png$/, GROUND = /^sol\/[^/]*-sol\.png$/;
/** Horloge des nappes, avancee a chaque image. */
const NAPPES = { value: 0 };
function vary(m: THREE.MeshBasicMaterial, path: string): void {
  const liquid = LIQUID.test(path), lava = path.startsWith('sol/lave');
  if (!liquid && !GROUND.test(path)) return;
  const [lo, hi] = lava ? ['vec3(0.74, 0.55, 0.5)', 'vec3(1.15, 1.12, 1.0)'] : liquid ? ['vec3(0.8, 0.88, 0.97)', 'vec3(1.1, 1.08, 1.04)'] : ['vec3(0.92)', 'vec3(1.06)'];
  m.customProgramCacheKey = () => `nappes-${lava ? 'lave' : liquid ? 'eau' : 'sol'}`;
  m.onBeforeCompile = s => {
    s.uniforms.nappes = NAPPES;
    s.vertexShader = 'varying vec2 nappe;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nnappe = (modelMatrix * vec4(transformed, 1.0)).xz;');
    s.fragmentShader = `varying vec2 nappe; uniform float nappes;
      float nRnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float nBlur(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(nRnd(i), nRnd(i + vec2(1, 0)), f.x), mix(nRnd(i + vec2(0, 1)), nRnd(i + vec2(1, 1)), f.x), f.y); }
      ` + s.fragmentShader.replace('#include <map_fragment>', `${liquid ? `
      // Le motif ondule par paliers de pixels : plus de lignes droites d'un bout a l'autre.
      vec2 wq = floor(nappe / 2.0) * 2.0;
      vec2 warp = floor((vec2(nBlur(wq / 46.0 + vec2(nappes * 0.05, 0.0)), nBlur(wq / 39.0 + vec2(7.3, -nappes * 0.04))) - 0.5) * 14.0);
      vec4 sampledDiffuseColor = texture2D(map, vMapUv + warp / vec2(textureSize(map, 0)));
      diffuseColor *= sampledDiffuseColor;` : '#include <map_fragment>'}
      {
        vec2 q = floor(nappe / 2.0) * 2.0;
        float n = nBlur(q / 150.0) * 0.6 + nBlur(q / 53.0 + 9.0) * 0.4;
        // Trame 2x2 a la frontiere des paliers, comme sur un sprite.
        float bayer = mod(q.x / 2.0 + 2.0 * mod(q.y / 2.0, 2.0), 4.0) / 4.0 - 0.375;
        float level = clamp(floor(n * 5.0 + bayer * 0.9) / 4.0 - 0.15, 0.0, 1.0);
        diffuseColor.rgb *= mix(${lo}, ${hi}, level);
      }`);
  };
}
/** Petite etoile a quatre branches. */
function star(): THREE.Texture {
  if (starMap) return starMap;
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = 7;
  g.fillStyle = '#fff3b0'; g.fillRect(3, 0, 1, 7); g.fillRect(0, 3, 7, 1);
  g.fillStyle = '#ffffff'; g.fillRect(2, 2, 3, 3);
  starMap = new THREE.CanvasTexture(c);
  starMap.magFilter = starMap.minFilter = THREE.NearestFilter;
  starMap.generateMipmaps = false;
  starMap.colorSpace = THREE.SRGBColorSpace;
  return starMap;
}
const DIRS: Dir[] = ['up', 'down', 'left', 'right'];

export class Actor {
  x = 0; y = 0; dir: Dir = 'down'; running = false;
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  readonly label: string;
  /** Silhouette visible a travers le decor, pour ne jamais perdre un joueur de vue. */
  private ghost: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private frames = 1;
  private from = [0, 0]; private to = [0, 0]; private t = 1; private duration = 1;
  /** Nombre de pas faits. */
  steps = 0;
  /** Hauteur au depart et a l'arrivee du pas en cours. */
  private ha = 0; private hb = 0;
  /** Sur l'eau, meme sous un pont. */
  afloat = false;
  /** Sur un pont suspendu, au lieu du terrain qu'il enjambe. */
  up = false;
  /** Le pas en cours part d'un pont ou y arrive : jamais un saut. */
  private level = false;
  private was = false;
  /** Assis sur une monture : hauteur en pixels. */
  lift = 0;
  /** Monture d'un personnage : elle suit chacun de ses pas. */
  steed: Actor | null = null;
  /** Decalage du a la selle et au tangage : la camera n'en tient pas compte. */
  sway: [number, number] = [0, 0];
  /** Pose tenue (peche), au lieu de la marche. */
  pose: number | null = null;
  private wanted = '';
  /** Halo dans une salle obscure, en pixels. */
  glow = 0;
  world: World;
  /** Absent de la scene : autre map, condition non remplie. */
  hidden = false;
  /** Altitude fixe, en pixels : point de vue qui glisse au-dessus de la region au lieu de marcher. */
  fly: number | null = null;
  private ready = false;
  /** Chromatique : quelques etincelles discretes. */
  private stars: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];

  constructor(world: World, label = '') {
    this.world = world;
    this.label = label;
    // Plan vertical etire : il fixe la profondeur, sans jamais traverser un mur au nord. La taille a l'ecran vient de flat().
    const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ alphaTest: 0.5, transparent: false }));
    this.mesh.material.onBeforeCompile = flat;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    if (label) {
      this.ghost = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ alphaTest: 0.5, transparent: true, opacity: 0.55, depthFunc: THREE.GreaterDepth, depthWrite: false }));
      this.ghost.material.onBeforeCompile = flat;
      this.ghost.frustumCulled = false;
      this.ghost.renderOrder = 10;
      this.mesh.add(this.ghost);
    }
  }

  async look(pack: Pack, char: string): Promise<void> {
    const info = pack.chars[char];
    if (!info || this.wanted === char) return;
    this.wanted = char;
    const tex = (await pack.texture(`char/${char}.png`)).clone();
    if (this.wanted !== char) return;
    this.mesh.material.map?.dispose();
    this.frames = info.frames;
    tex.repeat.set(1 / info.frames, 1);
    this.mesh.material.map = tex;
    this.mesh.material.needsUpdate = true;
    if (this.ghost) { this.ghost.material.map = tex; this.ghost.material.needsUpdate = true; }
    this.mesh.scale.set(info.w, info.h / Math.cos(PITCH), 1);
    this.shine(/^follow.*s$/.test(char));
    this.ready = true;
    this.update(0);
  }

  /** Teinte legere, pour montrer la polarite. */
  /** Multiplie les couleurs du personnage. Au-dela de 1, la teinte les eclaircit. */
  tint(r: number, g: number, b: number): void { this.mesh.material.color.setRGB(r, g, b); }
  /** Reflet : silhouette teintee et translucide. */
  shade(color: number): void { Object.assign(this.mesh.material, { transparent: true, opacity: 0.8 }); this.mesh.material.color.set(color); }

  private shine(on: boolean): void {
    for (const s of this.stars) { s.removeFromParent(); s.material.dispose(); s.geometry.dispose(); }
    this.stars = on ? [0, 1, 2].map(() => {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: star(), transparent: true, opacity: 0, depthWrite: false }));
      s.material.onBeforeCompile = flat;
      s.frustumCulled = false;
      s.scale.set(7, 7 / Math.cos(PITCH), 1);
      s.renderOrder = 5;
      return s;
    }) : [];
  }

  private twinkle(): void {
    const now = performance.now() / 1000;
    this.stars.forEach((s, i) => {
      if (!s.parent) this.mesh.parent?.add(s);
      s.visible = this.mesh.visible;
      // Chaque etincelle brille une demi-seconde, puis change de place.
      const t = now / 1.7 + i / 3, n = Math.floor(t), life = (t - n) / 0.35, p = this.mesh.position, spot = (k: number) => (Math.sin(n * 91.7 + i * 37.1 + k) * 4375.85 % 1 + 1) % 1;
      s.material.opacity = life < 1 ? Math.sin(life * Math.PI) * 0.85 : 0;
      s.position.set(p.x + (spot(0) - 0.5) * 20, p.y + 3 + spot(9) * 18, p.z + 5);
    });
  }

  get moving(): boolean { return this.t < 1; }

  place(x: number, y: number, dir: Dir): void {
    this.steed?.place(x, y, dir);
    this.x = x; this.y = y; this.dir = dir; this.from = this.to = [x, y]; this.t = 1;
    this.ha = this.hb = this.height(x, y);
    this.level = this.was = this.up;
    this.update(0);
  }

  walk(x: number, y: number, dir: Dir, seconds: number, running = false): void {
    this.steed?.walk(x, y, dir, seconds);
    if (x === this.x && y === this.y) { this.dir = dir; return; }
    this.from = this.moving ? this.shown() : [this.x, this.y];
    this.ha = this.moving ? this.ha + (this.hb - this.ha) * this.t : this.hb;
    this.hb = this.height(x, y);
    this.level = this.up || this.was; this.was = this.up;
    this.to = [x, y]; this.x = x; this.y = y; this.dir = dir; this.running = running;
    this.t = 0; this.duration = seconds; this.steps++;
  }

  private height(x: number, y: number): number {
    if (this.fly !== null) return this.fly;
    const deck = this.up && this.world.deck(x, y);
    if (deck) return this.world.span(deck, x, y) * CELL;
    const water = this.world.wet(x, y) || this.afloat ? this.world.water(x, y) : null;
    return water === null ? this.world.standing(x, y) * CELL : water * CELL - WATER_DROP;
  }

  /** Rebord franchi : la marche devient un saut, y compris pour les suiveurs et les autres joueurs. */
  private get hop(): number {
    const [ax, ay] = this.from.map(Math.round), [bx, by] = this.to;
    const drops = this.fly === null && !this.level && !this.world.wet(ax, ay) && !this.world.wet(bx, by) && !this.afloat && !this.world.stairs(ax, ay) && !this.world.stairs(bx, by) && this.world.level(ax, ay) > this.world.level(bx, by) && Math.abs(ax - bx) + Math.abs(ay - by) === 1;
    return drops ? Math.sin(this.t * Math.PI) * 12 : 0;
  }

  /** Case au centre de l'image : un point de vue en vol est loin de sa destination. */
  get near(): { x: number; y: number } { if (this.fly === null) return this; const [x, y] = this.shown(); return { x: Math.round(x), y: Math.round(y) }; }

  private shown(): number[] { return [0, 1].map(i => this.from[i] + (this.to[i] - this.from[i]) * this.t); }

  update(dt: number): void {
    this.mesh.visible = this.ready && !this.hidden;
    if (this.steed) { this.steed.dir = this.dir; this.steed.hidden = this.hidden; }
    this.t = Math.min(1, this.t + dt / this.duration);
    const [x, y] = this.shown();
    // Sur l'eau, tout le monde tangue un peu.
    const bob = this.lift || this.world.wet(this.x, this.y) ? Math.round(Math.sin(performance.now() / 420)) : 0;
    // En selle : un peu vers l'arriere de la monture, et plus haut quand elle nous regarde.
    const facing = this.lift ? this.dir : null;
    this.sway = [facing === 'left' ? 8 : facing === 'right' ? -8 : 0, bob + this.lift + (facing === 'down' ? 6 : 0)];
    this.mesh.position.set((x + 0.5) * CELL + this.sway[0], this.ha + (this.hb - this.ha) * this.t + 0.5 + this.hop + this.sway[1], (y + 0.85) * CELL + (facing ? 1.5 : 0));
    this.twinkle();
    const map = this.mesh.material.map;
    if (!map) return;
    const d = DIRS.indexOf(this.dir);
    let f: number;
    if (this.frames === 4) f = d;
    else if (this.pose !== null && this.frames >= 16) f = d * 4 + this.pose;
    else if (this.frames >= 16) {
      const stride = this.moving && this.t < 0.6 ? (this.steps % 2 ? 1 : 3) : 0;
      f = (this.running && this.moving && this.frames >= 32 ? 16 : 0) + d * 4 + stride;
    } else if (this.frames === 8) f = d * 2 + (Math.floor(performance.now() / 260) % 2);
    else f = 0;
    map.offset.x = f / this.frames;
  }

  dispose(): void { this.shine(false); this.ghost?.material.dispose(); this.mesh.removeFromParent(); this.mesh.material.map?.dispose(); this.mesh.material.dispose(); this.mesh.geometry.dispose(); }
}

export class Scene {
  readonly actors = new Set<Actor>();
  target: Actor | null = null;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 50, 3000);
  private mats = new Map<string, THREE.MeshBasicMaterial>();
  private chunks = new Map<string, THREE.Group>();
  private props = new Map<string, Prop[]>();
  private world: World | null = null;
  private puzzle: Puzzle | null = null;
  /** Filets d'air animes : objet, longueur du courant, decalage. */
  private air: { mesh: THREE.Mesh; length: number; at: number; dir: Dir; x: number; y: number }[] = [];
  private sky: Sky;
  private effects: Effects;
  /** Batiments eclaires la nuit. */
  private lamps: { x: number; y: number; z: number; r: number }[] = [];
  private jumped = true;
  /** Badges du joueur : les courants qu'il sait remonter ne se voient plus. */
  badges = 0;
  private background = new THREE.Color(BACKGROUND.prairie);
  private last = 0;
  private observer: ResizeObserver;
  private pack: Pack;
  private kinds: Record<string, PropKind>;
  onFrame: (dt: number) => void = () => {};

  constructor(canvas: HTMLCanvasElement, pack: Pack, kinds: Record<string, PropKind>) {
    this.pack = pack;
    this.kinds = kinds;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    this.scene.background = this.background;
    this.sky = new Sky(this.scene);
    this.effects = new Effects(this.scene, pack);
    const size = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.getDrawingBufferSize(view.size.value);
      // Environ 13 cases visibles en hauteur, comme sur DS, et au moins une dizaine en largeur sur un telephone.
      view.zoom.value = Math.max(1, Math.round(Math.min(view.size.value.y / 13, view.size.value.x / 10) / CELL));
    };
    this.observer = new ResizeObserver(size);
    this.observer.observe(canvas);
    size();
  }

  private async material(path: string, opacity = 1, wrap: [boolean, boolean] = [true, true], flip: [boolean, boolean] = [false, false]): Promise<THREE.MeshBasicMaterial> {
    const key = [path, opacity, wrap, flip].join();
    let m = this.mats.get(key);
    if (!m) {
      const mode = (i: 0 | 1) => !wrap[i] ? THREE.ClampToEdgeWrapping : flip[i] ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
      const own = drawn(path.slice(4, -4)), map = own ? new THREE.CanvasTexture(own) : (await this.pack.texture(path)).clone();
      if (own) { map.magFilter = map.minFilter = THREE.NearestFilter; map.generateMipmaps = false; map.colorSpace = THREE.SRGBColorSpace; }
      map.wrapS = mode(0); map.wrapT = mode(1);
      m = new THREE.MeshBasicMaterial({ map, alphaTest: opacity < 1 ? 0.05 : 0.5, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });
      vary(m, path);
      this.mats.set(key, m);
    }
    return m;
  }

  /** Meme sol, dont chaque sommet a sa propre opacite. */
  private async faded(path: string): Promise<THREE.MeshBasicMaterial> {
    const key = `fondu:${path}`;
    let m = this.mats.get(key);
    if (!m) {
      m = (await this.material(path)).clone();
      Object.assign(m, { transparent: true, vertexColors: true, alphaTest: 0, depthWrite: false });
      vary(m, path);
      this.mats.set(key, m);
    }
    return m;
  }

  private static geometry(pos: number[], uv: number[], w: number, h: number): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.map((v, i) => i % 2 ? 1 - v / h : v / w), 2));
    return g;
  }

  private async meshes(b: Builder, group: THREE.Group): Promise<void> {
    for (const [tex, { pos, uv }] of b.parts) {
      const mat = await this.material(`sol/${tex}.png`);
      const img = mat.map!.image as { width: number; height: number };
      group.add(new THREE.Mesh(Scene.geometry(pos, uv, img.width, img.height), mat));
    }
    for (const [tex, { pos, uv, alpha, order }] of b.fades) {
      const mat = await this.faded(`sol/${tex}.png`), img = mat.map!.image as { width: number; height: number }, g = Scene.geometry(pos, uv, img.width, img.height);
      g.setAttribute('color', new THREE.Float32BufferAttribute(alpha.flatMap(a => [1, 1, 1, a]), 4));
      const mesh = new THREE.Mesh(g, mat);
      // Avant tout ce qui est transparent, et toujours dans le meme ordre d'un bloc a l'autre.
      mesh.renderOrder = order - 1000;
      group.add(mesh);
    }
  }

  /** Assombrit chaque face selon son orientation : sans cela, un meuble d'une seule couleur n'a aucun relief. */
  private static shade(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>): void {
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    g.deleteAttribute('normal');
    g.computeVertexNormals();
    const n = g.getAttribute('normal'), color = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) {
      const up = Math.abs(n.getY(i)), front = n.getZ(i), side = Math.abs(n.getX(i));
      color.fill(up > 0.7 ? 1 : 0.35 + up * 0.4 + Math.abs(front) * 0.27 + side * 0.1, i * 3, i * 3 + 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    mesh.geometry = g;
    mesh.material = mesh.material.clone();
    mesh.material.vertexColors = true;
  }

  private async model(dir: string, x: number, y: number, z: number, group: THREE.Group, shaded = false): Promise<void> {
    for (const m of await this.pack.model(dir)) {
      const mat = m.texture ? await this.material(`${dir}/${m.texture}.png`, m.alpha, m.repeat, m.flip)
        : new THREE.MeshBasicMaterial({ color: new THREE.Color(...m.color.slice(0, 3)), transparent: m.alpha < 1, opacity: m.alpha, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(Scene.geometry(m.pos, m.uv, ...m.size), mat);
      if (shaded && m.alpha === 1) Scene.shade(mesh);
      mesh.position.set(x, y, z);
      group.add(mesh);
    }
  }

  /** Change de map et attend que les blocs autour du point de vue soient prets. */
  async setWorld(w: World, puzzle: Puzzle): Promise<void> {
    this.puzzle = puzzle;
    for (const key of [...this.chunks.keys()]) this.unload(key);
    this.world = w;
    w.season = w.outdoors ? seasonAt(Date.now()) : null;
    this.jumped = true;
    this.props.clear();
    this.lamps = w.outdoors ? w.map.props.flatMap(p => { const k = this.kinds[p.model]; return k.building === undefined || k.dim ? [] : [{ x: (p.x + (k.entry ? k.entry[0] + 0.5 : k.w / 2)) * CELL, y: w.level(p.x, p.y) * CELL + 10, z: (p.y + k.h) * CELL, r: 20 + k.w * 4 }]; }) : [];
    for (const p of w.map.props) {
      const key = `${Math.floor(p.x / CHUNK)},${Math.floor(p.y / CHUNK)}`;
      this.props.set(key, [...this.props.get(key) ?? [], p]);
    }
    this.effects.clear();
    this.gusts();
    await this.ready();
  }

  /** Le sol a change (vide comble) : reconstruit les blocs. */
  refresh(): void {
    for (const key of [...this.chunks.keys()]) this.unload(key);
    this.ready().catch(e => console.error('Bloc de map illisible', e));
  }

  /** Redessine les courants d'air apres un changement. */
  gusts(): void {
    for (const a of this.air) { a.mesh.removeFromParent(); a.mesh.geometry.dispose(); }
    this.air = [];
    const w = this.world!, seen = this.puzzle!;
    // Courants marins infranchissables : des remous qui filent.
    for (const c of (w.map.currents ?? []).filter(c => c.badges > this.badges)) for (let y = c.y; y < c.y + c.h; y += 2) for (let x = c.x + (y / 2) % 3; x < c.x + c.w; x += 3) {
      if (!(w.map.sea ? w.open(x, y) : w.wet(x, y))) continue;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.6).rotateX(-Math.PI / 2), AIR);
      this.scene.add(mesh);
      this.air.push({ mesh, length: 3, at: (x * 0.7 + y * 1.3) % 3, dir: y % 4 ? 'right' : 'left', x: y % 4 ? x : x + 2, y });
    }
    for (const s of seen.flows) {
      const [dx, dy] = DELTA[s.dir];
      let length = 0;
      while (length < s.length && seen.wind(s.x + dx * length, s.y + dy * length) === s.dir) length++;
      for (let i = 0; i < length * 2; i++) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(dx ? 13 : 1.4, dy ? 13 : 1.4).rotateX(-Math.PI / 2), s.pole ? PULL[s.pole] : s.sand ? DUST : AIR);
        this.scene.add(mesh);
        this.air.push({ mesh, length, at: (i * 0.5 + (i * 0.37) % 0.5) % length, dir: s.dir, x: s.x, y: s.y });
      }
    }
  }

  private blow(dt: number): void {
    this.air.forEach((a, i) => {
      a.at = (a.at + dt * 7) % a.length;
      const [dx, dy] = DELTA[a.dir], side = ((i * 0.618) % 1) * 12 - 6;
      a.mesh.position.set((a.x + 0.5 + dx * (a.at - 0.5)) * CELL + (dy ? side : 0), this.world!.level(a.x, a.y) * CELL + (this.world!.wet(a.x, a.y) ? 1 - WATER_DROP : 3 + (i * 5) % 9), (a.y + 0.5 + dy * (a.at - 0.5)) * CELL + (dx ? side : 0));
    });
  }

  /** Le point de vue vient de sauter ailleurs : la meteo du nouvel endroit s'affiche sans transition. */
  jump(): void { this.jumped = true; }

  /** Charge tout de suite les blocs voisins (demarrage, teleportation). */
  async ready(): Promise<void> {
    await Promise.all(this.wanted().map(([cx, cy]) => this.load(cx, cy)));
  }

  private wanted(): [number, number][] {
    if (!this.target || !this.world) return [];
    const { x, y } = this.target.near, { width, height } = this.world.map, out: [number, number][] = [];
    for (let cy = Math.floor((y - REACH) / CHUNK); cy <= Math.floor((y + REACH) / CHUNK); cy++)
      for (let cx = Math.floor((x - REACH) / CHUNK); cx <= Math.floor((x + REACH) / CHUNK); cx++)
        if (cx >= 0 && cy >= 0 && cx * CHUNK < width && cy * CHUNK < height) out.push([cx, cy]);
    return out;
  }

  /** Au plus un bloc construit par image, et ceux qui sont loin sont liberes. */
  private stream(): void {
    const { x, y } = this.target!.near;
    const missing = this.wanted().find(([cx, cy]) => !this.chunks.has(`${cx},${cy}`));
    if (missing) this.load(...missing).catch(e => console.error('Bloc de map illisible', e));
    for (const key of this.chunks.keys()) {
      const [cx, cy] = key.split(',').map(Number);
      if (Math.max(Math.abs((cx + 0.5) * CHUNK - x), Math.abs((cy + 0.5) * CHUNK - y)) > REACH + CHUNK * 1.5) this.unload(key);
    }
  }

  private unload(key: string): void {
    const group = this.chunks.get(key);
    this.chunks.delete(key);
    group?.removeFromParent();
    group?.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  }

  private load(cx: number, cy: number): Promise<void> {
    const key = `${cx},${cy}`;
    if (this.chunks.has(key)) return Promise.resolve();
    const w = this.world!, group = new THREE.Group();
    this.chunks.set(key, group);
    this.scene.add(group);
    if (w.map.room) {
      if (key !== '0,0') return Promise.resolve();
      // Les pieces de Platine sont centrees sur leur bloc de 32x32 cases.
      const at = CHUNK * CELL / 2;
      return Promise.all([this.model(`interieur/${w.map.room}`, at, 0, at, group), ...(w.map.furniture ?? []).map(([id, x, y, z]) => this.model(`building/${id}`, at + x, y, at + z, group))]).then(() => undefined);
    }
    const house = w.map.house;
    if (house && key !== '0,0') return Promise.resolve();
    const b = house ? chamber(w) : buildTerrain(w, cx * CHUNK, cy * CHUNK, Math.min((cx + 1) * CHUNK, w.map.width), Math.min((cy + 1) * CHUNK, w.map.height));
    const models = (this.props.get(key) ?? []).flatMap(p => {
      const k = this.kinds[p.model];
      if (k.tile) { (k.lie ? lying : standing)(b, w, p.x, p.y, k); return []; }
      if (k.building === undefined) { if (!house) mouth(b, w, p.x, p.y, k.texture); return []; }
      const [sx, sy, sz] = p.shift ?? k.shift ?? [0, 0, 0], X = (p.x + k.w / 2) * CELL + sx, Y = w.level(p.x, p.y) * CELL + sy - (k.afloat ? w.drop : 0), Z = (k.wall ? p.y + 1 : p.y + k.h / 2 + (k.offsetY ?? 0)) * CELL + sz;
      return [this.model(`building/${k.building}`, X, Y, Z, group, k.shaded), ...k.door ? [this.model(`building/${k.door[0]}`, X + k.door[1], Y + k.door[2], Z + k.door[3], group)] : []];
    });
    const mats = (w.map.exits ?? []).map(e => this.model(`building/${MAT}`, (e.x + 0.5) * CELL, w.level(e.x, e.y) * CELL + 0.6, (e.y + 0.5) * CELL, group));
    return Promise.all([this.meshes(b, group), ...key === '0,0' && !house ? [this.meshes(sky(w), group)] : [], ...models, ...mats]).then(() => undefined);
  }

  /** Lumiere, saison et meteo du moment. */
  private weather(dt: number): void {
    const w = this.world!, t = this.target!, now = Date.now(), zoom = view.zoom.value, width = view.size.value.x / zoom, height = view.size.value.y / zoom, out = w.outdoors;
    if (out && w.season !== seasonAt(now)) { w.season = seasonAt(now); this.refresh(); }
    const p = t.mesh.position, at0 = t.near, biome = w.biome(at0.x, at0.y), v = new THREE.Vector3();
    const dark = w.map.lamps, at = (a: Actor) => ({ x: a.mesh.position.x, y: a.mesh.position.y + 8, z: a.mesh.position.z, r: a.glow || LANTERN });
    const lamps = !dark ? this.lamps : [...[...this.actors].filter(a => !a.hidden && (a.label || a.glow)).map(at), ...dark.map(l => ({ x: (l.x + 0.5) * CELL, y: w.level(l.x, l.y) * CELL, z: (l.y + 0.5) * CELL, r: l.r }))];
    // Les lumieres reellement a l'ecran, halo compris, les plus proches du centre d'abord.
    const near = lamps.flatMap(l => {
      if (Math.abs(l.x - p.x) > width * 1.5 + 80 || Math.abs(l.z - p.z) > height * 2.5 + 80) return [];
      v.set(l.x, l.y, l.z).project(this.camera);
      const sx = (v.x + 1) / 2 * width, sy = (v.y + 1) / 2 * height;
      return sx > -l.r && sx < width + l.r && sy > -l.r && sy < height + l.r && v.z < 1 ? [{ sx, sy, r: l.r, d: Math.abs(sx - width / 2) + Math.abs(sy - height / 2) }] : [];
    }).sort((a, b) => a.d - b.d);
    this.sky.lights.forEach((l, i) => { const n = near[i]; if (n) l.set(n.sx, n.sy, n.r); else l.set(0, 0, 0); });
    const sea = w.map.sea ? (v.set(p.x, p.y + 6, p.z).project(this.camera), { depth: DEPTH[biome] ?? 0.4, diver: [(v.x + 1) / 2 * width, (v.y + 1) / 2 * height] as [number, number] }) : null;
    NAPPES.value = (NAPPES.value + dt) % 3600;
    this.sky.update(dt, {
      width, height, scroll: [p.x, (p.z * Math.sin(PITCH) - p.y * Math.cos(PITCH))], light: out ? lightAt(hourAt(now)) : dark ? GLOOM : sea ? SEA_LIGHT : null, lamp: dark ? 0.95 : 0.5, sea,
      weather: out ? weatherAt(now, biome) : null, ambient: out ? ambientAt(now, biome) : CLIMATE.depths[biome] ?? null, canopy: out && biome === 'sylve',
    }, this.jumped);
    this.jumped = false;
  }

  add(a: Actor): void { this.actors.add(a); this.scene.add(a.mesh); }
  remove(a: Actor): void { this.actors.delete(a); a.dispose(); }

  /** Position a l'ecran du dessus de la tete, en pixels CSS. */
  screen(a: Actor): { x: number; y: number } {
    const v = a.mesh.position.clone().project(this.camera);
    const c = this.renderer.domElement, head = a.mesh.scale.y * Math.cos(PITCH) * 0.85 * view.zoom.value / this.renderer.getPixelRatio();
    return { x: (v.x + 1) / 2 * c.clientWidth, y: (1 - v.y) / 2 * c.clientHeight - head };
  }

  start(): void {
    this.last = performance.now();
    this.renderer.setAnimationLoop(now => {
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.onFrame(dt);
      this.blow(dt);
      for (const a of this.actors) a.update(dt);
      if (this.world) this.effects.update(dt, this.world, this.actors);
      if (this.target) {
        const { sway, mesh } = this.target, p = mesh.position.clone().sub(new THREE.Vector3(...sway, 0)), dist = view.size.value.y / view.zoom.value / (2 * Math.tan(FOV * Math.PI / 360));
        this.camera.position.set(p.x, p.y + 12 + Math.sin(PITCH) * dist, p.z + Math.cos(PITCH) * dist);
        this.camera.lookAt(p.x, p.y + 12, p.z);
        if (this.world) {
          this.background.set(this.world.map.room || this.world.map.house ? 0x000000 : (BACKGROUND[this.world.map.wild && this.world.biome(this.target.x, this.target.y) === 'cristal' ? 'souterrain' : this.world.skin(this.target.x, this.target.y)] ?? BACKGROUND.souterrain));
          this.camera.updateMatrixWorld();
          this.weather(dt);
          this.stream();
        }
      }
      this.renderer.render(this.scene, this.camera);
    });
  }

  stop(): void { this.renderer.setAnimationLoop(null); this.observer.disconnect(); this.sky.dispose(); this.renderer.dispose(); }
}
