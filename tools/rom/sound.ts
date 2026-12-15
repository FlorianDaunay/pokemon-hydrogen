/** Lecture des archives sonores DS (SDAT) : partitions, banques d'instruments et echantillons. */
import crypto from 'node:crypto';
import type { Region } from '../../src/audio/synth.ts';

/** Partition prete pour le pack. `wave` renvoie aux echantillons de `waves`. */
export interface PackedSong { seq: string; volume: number; instruments: Record<number, Region[]> }

export class Sdat {
  private b: Buffer;
  private names = new Map<string, number>();
  private info: number;
  private fat: number;

  constructor(b: Buffer) {
    this.b = b;
    this.info = b.readUInt32LE(0x18);
    this.fat = b.readUInt32LE(0x20);
    const symb = b.readUInt32LE(0x10), rec = symb + b.readUInt32LE(symb + 8);
    for (let i = 0, n = b.readUInt32LE(rec); i < n; i++) {
      const p = b.readUInt32LE(rec + 4 + i * 4);
      if (p) this.names.set(b.toString('latin1', symb + p, b.indexOf(0, symb + p)), i);
    }
  }

  /** Noms de la rubrique `kind` (0 partitions, 2 banques, 3 archives d'ondes), par numero. */
  list(kind: number): string[] {
    const symb = this.b.readUInt32LE(0x10), rec = symb + this.b.readUInt32LE(symb + 8 + kind * 4), out: string[] = [];
    for (let i = 0, n = this.b.readUInt32LE(rec); i < n; i++) { const p = this.b.readUInt32LE(rec + 4 + i * 4); out.push(p ? this.b.toString('latin1', symb + p, this.b.indexOf(0, symb + p)) : ''); }
    return out;
  }

  /** Premier echantillon de l'archive d'ondes n° `i` : pour les cris, il n'y en a qu'un. */
  firstWave(i: number): Buffer {
    const a = this.file(this.b.readUInt32LE(this.record(3, i)) & 0xffffff), at = a.readUInt32LE(0x3c);
    return Buffer.from(a.subarray(at, at + 12 + (a.readUInt16LE(at + 6) + a.readUInt32LE(at + 8)) * 4));
  }

  /** Noms des musiques, sans les bruitages ni les reglages internes. */
  get songs(): string[] { return [...this.names.keys()].filter(n => n.startsWith('SEQ_') && !/^SEQ_(SE|PV|GS_P_|PL_P_)/.test(n)).map(n => n.slice(4)); }

  /** Fiche n° `i` de la rubrique `kind` (0 partition, 2 banque, 3 echantillons). */
  private record(kind: number, i: number): number {
    const rec = this.info + this.b.readUInt32LE(this.info + 8 + kind * 4), p = this.b.readUInt32LE(rec + 4 + i * 4);
    if (!p) throw new Error(`Fiche sonore absente : ${kind}/${i}`);
    return this.info + p;
  }
  private file(id: number): Buffer {
    const at = this.b.readUInt32LE(this.fat + 12 + id * 16);
    return this.b.subarray(at, at + this.b.readUInt32LE(this.fat + 16 + id * 16));
  }

