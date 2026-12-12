import * as THREE from 'three';
import type { Dir } from '../game/types.ts';
import type { Pack } from './assets.ts';
import { DELTA, type Prop, type PropKind, type World } from './map.ts';
import type { Puzzle } from './puzzle.ts';
import { ambientAt, hourAt, lightAt, seasonAt, weatherAt } from './climate.ts';
import { Sky } from './sky.ts';
import { buildTerrain, CELL, sky, type Builder } from './terrain.ts';

const CHUNK = 32;
/** Paillasson des sorties. */
const MAT = 78;
/** Distance a laquelle les blocs sont prepares, en cases. */
const REACH = 36;
/** Couleur du sol de chaque biome : fond de l'image, qui masque les jointures d'un pixel entre cases. */
const BACKGROUND: Record<string, number> = {
  prairie: 0x52ff94, automne: 0xaebf56, calcaire: 0xcedb8a, marais: 0x7fa095, gorge: 0xbfa67f, dorsale: 0x8c9099, cristal: 0xd3cee9, canyon: 0xd19a6b, volcan: 0x665c5c, neige: 0xf8ffff, 'arene-roche': 0x78bef4, 'arene-ciel': 0x78bef4, 'souterrain-roc': 0x241f2a, souterrain: 0x241f2a, egouts: 0x241f2a,
};
/** Inclinaison de la camera vers le sol. */
const PITCH = 0.92;
const FOV = 24;
/** Taille de l'image, en pixels reels, et nombre de pixels reels par pixel de sprite (toujours entier). */
const view = { size: { value: new THREE.Vector2(1, 1) }, zoom: { value: 1 } };

/**
 * Personnages dessines a taille constante et cales sur les pixels : la perspective ne les deforme jamais.
 * Seule leur profondeur reste celle d'un plan vertical, pour passer correctement devant ou derriere le decor.
 */
