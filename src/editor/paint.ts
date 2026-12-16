/** Dessin vu de dessus, avec les textures du jeu. De loin : un pixel par case. */
import { drawMap, GROUND } from '../ui/map.tsx';
import type { Pack } from '../world/assets.ts';
import { BIOMES, TERRAINS, World, type PropKind } from '../world/map.ts';
import { drawn } from '../world/tiles.ts';
import { BUSH, ROCK, TREE } from '../world/terrain.ts';
import type { Clip, Layer, MapDoc, Picked } from './mapdoc.ts';
import { GUARDIANS } from '../game/legends.ts';
import { ZONES } from '../game/zones.ts';

export interface View { /** Pixels par case. */ scale: number; /** Case du coin haut gauche. */ x: number; y: number }
export interface Overlay {
  layer: Layer | null;
  hover: [number, number] | null;
  size: number;
  /** Rectangle en cours ou selection, coins inclus. */
  box: [number, number, number, number] | null;
  clip: Clip | null;
  picked: Picked | null;
}
/** En dessous, on affiche la vue d'ensemble. */
const FAR = 8;
const areaColor = (c: string) => c === '.' ? '128 128 128' : `${[0, 1, 2].map(i => Math.round(128 + 120 * Math.sin(c.charCodeAt(0) * 2.4 + i * 2.1))).join(' ')}`;
const heightColor = (l: number) => `${Math.min(255, 40 + l * 34)} ${Math.min(255, 60 + l * 18)} ${Math.max(0, 200 - l * 28)}`;

export class Painter {
  private images = new Map<string, HTMLImageElement | null>();
  private far = document.createElement('canvas');
  private farOf = -1;
  private pack: Pack;
  private kinds: Record<string, PropKind>;
  private redraw: () => void;

  constructor(pack: Pack, kinds: Record<string, PropKind>, redraw: () => void) { this.pack = pack; this.kinds = kinds; this.redraw = redraw; }

  /** Image du pack, ou null tant qu'elle n'est pas chargee. */
  private image(path: string): HTMLImageElement | HTMLCanvasElement | null {
    const own = drawn(path.slice(4, -4));
    if (own) return own;
    const got = this.images.get(path);
    if (got !== undefined) return got?.complete ? got : null;
    if (!this.pack.has(path)) { this.images.set(path, null); return null; }
    const i = new Image();
    i.onload = this.redraw;
    i.src = this.pack.url(path);
    this.images.set(path, i);
    return null;
  }

  private tint(doc: MapDoc, layer: Layer, x: number, y: number): string | null {
    const c = doc.get(layer, x, y);
    return layer === 'areas' ? areaColor(c) : layer === 'heights' ? heightColor(parseInt(c, 36)) : layer === 'biomes' ? GROUND[BIOMES[c]]?.join(' ') ?? null : null;
  }

