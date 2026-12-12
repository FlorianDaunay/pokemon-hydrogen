/** Decodage des graphismes 2D : sprites de combat (Platine/SoulSilver, Blanc) et textures BTX0 (persos, suiveurs). */
import { Image, bgr555 } from './image.ts';
import { decompress } from './nds.ts';

type Rgb = [number, number, number];

/** Section d'un fichier Nitro (NCGR, NCLR...) reperee par sa signature stockee a l'envers. */
function section(b: Buffer, magic: string): number {
  let p = b.readUInt16LE(12);
  for (let n = b.readUInt16LE(14); n > 0; n--) {
    if (b.toString('latin1', p, p + 4) === magic) return p;
    p += b.readUInt32LE(p + 4);
  }
  throw new Error(`Section ${magic} absente`);
}

export function readPalette(raw: Buffer): Rgb[] {
  const b = decompress(raw);
  const s = section(b, 'TTLP') + 8;
  const start = s + b.readUInt32LE(s + 12);
  const colors: Rgb[] = [];
  for (let p = start; p + 1 < b.length; p += 2) colors.push(bgr555(b.readUInt16LE(p)));
  return colors;
}

/**
 * Sprite de combat Gen 4 : 160x80 en 4bpp lineaire (2 poses de 80x80), chiffre par un LCRNG.
 * `fromEnd` : variante Diamant/Perle, dechiffree depuis la fin.
 */
export function gen4Battle(ncgr: Buffer, palette: Rgb[], fromEnd = false): Image {
  const start = section(ncgr, 'RAHC') + 0x20;
  const words = new Uint16Array(3200 * 2);
  const n = Math.min(words.length, (ncgr.length - start) >> 1);
  for (let i = 0; i < n; i++) words[i] = ncgr.readUInt16LE(start + i * 2);
  let key = fromEnd ? words[n - 1] : words[0];
  for (let k = 0; k < n; k++) {
    const i = fromEnd ? n - 1 - k : k;
    words[i] ^= key & 0xffff;
    key = (Math.imul(key, 0x41c64e6d) + 0x6073) >>> 0;
  }
  const img = new Image(160, 80);
  for (let i = 0; i < 160 * 80; i++) {
    const c = (words[i >> 2] >> ((i & 3) * 4)) & 15;
    if (c) img.set(i % 160, Math.floor(i / 160), palette[c]);
  }
  return img;
}

/** NCGR en tuiles 8x8 4bpp, disposees sur `cols` tuiles de large. */
export function tiled(raw: Buffer, palette: Rgb[], cols: number): Image {
  const b = decompress(raw);
  const s = section(b, 'RAHC');
  const start = s + 0x20, size = b.readUInt32LE(s + 0x18), tiles = size >> 5;
  const img = new Image(cols * 8, Math.ceil(tiles / cols) * 8);
  for (let t = 0; t < tiles; t++) for (let i = 0; i < 64; i++) {
    const c = (b[start + t * 32 + (i >> 1)] >> ((i & 1) * 4)) & 15;
    if (c) img.set((t % cols) * 8 + (i & 7), Math.floor(t / cols) * 8 + (i >> 3), palette[c]);
  }
  return img;
}

/** Decor de combat de Platine : 256x144, tuiles 8 bits rangees dans l'ordre. */
export function backdrop(raw: Buffer, palette: Rgb[]): Image {
  const b = decompress(raw), start = section(b, 'RAHC') + 0x20, img = new Image(256, 144);
  // La premiere tuile est vide : on reprend sa voisine.
  for (let t = 0; t < 576; t++) for (let i = 0; i < 64; i++) {
    const c = b[start + (t || 1) * 64 + i];
    img.set((t & 31) * 8 + (i & 7), (t >> 5) * 8 + (i >> 3), palette[c] ?? [0, 0, 0]);
  }
  return img;
}

/** Plateforme sous un Pokemon : deux blocs de 64x64 cote a cote. */
export function platform(raw: Buffer, palette: Rgb[]): Image {
  const t = tiled(raw, palette, 8), img = new Image(128, 64);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) {
    const p = (y * 64 + x) * 4;
    if (t.px[p + 3]) img.set(x + (y > 63 ? 64 : 0), y & 63, [t.px[p], t.px[p + 1], t.px[p + 2]]);
  }
  return img;
}

/** Dictionnaire Nitro G3D : noms + position des donnees. */
export function dict(b: Buffer, p: number): { name: string; at: number }[] {
  const count = b[p + 1];
  const data = p + b.readUInt16LE(p + 6);
  const stride = b.readUInt16LE(data);
  const names = data + b.readUInt16LE(data + 2);
  return Array.from({ length: count }, (_, i) => ({
    name: b.toString('latin1', names + i * 16, names + i * 16 + 16).replace(/\0.*$/, ''),
    at: data + 4 + i * stride,
  }));
}

export interface Texture { name: string; w: number; h: number; image: (palette: string | number) => Image }
export interface TextureSet { textures: Texture[]; palettes: string[] }

