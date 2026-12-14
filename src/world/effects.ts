/** Remous et gouttelettes dans l'eau, brins qui volent et pieds caches dans les hautes herbes, pour tous les personnages. */
import * as THREE from 'three';
import type { Pack } from './assets.ts';
import { PITCH, plate } from './flat.ts';
import type { World } from './map.ts';
import type { Actor } from './scene.ts';

type Plate = ReturnType<typeof plate>;
interface Bit { mesh: Plate; v: [number, number, number]; life: number; span: number; floor: number }
interface Trace { steps: number; cover: Plate; skin: string; next: number }
const DROPS = [0xffffff, 0xd8f2ff, 0xa8dcff], SPARKS = [0xfff0a0, 0xffb040, 0xf06020], MOST = 160;
/** Hauteur d'herbe devant les pieds, en pixels. */
const GRASS = 8;

/** Anneau ecrase, en pixels. */
function ring(): THREE.Texture {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, w = 24, h = 10;
  c.width = w; c.height = h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot((x - 11.5) / 11.5, (y - 4.5) / 4.5);
    if (d > 0.78 && d <= 1) { g.fillStyle = y < 4 ? '#dff4ff' : '#ffffff'; g.fillRect(x, y, 1, 1); }
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Effects {
  private bits: Bit[] = [];
  private rings: { mesh: Plate; life: number; span: number }[] = [];
  private traces = new Map<Actor, Trace>();
  private circle = ring();
  private blades = new Map<string, THREE.Color[]>();
  private scene: THREE.Scene;
  private pack: Pack;

  constructor(scene: THREE.Scene, pack: Pack) { this.scene = scene; this.pack = pack; }

  update(dt: number, world: World, actors: Set<Actor>): void {
    for (const [a, t] of this.traces) if (!actors.has(a)) { this.drop(t.cover); this.traces.delete(a); }
    for (const a of actors) this.follow(dt, world, a);
    this.bits = this.bits.filter(b => {
      b.life += dt;
      b.v[1] -= 130 * dt;
      const p = b.mesh.position;
      p.set(p.x + b.v[0] * dt, p.y + b.v[1] * dt, p.z + b.v[2] * dt);
      if (b.life < b.span && p.y > b.floor) return true;
      this.drop(b.mesh);
      return false;
    });
    this.rings = this.rings.filter(r => {
      r.life += dt;
      const k = r.life / r.span, size = 0.55 + k * 0.75;
      r.mesh.scale.set(24 * size, 10 * size / Math.cos(PITCH), 1);
      r.mesh.material.opacity = 0.8 * (1 - k);
      if (k < 1) return true;
      this.drop(r.mesh);
      return false;
    });
  }

  private follow(dt: number, w: World, a: Actor): void {
    let t = this.traces.get(a);
    if (!t) this.traces.set(a, t = { steps: a.steps, cover: plate(null, 0xffffff, 16, GRASS), skin: '', next: Math.random() });
    const p = a.mesh.position, x = Math.floor(p.x / 16), y = Math.floor(p.z / 16), shown = a.mesh.visible, stepped = a.steps !== t.steps;
    t.steps = a.steps;
    // Le cavalier ne touche pas l'eau : seule sa monture eclabousse.
    const wet = shown && !a.lift && !a.up && !w.map.sea && w.wet(x, y), tall = shown && !a.lift && !a.up && w.terrain(x, y) === 'tall';
    t.cover.visible = tall;
    if (tall) {
      const skin = w.skin(x, y);
      if (!t.cover.parent) this.scene.add(t.cover);
      if (skin !== t.skin) void this.dress(t, skin);
      t.cover.position.set(p.x, w.level(x, y) * 16 + 0.4, p.z + 1.2);
      if (stepped) this.burst(p, this.blades.get(skin) ?? [], 5, [2, 2], 32, w.level(x, y) * 16);
    }
    if (wet) {
      if (stepped) { this.burst(p, (w.hot(x, y) ? SPARKS : DROPS).map(c => new THREE.Color(c)), 7, [1, 2], 48, p.y - 2); t.next = 0; }
      if ((t.next -= dt) <= 0) { t.next = 1.1 + Math.random() * 0.5; this.ripple(p); }
    }
  }

  private ripple(at: THREE.Vector3): void {
    const mesh = plate(this.circle, 0xffffff, 24, 10, true);
    mesh.position.set(at.x, at.y - 1.5, at.z + 0.8);
    mesh.renderOrder = 4;
    this.scene.add(mesh);
    this.rings.push({ mesh, life: 0, span: 0.9 });
  }

  private burst(at: THREE.Vector3, colors: THREE.Color[], n: number, [w, h]: [number, number], up: number, floor: number): void {
    if (!colors.length) return;
    for (let k = 0; k < n && this.bits.length < MOST; k++) {
      const mesh = plate(null, 0xffffff, w, h), side = Math.random() * 2 - 1;
      mesh.material.color.copy(colors[Math.floor(Math.random() * colors.length)]);
      mesh.position.set(at.x + side * 7, at.y + 1 + Math.random() * 3, at.z + 1.5);
      this.scene.add(mesh);
      this.bits.push({ mesh, v: [side * 26, up * (0.6 + Math.random() * 0.6), (Math.random() - 0.5) * 8], life: 0, span: 0.7, floor });
    }
  }

  /** Bas de la touffe d'herbe du biome, et ses couleurs. */
  private async dress(t: Trace, skin: string): Promise<void> {
    t.skin = skin;
    const src = await this.pack.texture(`sol/${skin}-herbes.png`), img = src.image as HTMLImageElement;
    if (!this.blades.has(skin)) {
      const c = document.createElement('canvas'), g = c.getContext('2d')!;
      c.width = img.width; c.height = img.height;
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, found = new Map<string, THREE.Color>();
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) found.set(`${d[i]},${d[i + 1]},${d[i + 2]}`, new THREE.Color().setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace));
      this.blades.set(skin, [...found.values()]);
    }
    if (t.skin !== skin) return;
    const map = src.clone();
    map.wrapS = THREE.RepeatWrapping;
    map.repeat.set(16 / img.width, GRASS / img.height);
    t.cover.material.map?.dispose();
    t.cover.material.map = map;
    t.cover.material.needsUpdate = true;
  }

  private drop(m: Plate): void { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
  clear(): void { for (const b of [...this.bits, ...this.rings]) this.drop(b.mesh); this.bits = []; this.rings = []; }
}
