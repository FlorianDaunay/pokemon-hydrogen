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

export const bgr555 = (v: number): [number, number, number] =>
  [v & 31, (v >> 5) & 31, (v >> 10) & 31].map(c => (c << 3) | (c >> 2)) as [number, number, number];