/** Bloc TEX0, seul dans un BTX0 ou embarque dans un modele BMD0. */
export function readTextures(b: Buffer): TextureSet {
  const blocks = b.readUInt16LE(14);
  let t = -1;
  for (let i = 0; i < blocks; i++) {
    const at = b.readUInt32LE(16 + i * 4);
    if (b.toString('latin1', at, at + 4) === 'TEX0') t = at;
  }
  if (t < 0) return { textures: [], palettes: [] };
  const texData = t + b.readUInt32LE(t + 0x14), blkData = t + b.readUInt32LE(t + 0x24);
  const blkPal = t + b.readUInt32LE(t + 0x28), palData = t + b.readUInt32LE(t + 0x38);
  const pals = dict(b, t + b.readUInt32LE(t + 0x34));
  const palAt = (p: string | number) => {
    const e = typeof p === 'number' ? pals[p] : pals.find(x => x.name === p);
    return e ? palData + b.readUInt16LE(e.at) * 8 : palData;
  };
  const textures = dict(b, t + b.readUInt16LE(t + 0x0e)).map(({ name, at }): Texture => {
    const par = b.readUInt32LE(at);
    const w = 8 << ((par >> 20) & 7), h = 8 << ((par >> 23) & 7), fmt = (par >> 26) & 7, clear0 = (par >> 29) & 1;
    const off = (par & 0xffff) * 8;
    return { name, w, h, image: (p) => {
      const img = new Image(w, h), pal = palAt(p);
      const col = (i: number) => bgr555(pal + i * 2 + 1 < b.length ? b.readUInt16LE(pal + i * 2) : 0);
      if (fmt === 5) return compressed(b, blkData + off, blkPal + off / 2, pal, img);
      for (let i = 0; i < w * h; i++) {
        const x = i % w, y = (i / w) | 0, d = texData + off;
        if (fmt === 7) { const v = b.readUInt16LE(d + i * 2); if (v & 0x8000) img.set(x, y, bgr555(v)); continue; }
        if (fmt === 1) { const v = b[d + i]; img.set(x, y, col(v & 31), Math.round((v >> 5) * 255 / 7)); continue; }
        if (fmt === 6) { const v = b[d + i]; img.set(x, y, col(v & 7), Math.round((v >> 3) * 255 / 31)); continue; }
        const c = fmt === 2 ? (b[d + (i >> 2)] >> ((i & 3) * 2)) & 3 : fmt === 3 ? (b[d + (i >> 1)] >> ((i & 1) * 4)) & 15 : b[d + i];
        if (c || !clear0) img.set(x, y, col(c));
      }
      return img;
    } };
  });
  return { textures, palettes: pals.map(p => p.name) };
}

/** Format 5 : blocs 4x4 compresses. */
function compressed(b: Buffer, data: number, info: number, pal: number, img: Image): Image {
  const bw = img.w / 4;
  for (let k = 0; k < bw * img.h / 4; k++) {
    const bits = b.readUInt32LE(data + k * 4), inf = b.readUInt16LE(info + k * 2);
    const base = pal + (inf & 0x3fff) * 4, mode = inf >> 14;
    const col = (i: number): Rgb => bgr555(base + i * 2 + 1 < b.length ? b.readUInt16LE(base + i * 2) : 0);
    const mix = (x: Rgb, y: Rgb, m: number, n: number) => x.map((v, i) => (v * m + y[i] * n) >> 3) as Rgb;
    const c0 = col(0), c1 = col(1);
    const c: (Rgb | null)[] = mode === 0 ? [c0, c1, col(2), null] : mode === 1 ? [c0, c1, mix(c0, c1, 4, 4), null]
      : mode === 2 ? [c0, c1, col(2), col(3)] : [c0, c1, mix(c0, c1, 5, 3), mix(c0, c1, 3, 5)];
    for (let i = 0; i < 16; i++) {
      const v = c[(bits >>> (i * 2)) & 3];
      if (v) img.set((k % bw) * 4 + (i & 3), Math.floor(k / bw) * 4 + (i >> 2), v);
    }
  }
  return img;
}

/** Pose fixe Gen 5 : 96x96, assemblee a partir de quatre blocs materiels (64x64, 32x64, 64x32, 32x32). */
export function gen5Battle(raw: Buffer, palette: Rgb[]): Image {
  const strip = tiled(raw, palette, 1);
  const img = new Image(96, 96);
  let tile = 0;
  for (const [x, y, w, h] of [[0, 0, 8, 8], [64, 0, 4, 8], [0, 64, 8, 4], [64, 64, 4, 4]])
    for (let t = 0; t < w * h; t++, tile++) for (let i = 0; i < 64; i++) {
      const p = (tile * 64 + i) * 4;
      if (strip.px[p + 3]) img.set(x + (t % w) * 8 + (i & 7), y + Math.floor(t / w) * 8 + (i >> 3), [strip.px[p], strip.px[p + 1], strip.px[p + 2]]);
    }
  return img;
}