  draw(g: CanvasRenderingContext2D, doc: MapDoc, version: number, view: View, over: Overlay): void {
    const { width: W, height: H } = g.canvas, { scale: s } = view;
    const px = (x: number) => Math.round((x - view.x) * s), py = (y: number) => Math.round((y - view.y) * s);
    const x0 = Math.max(0, Math.floor(view.x)), y0 = Math.max(0, Math.floor(view.y)), x1 = Math.min(doc.w, Math.ceil(view.x + W / s)), y1 = Math.min(doc.h, Math.ceil(view.y + H / s));
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#20262b';
    g.fillRect(0, 0, W, H);
    if (s < FAR) {
      if (this.farOf !== version) {
        this.far.width = doc.w; this.far.height = doc.h;
        this.far.getContext('2d')!.putImageData(drawMap(new World(doc.toMap(), this.kinds)), 0, 0);
        this.farOf = version;
      }
      g.drawImage(this.far, px(0), py(0), Math.round(doc.w * s), Math.round(doc.h * s));
    } else this.cells(g, doc, x0, y0, x1, y1, px, py, s);

    if (over.layer && ['areas', 'heights', 'biomes'].includes(over.layer)) {
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${Math.round(s * 0.5)}px sans-serif`;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        // Cases voisines de meme couleur dessinees d'un bloc.
        const c = this.tint(doc, over.layer, x, y), from = x;
        while (x + 1 < x1 && this.tint(doc, over.layer, x + 1, y) === c) x++;
        if (c) { g.fillStyle = `rgb(${c} / .5)`; g.fillRect(px(from), py(y), px(x + 1) - px(from), py(y + 1) - py(y)); }
        if (over.layer === 'heights' && s >= 18) { g.fillStyle = '#fff'; for (let i = from; i <= x; i++) g.fillText(String(parseInt(doc.get('heights', i, y), 36)), px(i) + s / 2, py(y) + s / 2); }
      }
    }
    if (over.layer === 'cover' || s >= FAR) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (doc.get('cover', x, y) === '#') {
      g.strokeStyle = 'rgb(210 30 40 / .8)'; g.lineWidth = 1;
      g.strokeRect(px(x) + 0.5, py(y) + 0.5, s - 1, s - 1);
      g.beginPath(); g.moveTo(px(x), py(y)); g.lineTo(px(x + 1), py(y + 1)); g.stroke();
    }
    this.things(g, doc, px, py, s, over.picked, [x0, y0, x1, y1]);

    const frame = (a: number, b: number, c: number, d: number, color: string) => {
      g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeRect(px(a), py(b), px(c) - px(a), py(d) - py(b));
      g.lineWidth = 1.5; g.strokeStyle = color; g.strokeRect(px(a), py(b), px(c) - px(a), py(d) - py(b));
    };
    if (over.box) frame(over.box[0], over.box[1], over.box[2] + 1, over.box[3] + 1, '#ffe14d');
    if (over.hover) {
      const [x, y] = over.hover;
      if (over.clip) frame(x, y, x + over.clip.w, y + over.clip.h, '#7df');
      else { const o = over.size >> 1; frame(x - o, y - o, x - o + over.size, y - o + over.size, '#fff'); }
    }
  }

  private cells(g: CanvasRenderingContext2D, doc: MapDoc, x0: number, y0: number, x1: number, y1: number, px: (x: number) => number, py: (y: number) => number, s: number): void {
    const put = (path: string, x: number, y: number, plainColor: string) => {
      const i = this.image(`sol/${path}.png`), X = px(x), Y = py(y), w = px(x + 1) - X, h = py(y + 1) - Y;
      if (i) g.drawImage(i, x * 16 % i.width, y * 16 % i.height, 16, 16, X, Y, w, h); else { g.fillStyle = plainColor; g.fillRect(X, Y, w, h); }
    };
    const level = (x: number, y: number) => doc.inside(x, y) ? parseInt(doc.get('heights', x, y), 36) : 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const t = TERRAINS[doc.get('terrain', x, y)], b = BIOMES[doc.get('biomes', x, y)] ?? 'prairie', color = `rgb(${GROUND[b]?.join(' ') ?? '120 120 120'})`;
      if (t === 'water') put('eau', x, y, 'rgb(72 158 214)');
      else if (t === 'lava') put('lave', x, y, 'rgb(240 92 30)');
      else if (t === 'void') put('ciel', x, y, '#78bef4');
      else {
        put(`${b}-sol`, x, y, color);
        const extra = t === 'path' ? 'chemin' : t === 'beach' ? 'sable' : t === 'bridge' ? 'pont' : t === 'tall' ? `${b}-herbes` : t === 'flower' ? 'fleurs' : null;
        if (extra) put(extra, x, y, 'rgb(255 240 190 / .6)');
        if (t === 'up' || t === 'down' || t === 'left' || t === 'right') {
          const X = px(x), Y = py(y), tall = t === 'up' || t === 'down';
          g.fillStyle = 'rgb(225 205 165)'; g.fillRect(X, Y, s, s);
          g.fillStyle = 'rgb(130 100 70)';
          for (let k = 0; k < 4; k++) if (tall) g.fillRect(X, Y + s * k / 4, s, s / 12); else g.fillRect(X + s * k / 4, Y, s / 12, s);
          g.fillStyle = '#b02020'; g.font = `bold ${Math.round(s * 0.7)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText({ up: '↑', down: '↓', left: '←', right: '→' }[t], X + s / 2, Y + s / 2);
        }
      }
    }
    // Rebords : bande sombre au pied, d'autant plus marquee que la falaise est haute.
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const l = level(x, y), X = px(x), Y = py(y);
      const drop = (d: number) => `rgb(50 30 20 / ${Math.min(0.85, 0.4 + d * 0.15)})`;
      const n = level(x, y - 1) - l, w = level(x - 1, y) - l, e = level(x + 1, y) - l, so = level(x, y + 1) - l;
      if (n > 0) { g.fillStyle = drop(n); g.fillRect(X, Y, s, s * 0.35); }
      if (w > 0) { g.fillStyle = drop(w); g.fillRect(X, Y, s * 0.15, s); }
      if (e > 0 && x + 1 < doc.w) { g.fillStyle = drop(e); g.fillRect(X + s * 0.85, Y, s * 0.15, s); }
      if (so > 0 && y + 1 < doc.h) { g.fillStyle = drop(so); g.fillRect(X, Y + s * 0.9, s, s * 0.1); }
    }
    for (let y = y0 - 1; y < y1 + 1; y++) for (let x = x0 - 1; x < x1; x++) {
      const c = doc.get('cover', x, y);
      if (!c || c === '.' || c === '#') continue;
      const i = this.image(`sol/${BIOMES[doc.get('biomes', x, y)] ?? 'prairie'}-${c}.png`), k = s / 16;
      if (i) for (const [xa, xb, yn, zn, yf, zf, ua, ub, vn, vf] of c === 'R' ? ROCK : c === 'b' ? BUSH : TREE) {
        const top = zf - yf * 0.7, low = zn - yn * 0.7;
        g.drawImage(i, ua, vf, ub - ua, vn - vf, px(x) + xa * k, py(y) + top * k, (xb - xa) * k, (low - top) * k);
      }
    }
  }

  private things(g: CanvasRenderingContext2D, doc: MapDoc, px: (x: number) => number, py: (y: number) => number, s: number, picked: Picked | null, [x0, y0, x1, y1]: number[]): void {
    const { props, npcs, spawns, places } = doc.things, seen = (x: number, y: number) => x >= x0 - 8 && y >= y0 - 8 && x < x1 + 8 && y < y1 + 8;
    const label = (text: string, X: number, Y: number, size = 12) => {
      g.font = `${size}px "Trebuchet MS", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 3; g.strokeStyle = '#fff'; g.strokeText(text, X, Y); g.fillStyle = '#14232a'; g.fillText(text, X, Y);
    };
    props.forEach((p, i) => {
      if (!seen(p.x, p.y)) return;
      const k = this.kinds[p.model], X = px(p.x), Y = py(p.y), w = k.w * s, h = k.h * s, on = picked?.kind === 'props' && picked.index === i;
      g.fillStyle = k.passage ? 'rgb(40 30 50 / .85)' : k.interior ? 'rgb(214 90 70 / .85)' : 'rgb(90 130 170 / .85)'; g.fillRect(X, Y, w, h);
      g.strokeStyle = on ? '#ffe14d' : '#14232a'; g.lineWidth = on ? 3 : 1; g.strokeRect(X + 0.5, Y + 0.5, w - 1, h - 1);
      g.fillStyle = '#fff5c0';
      for (const e of k.entry ?? []) g.fillRect(X + e * s, Y + h - s * 0.4, s, s * 0.4);
      if (s >= FAR) label(k.name, X + w / 2, Y + h / 2, Math.min(13, s * 0.9));
    });
    npcs.forEach((n, i) => {
      if (!seen(n.x, n.y) || s < 4) return;
      const c = this.pack.chars[n.char], img = this.image(`char/${n.char}.png`), X = px(n.x), Y = py(n.y), on = picked?.kind === 'npcs' && picked.index === i, k = s / 16;
      if (n.sight) {
        const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[n.dir];
        g.fillStyle = 'rgb(230 40 40 / .25)';
        for (let d = 1; d <= n.sight.range; d++) g.fillRect(px(n.x + dx * d), py(n.y + dy * d), s, s);
      }
      g.strokeStyle = on ? '#ffe14d' : n.trainer ? '#d02030' : '#2060d0'; g.lineWidth = on ? 3 : 2; g.strokeRect(X + 1, Y + 1, s - 2, s - 2);
      const row = { up: 0, down: 1, left: 2, right: 3 }[n.dir], f = !c ? 0 : c.frames >= 16 ? row * 4 : c.frames === 8 ? row * 2 : 0;
      if (c && img) g.drawImage(img, f * c.w, 0, c.w, c.h, X + s / 2 - c.w * k / 2, Y + s * 0.95 - c.h * k, c.w * k, c.h * k);
    });
    spawns.forEach((p, i) => {
      const X = px(p.x) + s / 2, Y = py(p.y) + s / 2, r = Math.max(6, s * 0.4);
      g.beginPath(); g.arc(X, Y, r, 0, 7); g.fillStyle = '#2fae4a'; g.fill(); g.lineWidth = 3; g.strokeStyle = picked?.kind === 'spawns' && picked.index === i ? '#ffe14d' : '#fff'; g.stroke();
      if (s >= FAR) label(`Départ : ${p.name}`, X, Y - r - 8);
    });
    // Ce qui ne s'edite pas ici mais compte pour le jeu : plongees, courants, ponts suspendus, veilleuses, legendaires.
    const m = doc.base, zone = (a: { x: number; y: number; w: number; h: number }, color: string, text: string) => {
      if (!seen(a.x, a.y) && !seen(a.x + a.w, a.y + a.h)) return;
      g.setLineDash([6, 4]); g.lineWidth = 2; g.strokeStyle = color; g.strokeRect(px(a.x) + 1, py(a.y) + 1, a.w * s - 2, a.h * s - 2); g.setLineDash([]);
      if (s >= 4) label(text, px(a.x) + a.w * s / 2, py(a.y) + 8, 11);
    };
    for (const d of m.dives ?? []) zone(d, '#33d0ff', `Plongée : ${d.id}`);
    for (const c of m.currents ?? []) zone(c, '#ff9a2e', `Courant : ${c.badges} badges`);
    for (const d of m.decks ?? []) zone(d, '#b07a40', 'Pont suspendu');
    const pin = (x: number, y: number, color: string, text: string) => {
      if (!seen(x, y)) return;
      const X = px(x) + s / 2, Y = py(y) + s / 2, r = Math.max(5, s * 0.35);
      g.beginPath(); g.moveTo(X, Y - r); g.lineTo(X + r, Y); g.lineTo(X, Y + r); g.lineTo(X - r, Y); g.closePath(); g.fillStyle = color; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
      if (s >= 6) label(text, X, Y - r - 8, 11);
    };
    if (m.id === 'atomia') for (const z of ZONES) pin(z.x, z.y, '#b05ce0', `Veilleuse : ${z.name}`);
    for (const l of GUARDIANS.filter(q => q.map === m.id)) pin(l.x, l.y, '#e0b020', `Légendaire : ${l.id}`);
    places.forEach((p, i) => {
      const X = px(p.x) + s / 2, Y = py(p.y) + s / 2, on = picked?.kind === 'places' && picked.index === i;
      g.fillStyle = on ? '#ffe14d' : '#fff'; g.strokeStyle = '#14232a'; g.lineWidth = 2;
      g.beginPath(); g.rect(X - 4, Y - 4, 8, 8); g.fill(); g.stroke();
      label(p.name, X, Y + 13, 13);
    });
  }
}
