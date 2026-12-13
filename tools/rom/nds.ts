/** Lecture du systeme de fichiers d'une ROM Nintendo DS, des archives NARC et de la compression LZ77. */
import fs from 'node:fs';
import path from 'node:path';

export type GameId = 'platinum' | 'soulsilver' | 'white';
const CODES: Record<string, GameId> = { CPU: 'platinum', IPG: 'soulsilver', IRA: 'white' };

export class NdsRom {
  readonly code: string;
  readonly game: GameId | null;
  readonly files = new Map<string, number>();
  private fat: number;

  readonly data: Buffer;

  constructor(data: Buffer) {
    this.data = data;
    this.code = data.toString('latin1', 12, 16);
    this.game = CODES[this.code.slice(0, 3)] ?? null;
    this.fat = data.readUInt32LE(0x48);
    this.walk(data.readUInt32LE(0x40), 0xf000, '');
  }

  private walk(fnt: number, dirId: number, prefix: string): void {
    const entry = fnt + (dirId & 0xfff) * 8;
    let p = fnt + this.data.readUInt32LE(entry);
    let fileId = this.data.readUInt16LE(entry + 4);
    for (let len = this.data[p++]; len !== 0; len = this.data[p++]) {
      const n = len & 0x7f;
      const name = prefix + this.data.toString('latin1', p, p + n);
      p += n;
      if (len & 0x80) {
        this.walk(fnt, this.data.readUInt16LE(p), name + '/');
        p += 2;
      } else this.files.set(name, fileId++);
    }
  }

  read(name: string): Buffer {
    const id = this.files.get(name);
    if (id === undefined) throw new Error(`Fichier absent de la ROM ${this.code}: ${name}`);
    return this.data.subarray(this.data.readUInt32LE(this.fat + id * 8), this.data.readUInt32LE(this.fat + id * 8 + 4));
  }

  narc(name: string): Buffer[] {
    return readNarc(this.read(name));
  }
}

export function readNarc(b: Buffer): Buffer[] {
  if (b.toString('latin1', 0, 4) !== 'NARC') throw new Error('Pas une archive NARC');
  const fatb = b.readUInt16LE(12);
  const count = b.readUInt16LE(fatb + 8);
  const fntb = fatb + b.readUInt32LE(fatb + 4);
  const img = fntb + b.readUInt32LE(fntb + 4) + 8;
  return Array.from({ length: count }, (_, i) =>
    b.subarray(img + b.readUInt32LE(fatb + 12 + i * 8), img + b.readUInt32LE(fatb + 16 + i * 8)));
}

/** LZ77 Nintendo types 0x10 et 0x11. Renvoie l'entree telle quelle si elle n'est pas compressee. */
export function decompress(b: Buffer): Buffer {
  const type = b[0];
  if (type !== 0x10 && type !== 0x11) return b;
  const size = b.readUIntLE(1, 3);
  const out = Buffer.alloc(size);
  let p = 4, o = 0;
  while (o < size) {
    const flags = b[p++];
    for (let bit = 7; bit >= 0 && o < size; bit--) {
      if (!((flags >> bit) & 1)) { out[o++] = b[p++]; continue; }
      let len: number;
      const a = b[p++];
      if (type === 0x10) len = (a >> 4) + 3;
      else if (a >> 4 === 0) { len = ((a << 4) | (b[p] >> 4)) + 0x11; }
      else if (a >> 4 === 1) { len = (((a & 15) << 12) | (b[p] << 4) | (b[p + 1] >> 4)) + 0x111; p++; }
      else len = (a >> 4) + 1;
      const hi = type === 0x10 || a >> 4 > 1 ? a & 15 : b[p++] & 15;
      const disp = ((hi << 8) | b[p++]) + 1;
      for (let i = 0; i < len && o < size; i++, o++) out[o] = out[o - disp];
    }
  }
  return out;
}

/** Programme principal d'une ROM, decompresse si besoin (compression « a rebours » de Nintendo). */
export function program(rom: NdsRom): Buffer {
  const at = rom.data.readUInt32LE(0x20), raw = rom.data.subarray(at, at + rom.data.readUInt32LE(0x2c));
  const size = raw.length, extra = raw.readUInt32LE(size - 4), packed = raw.readUIntLE(size - 8, 3);
  if (!extra || packed > size) return raw;
  const out = Buffer.alloc(size + extra), end = size - packed;
  raw.copy(out);
  let s = size - raw[size - 5], o = out.length;
  while (s > end) {
    let flags = out[--s];
    for (let i = 0; i < 8 && s > end; i++, flags <<= 1) {
      if (!(flags & 0x80)) { out[--o] = out[--s]; continue; }
      const v = out[--s] << 8 | out[--s], back = (v & 0xfff) + 3;
      for (let n = (v >> 12) + 3; n > 0 && o > 0; n--) { o--; out[o] = out[o + back]; }
    }
  }
  return out;
}

/** Ouvre toutes les ROMs du dossier, identifiees par leur code interne (le nom du fichier est libre). */
export function openRoms(dir: string): Map<GameId, NdsRom> {
  const roms = new Map<GameId, NdsRom>();
  for (const f of fs.readdirSync(dir)) {
    if (!/\.(nds|bin)$/i.test(f)) continue;
    const rom = new NdsRom(fs.readFileSync(path.join(dir, f)));
    if (rom.game) roms.set(rom.game, rom);
  }
  return roms;
}
