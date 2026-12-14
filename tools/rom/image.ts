/** Image RGBA minimale + encodeur PNG, sans dependance. */
import zlib from 'node:zlib';

export class Image {
  readonly px: Uint8Array;
  readonly w: number;
  readonly h: number;
  constructor(w: number, h: number) { this.w = w; this.h = h; this.px = new Uint8Array(w * h * 4); }

  set(x: number, y: number, [r, g, b]: readonly number[], a = 255): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px.set([r, g, b, a], (y * this.w + x) * 4);
  }

  blit(src: Image, dx: number, dy: number): void {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4;
      if (src.px[i + 3]) this.set(dx + x, dy + y, [src.px[i], src.px[i + 1], src.px[i + 2]], src.px[i + 3]);
    }
  }

  png(): Buffer {
    const raw = Buffer.alloc(this.h * (this.w * 4 + 1));
    for (let y = 0; y < this.h; y++) raw.set(this.px.subarray(y * this.w * 4, (y + 1) * this.w * 4), y * (this.w * 4 + 1) + 1);
    const chunk = (type: string, d: Buffer) => {
      const out = Buffer.alloc(d.length + 12);
      out.writeUInt32BE(d.length, 0); out.write(type, 4, 'latin1'); d.copy(out, 8);
      out.writeUInt32BE(zlib.crc32(out.subarray(4, d.length + 8)), d.length + 8);
      return out;
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.w, 0); ihdr.writeUInt32BE(this.h, 4); ihdr[8] = 8; ihdr[9] = 6;
    return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  }
}

/** Decode un PNG 8 bits non entrelace, en palette ou RGBA. */
export function readPng(b: Buffer): Image {
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), kind = b[25], n = kind === 3 ? 1 : 4, data: Buffer[] = [];
  if (b[24] !== 8 || (kind !== 3 && kind !== 6) || b[28]) throw new Error(`PNG non géré : ${b[24]} bits, type ${kind}`);
  let colors = Buffer.alloc(0), alpha = Buffer.alloc(0);
  for (let at = 8; at < b.length;) {
    const size = b.readUInt32BE(at), name = b.toString('latin1', at + 4, at + 8), body = b.subarray(at + 8, at + 8 + size);
    if (name === 'PLTE') colors = Buffer.from(body); else if (name === 'tRNS') alpha = Buffer.from(body); else if (name === 'IDAT') data.push(body);
    at += size + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(data)), row = w * n, out = new Image(w, h);
  let up = Buffer.alloc(row);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (row + 1)], line = Buffer.from(raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1)));
    for (let i = 0; i < row; i++) {
      const l = i >= n ? line[i - n] : 0, u = up[i], c = i >= n ? up[i - n] : 0, p = l + u - c, dl = Math.abs(p - l), du = Math.abs(p - u), dc = Math.abs(p - c);
      line[i] += [0, l, u, (l + u) >> 1, dl <= du && dl <= dc ? l : du <= dc ? u : c][filter];
    }
    for (let x = 0; x < w; x++) {
      const i = line[x * n], rgb = kind === 3 ? colors.subarray(i * 3, i * 3 + 3) : line.subarray(x * 4, x * 4 + 3), a = kind === 3 ? alpha[i] ?? 255 : line[x * 4 + 3];
      if (a) out.set(x, y, [rgb[0], rgb[1], rgb[2]], a);
    }
    up = line;
  }
  return out;
}

export const bgr555 = (v: number): [number, number, number] =>
  [v & 31, (v >> 5) & 31, (v >> 10) & 31].map(c => (c << 3) | (c >> 2)) as [number, number, number];