function flat(this: THREE.Material, shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.uniforms.viewSize = view.size;
  shader.uniforms.viewZoom = view.zoom;
  shader.vertexShader = 'uniform vec2 viewSize;\nuniform float viewZoom;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    vec4 foot = projectionMatrix * modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec2 size = vec2(modelMatrix[0][0], modelMatrix[1][1] * ${Math.cos(PITCH).toFixed(6)});
    vec2 at = floor((foot.xy / foot.w * 0.5 + 0.5) * viewSize + 0.5) + floor(position.xy * size * viewZoom + 0.5);
    gl_Position = vec4(at / viewSize * 2.0 - 1.0, gl_Position.z / gl_Position.w, 1.0);`);
}
const AIR = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false });
let starMap: THREE.Texture | null = null;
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
  private from = [0, 0]; private to = [0, 0]; private t = 1; private duration = 1; private steps = 0;
  world: World;
  /** Absent de la scene : autre map, condition non remplie. */
  hidden = false;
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
    if (!info) return;
    const tex = (await pack.texture(`char/${char}.png`)).clone();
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
    this.x = x; this.y = y; this.dir = dir; this.from = this.to = [x, y]; this.t = 1;
    this.update(0);
  }

  walk(x: number, y: number, dir: Dir, seconds: number, running = false): void {
    if (x === this.x && y === this.y) { this.dir = dir; return; }
    this.from = this.moving ? this.shown() : [this.x, this.y];
    this.to = [x, y]; this.x = x; this.y = y; this.dir = dir; this.running = running;
    this.t = 0; this.duration = seconds; this.steps++;
  }

  /** Rebord franchi : la marche devient un saut, y compris pour les suiveurs et les autres joueurs. */
  private get hop(): number {
    const [ax, ay] = this.from.map(Math.round), [bx, by] = this.to;
    const drops = !this.world.stairs(ax, ay) && !this.world.stairs(bx, by) && this.world.level(ax, ay) > this.world.level(bx, by) && Math.abs(ax - bx) + Math.abs(ay - by) === 1;
    return drops ? Math.sin(this.t * Math.PI) * 12 : 0;
  }

  private shown(): number[] { return [0, 1].map(i => this.from[i] + (this.to[i] - this.from[i]) * this.t); }

  update(dt: number): void {
    this.mesh.visible = this.ready && !this.hidden;
    this.t = Math.min(1, this.t + dt / this.duration);
    const [x, y] = this.shown();
    const ha = this.world.standing(Math.round(this.from[0]), Math.round(this.from[1])), hb = this.world.standing(this.to[0], this.to[1]);
    this.mesh.position.set((x + 0.5) * CELL, (ha + (hb - ha) * this.t) * CELL + 0.5 + this.hop, (y + 0.85) * CELL);
    this.twinkle();
    const map = this.mesh.material.map;
    if (!map) return;
    const d = DIRS.indexOf(this.dir);
    let f: number;
    if (this.frames >= 16) {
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
  /** Batiments eclaires la nuit. */
  private lamps: { x: number; y: number; z: number; r: number }[] = [];
  private jumped = true;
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
    const size = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.getDrawingBufferSize(view.size.value);
      // Environ 13 cases visibles en hauteur, comme sur DS.
      view.zoom.value = Math.max(1, Math.round(view.size.value.y / (13 * CELL)));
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
      const map = (await this.pack.texture(path)).clone();
      map.wrapS = mode(0); map.wrapT = mode(1);
      m = new THREE.MeshBasicMaterial({ map, alphaTest: opacity < 1 ? 0.05 : 0.5, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });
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
      const img = mat.map!.image as HTMLImageElement;
      group.add(new THREE.Mesh(Scene.geometry(pos, uv, img.width, img.height), mat));
    }
  }

  private async model(dir: string, x: number, y: number, z: number, group: THREE.Group): Promise<void> {
    for (const m of await this.pack.model(dir)) {
      const mat = m.texture ? await this.material(`${dir}/${m.texture}.png`, m.alpha, m.repeat, m.flip)
        : new THREE.MeshBasicMaterial({ color: new THREE.Color(...m.color.slice(0, 3)), transparent: m.alpha < 1, opacity: m.alpha, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(Scene.geometry(m.pos, m.uv, ...m.size), mat);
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
    this.lamps = w.outdoors ? w.map.props.flatMap(p => { const k = this.kinds[p.model]; return k.passage ? [] : [{ x: (p.x + (k.entry ? k.entry[0] + 0.5 : k.w / 2)) * CELL, y: w.level(p.x, p.y) * CELL + 10, z: (p.y + k.h) * CELL, r: 20 + k.w * 4 }]; }) : [];
    for (const p of w.map.props) {
      const key = `${Math.floor(p.x / CHUNK)},${Math.floor(p.y / CHUNK)}`;
      this.props.set(key, [...this.props.get(key) ?? [], p]);
    }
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
    for (const s of w.map.winds ?? []) {
      const [dx, dy] = DELTA[s.dir];
      let length = 0;
      while (length < s.length && seen.wind(s.x + dx * length, s.y + dy * length) === s.dir) length++;
      for (let i = 0; i < length * 2; i++) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(dx ? 13 : 1.4, dy ? 13 : 1.4).rotateX(-Math.PI / 2), AIR);
        this.scene.add(mesh);
        this.air.push({ mesh, length, at: (i * 0.5 + (i * 0.37) % 0.5) % length, dir: s.dir, x: s.x, y: s.y });
      }
    }
  }

  private blow(dt: number): void {
    this.air.forEach((a, i) => {
      a.at = (a.at + dt * 7) % a.length;
      const [dx, dy] = DELTA[a.dir], side = ((i * 0.618) % 1) * 12 - 6;
      a.mesh.position.set((a.x + 0.5 + dx * (a.at - 0.5)) * CELL + (dy ? side : 0), this.world!.level(a.x, a.y) * CELL + 3 + (i * 5) % 9, (a.y + 0.5 + dy * (a.at - 0.5)) * CELL + (dx ? side : 0));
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
    const { x, y } = this.target, { width, height } = this.world.map, out: [number, number][] = [];
    for (let cy = Math.floor((y - REACH) / CHUNK); cy <= Math.floor((y + REACH) / CHUNK); cy++)
      for (let cx = Math.floor((x - REACH) / CHUNK); cx <= Math.floor((x + REACH) / CHUNK); cx++)
        if (cx >= 0 && cy >= 0 && cx * CHUNK < width && cy * CHUNK < height) out.push([cx, cy]);
    return out;
  }

  /** Au plus un bloc construit par image, et ceux qui sont loin sont liberes. */
  private stream(): void {
    const { x, y } = this.target!;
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
    const b = buildTerrain(w, cx * CHUNK, cy * CHUNK, Math.min((cx + 1) * CHUNK, w.map.width), Math.min((cy + 1) * CHUNK, w.map.height));
    const models = (this.props.get(key) ?? []).flatMap(p => {
      const k = this.kinds[p.model];
      const X = (p.x + k.w / 2) * CELL, Y = w.level(p.x, p.y) * CELL, Z = (p.y + k.h / 2 + (k.offsetY ?? 0)) * CELL;
      return [this.model(`building/${k.building}`, X, Y, Z, group), ...k.door ? [this.model(`building/${k.door[0]}`, X + k.door[1], Y + k.door[2], Z + k.door[3], group)] : []];
    });
    const mats = (w.map.exits ?? []).map(e => this.model(`building/${MAT}`, (e.x + 0.5) * CELL, w.level(e.x, e.y) * CELL + 0.6, (e.y + 0.5) * CELL, group));
    return Promise.all([this.meshes(b, group), ...key === '0,0' ? [this.meshes(sky(w), group)] : [], ...models, ...mats]).then(() => undefined);
  }

  /** Lumiere, saison et meteo du moment. */
  private weather(dt: number): void {
    const w = this.world!, t = this.target!, now = Date.now(), zoom = view.zoom.value, width = view.size.value.x / zoom, height = view.size.value.y / zoom, out = w.outdoors;
    if (out && w.season !== seasonAt(now)) { w.season = seasonAt(now); this.refresh(); }
    const p = t.mesh.position, biome = w.biome(t.x, t.y), v = new THREE.Vector3();
    const near = this.lamps.filter(l => Math.abs(l.x - p.x) < width * 0.7 + 60 && Math.abs(l.z - p.z) < height + 60).sort((a, b) => Math.abs(a.x - p.x) + Math.abs(a.z - p.z) - Math.abs(b.x - p.x) - Math.abs(b.z - p.z));
    this.sky.lights.forEach((l, i) => {
      const n = near[i];
      if (!n) return void l.set(0, 0, 0);
      v.set(n.x, n.y, n.z).project(this.camera);
      l.set((v.x + 1) / 2 * width, (v.y + 1) / 2 * height, n.r);
    });
    this.sky.update(dt, {
      width, height, scroll: [p.x, (p.z * Math.sin(PITCH) - p.y * Math.cos(PITCH))], light: out ? lightAt(hourAt(now)) : null,
      weather: out ? weatherAt(now, biome) : null, ambient: out ? ambientAt(now, biome) : null,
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
      if (this.target) {
        const p = this.target.mesh.position, dist = view.size.value.y / view.zoom.value / (2 * Math.tan(FOV * Math.PI / 360));
        this.camera.position.set(p.x, p.y + 12 + Math.sin(PITCH) * dist, p.z + Math.cos(PITCH) * dist);
        this.camera.lookAt(p.x, p.y + 12, p.z);
        if (this.world) {
          this.background.set(this.world.map.room ? 0x000000 : BACKGROUND[this.world.map.wild ? 'souterrain' : this.world.skin(this.target.x, this.target.y)]);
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