  /** Une partition et les instruments qu'elle utilise. Les echantillons sont ranges par empreinte dans `waves`. */
  song(name: string, waves: Map<string, Buffer>): PackedSong {
    const i = this.names.get(name);
    if (i === undefined) throw new Error(`Musique absente : ${name}`);
    const r = this.record(0, i), file = this.file(this.b.readUInt32LE(r)), seq = file.subarray(file.readUInt32LE(0x18));
    const bankAt = this.record(2, this.b.readUInt16LE(r + 4)), bank = this.file(this.b.readUInt32LE(bankAt));
    const archives = [0, 1, 2, 3].map(k => this.b.readUInt16LE(bankAt + 4 + k * 2)).map(n => n === 0xffff ? null : this.file(this.b.readUInt32LE(this.record(3, n)) & 0xffffff));

    const wave = (archive: number, n: number): number => {
      const a = archives[archive];
      if (!a || n >= a.readUInt32LE(0x38)) return -1;
      const at = a.readUInt32LE(0x3c + n * 4), data = a.subarray(at, at + 12 + (a.readUInt16LE(at + 6) + a.readUInt32LE(at + 8)) * 4);
      const key = crypto.createHash('sha1').update(data).digest('hex');
      if (!waves.has(key)) waves.set(key, data);
      return [...waves.keys()].indexOf(key);
    };
    const region = (type: number, p: number, low: number, high: number): Region[] => {
      const n = bank.readUInt16LE(p), [base, a, d, s, rel, pan] = bank.subarray(p + 4, p + 10);
      const kind = type === 2 ? 'pulse' : type === 3 ? 'noise' : 'wave';
      if (type < 1 || type > 3) return [];
      return [{ low, high, kind, wave: kind === 'wave' ? wave(bank.readUInt16LE(p + 2), n) : n, base, adsr: [a, d, s, rel], pan }];
    };
    const instrument = (n: number): Region[] => {
      if (n >= bank.readUInt32LE(0x38)) return [];
      const type = bank[0x3c + n * 4], p = bank.readUInt16LE(0x3d + n * 4);
      if (type === 16) return Array.from({ length: bank[p + 1] - bank[p] + 1 }, (_, k) => region(bank.readUInt16LE(p + 2 + k * 12), p + 4 + k * 12, bank[p] + k, bank[p] + k)).flat();
      if (type === 17) {
        const tops = [...bank.subarray(p, p + 8)].filter(Boolean);
        return tops.flatMap((high, k) => region(bank.readUInt16LE(p + 8 + k * 12), p + 10 + k * 12, k ? tops[k - 1] + 1 : 0, high));
      }
      return region(type, p, 0, 127);
    };
    const instruments = Object.fromEntries([...programs(seq)].map(n => [n, instrument(n)]));
    return { seq: seq.toString('base64'), volume: this.b[r + 6], instruments };
  }
}

/** Instruments demandes par une partition, en suivant tous ses branchements. */
function programs(seq: Buffer): Set<number> {
  const found = new Set([0]), seen = new Set<number>(), todo = [0];
  const u24 = (p: number) => seq.readUIntLE(p, 3);
  for (let p = todo.pop(); p !== undefined; p = todo.pop()) while (p < seq.length && !seen.has(p)) {
    seen.add(p);
    let c = seq[p++], special = 0;
    if (c === 0xa2) c = seq[p++];
    if (c === 0xa0 || c === 0xa1) { special = c; c = seq[p++]; }
    const vlq = () => { let v = 0, b: number; do { b = seq[p!++]; v = v << 7 | b & 127; } while (b & 128); return v; };
    const last = (n: number) => { if (special) p! += special === 0xa0 ? 4 : 1; else if (n < 0) return vlq(); else p! += n; return -1; };
    if (c < 0x80) { p++; last(-1); }
    else if (c === 0x80) last(-1);
    else if (c === 0x81) { const n = last(-1); if (n >= 0) found.add(n); else throw new Error('Instrument tire au sort : non gere'); }
    else if (c === 0x93) { todo.push(u24(p + 1)); p += 4; }
    else if (c === 0x94 || c === 0x95) { todo.push(u24(p)); p += 3; }
    else if (c >= 0xb0 && c <= 0xbd) { p++; last(2); }
    else if (c === 0xe0 || c === 0xe1 || c === 0xe3) last(2);
    else if (c === 0xfe) p += 2;
    else if (c === 0xff) break;
    else if (c === 0xfc || c === 0xfd) continue;
    else if (c >= 0xc0 && c <= 0xdf) last(1);
    else throw new Error(`Commande sonore inconnue : ${c.toString(16)}`);
  }
  return found;
}
