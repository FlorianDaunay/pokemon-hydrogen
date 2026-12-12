/** Lecture des banques de messages chiffrees des jeux Pokemon DS (4G: Platine, 5G: Blanche). */
import { readNarc } from './nds.ts';

/** Accents et ponctuation du jeu de caracteres 4G, a partir de 0x15F (ordre Latin-1 puis ponctuation). */
const G4_ACCENTS = 'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿŒœŞşªº';
const G4_PUNCT: Record<number, string> = {
  0x1ab: '!', 0x1ac: '?', 0x1ad: ',', 0x1ae: '.', 0x1af: '…', 0x1b0: '·', 0x1b1: '/', 0x1b2: '‘', 0x1b3: '’',
  0x1b4: '“', 0x1b5: '”', 0x1b6: '„', 0x1b7: '«', 0x1b8: '»', 0x1b9: '(', 0x1ba: ')', 0x1bb: '♂', 0x1bc: '♀',
  0x1bd: '+', 0x1be: '-', 0x1bf: '*', 0x1c0: '#', 0x1c1: '=', 0x1c2: '&', 0x1c3: '~', 0x1c4: ':', 0x1c5: ';',
  0x1de: ' ', 0xe000: '\n',
};

function g4Char(c: number): string {
  if (c >= 0x121 && c <= 0x12a) return String.fromCharCode(48 + c - 0x121);
  if (c >= 0x12b && c <= 0x144) return String.fromCharCode(65 + c - 0x12b);
  if (c >= 0x145 && c <= 0x15e) return String.fromCharCode(97 + c - 0x145);
  if (c >= 0x15f && c < 0x15f + G4_ACCENTS.length) return G4_ACCENTS[c - 0x15f];
  return G4_PUNCT[c] ?? `{${c.toString(16)}}`;
}

/** Decompresse le format 9 bits (marqueur 0xF100) des banques 4G. */
function unpack9(w: number[]): number[] {
  const out: number[] = [];
  let bits = 0, acc = 0;
  for (let i = 1; i < w.length; i++) {
    acc |= w[i] << bits;
    bits += 16;
    while (bits >= 9) {
      const v = acc & 0x1ff;
      acc >>>= 9;
      bits -= 9;
      if (v === 0x1ff) return out;
      out.push(v);
    }
  }
  return out;
}

/** Lit une banque de messages 4G (un fichier de pl_msg.narc). */
export function readGen4Messages(b: Buffer): string[] {
  const count = b.readUInt16LE(0);
  const seed = b.readUInt16LE(2);
  const key1 = (seed * 0x2fd) & 0xffff;
  const res: string[] = [];
  for (let i = 0; i < count; i++) {
    const k2 = (key1 * (i + 1)) & 0xffff;
    const key = (k2 | (k2 << 16)) >>> 0;
    const off = (b.readUInt32LE(4 + i * 8) ^ key) >>> 0;
    const len = (b.readUInt32LE(8 + i * 8) ^ key) >>> 0;
    let k = (0x91bd3 * (i + 1)) & 0xffff;
    let w: number[] = [];
    for (let j = 0; j < len; j++) {
      w.push(b.readUInt16LE(off + j * 2) ^ k);
      k = (k + 0x493d) & 0xffff;
    }
    if (w[0] === 0xf100) w = unpack9(w);
    let s = '';
    for (let j = 0; j < w.length; j++) {
      const c = w[j];
      if (c === 0xffff) break;
      if (c === 0xfffe) { s += `{VAR:${(w[j + 1] ?? 0).toString(16)}}`; j += 2 + (w[j + 2] ?? 0); continue; }
      s += g4Char(c);
    }
    res.push(s);
  }
  return res;
}

const G5_SPECIAL: Record<number, string> = {
  0x2467: '♂', 0x2468: '♀', 0x246d: '♂', 0x246e: '♀', 0x2019: "'", 0x2018: "'", 0xe000: '\n', 0x25bc: '\n', 0x25bd: '\n',
};

/** Lit une banque de messages 5G (un fichier de a/0/0/2). Toutes les entrees de tous les blocs, a la suite. */
export function readGen5Messages(b: Buffer): string[] {
  const blocks = b.readUInt16LE(0);
  const total = b.readUInt16LE(2);
  const res: string[] = [];
  for (let bl = 0; bl < blocks; bl++) {
    const base = b.readUInt32LE(0x0c + bl * 4);
    const n = bl === 0 ? total : 0;
    const count = blocks === 1 ? total : n;
    for (let i = 0; i < count; i++) {
      const off = base + b.readUInt32LE(base + 4 + i * 8);
      const len = b.readUInt16LE(base + 8 + i * 8);
      let k = (0x7c89 + 0x2983 * i) & 0xffff;
      const w: number[] = [];
      for (let j = 0; j < len; j++) {
        w.push(b.readUInt16LE(off + j * 2) ^ k);
        k = ((k << 3) | (k >>> 13)) & 0xffff;
      }
      let s = '';
      for (let j = 0; j < w.length; j++) {
        const c = w[j];
        if (c === 0xffff) break;
        if (c === 0xfffe) { s += '\n'; continue; } // retour a la ligne dans les descriptions
        if (c === 0xf000) { // variable: code, nombre d'arguments, arguments
          const n = w[j + 2] ?? 0;
          s += `{VAR:${(w[j + 1] ?? 0).toString(16)}${w.slice(j + 3, j + 3 + n).map((a) => ',' + a).join('')}}`;
          j += 2 + n;
          continue;
        }
        s += G5_SPECIAL[c] ?? String.fromCharCode(c);
      }
      res.push(s);
    }
  }
  return res;
}

export { readNarc };
