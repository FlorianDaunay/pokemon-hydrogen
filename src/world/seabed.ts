/**
 * Fonds marins dessines par le jeu : sable, vase, gravier, coquillages et courtes rides, jamais de vagues.
 * Remplacent les sols du pack des biomes sous l'eau (memes noms), qui imitaient la surface.
 * Planches de 64x64 : sur une grande etendue, le motif se repete moins vite qu'une case de 16.
 */
import type { Tile } from './tiles.ts';

const rnd = (x: number, y: number, k = 0): number => { let n = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(k + 3, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const pick = (list: number[], t: number): number => list[Math.max(0, Math.min(list.length - 1, Math.floor(t * list.length)))];
const S = 64;

interface Bed {
  /** Du plus sombre au plus clair. */
  sand: number[];
  /** Creux et cretes des rides, ou null : sol sans rides (vase, roche). */
  ripple: [number, number] | null;
  /** Petits objets semes : couleur, et rarete (0 a 1, plus grand = plus rare). */
  bits: [number, number][];
}

function bed({ sand, ripple, bits }: Bed, k: number): Tile {
  return {
    w: S, h: S, at: (x, y) => {
      // Cailloux et coquillages : deux pixels, poses sur une grille lache.
      const cx = x >> 2, cy = y >> 2, ox = (x & 3), oy = (y & 3);
      for (const [color, rare] of bits) {
        const r = rnd(cx, cy, k + Math.round(rare * 100));
        if (r > rare) { const px = Math.floor(rnd(cx, cy, k + 7) * 3), py = Math.floor(rnd(cx, cy, k + 8) * 3); if ((ox === px || ox === px + 1) && oy === py) return color; if (ox === px && oy === py + 1) return color; }
      }
      // Rides courtes et interrompues, qui ondulent un peu.
      if (ripple) {
        const bend = Math.round(Math.sin((x / S) * Math.PI * 4 + Math.floor(y / 9) * 1.7) * 1.5), row = ((y + bend) % 9 + 9) % 9, on = rnd(x >> 3, Math.floor((y + bend) / 9), k + 3) > 0.42;
        if (on && row === 0) return ripple[0];
        if (on && row === 1) return ripple[1];
      }
      // Grain du sable : grandes taches douces et petits grains.
      const t = rnd(x >> 4, y >> 4, k) * 0.35 + rnd(x >> 2, y >> 2, k + 1) * 0.35 + rnd(x, y, k + 2) * 0.3;
      return pick(sand, t);
    },
  };
}

export const SEABED: Record<string, Tile> = {
  'fonds-sol': bed({ sand: [0x9f9c84, 0xaaa78e, 0xb7b49a, 0xc4c1a6], ripple: [0x8f8c76, 0xd2cfb4], bits: [[0xe8e2d0, 0.95], [0x7c7a68, 0.93]] }, 10),
  'recif-sol': bed({ sand: [0xbfa984, 0xcdb892, 0xd9c7a0, 0xe6d6b0], ripple: [0xb39d78, 0xf0e2c0], bits: [[0xf4d6dc, 0.95], [0xe07a8a, 0.97], [0xfaf4e8, 0.94]] }, 20),
  'glaces-sol': bed({ sand: [0xb8ccd8, 0xc8dbe6, 0xd8e6ee, 0xe8f2f6], ripple: [0xa8bfcf, 0xf4fafc], bits: [[0xffffff, 0.93], [0x9fc4dc, 0.95]] }, 30),
  'varech-sol': bed({ sand: [0x4c5639, 0x566142, 0x5f6a4a, 0x6a7552], ripple: [0x46503a, 0x76825c], bits: [[0x8a7a52, 0.94], [0x3c6a3a, 0.92]] }, 40),
  'vase-sol': bed({ sand: [0x5c5842, 0x66614a, 0x6f6a52, 0x7a755c], ripple: null, bits: [[0x4a4636, 0.9], [0x8a8566, 0.95]] }, 50),
  'abysses-sol': bed({ sand: [0x202342, 0x25284a, 0x2a2d52, 0x30345c], ripple: [0x1c1f3c, 0x3a3e6a], bits: [[0x6ff0f0, 0.985], [0x404674, 0.94]] }, 60),
  'fumeurs-sol': bed({ sand: [0x3b3540, 0x433d48, 0x4a4450, 0x544e5a], ripple: null, bits: [[0xd06a3a, 0.98], [0x2c2830, 0.9]] }, 70),
  'geode-sol': bed({ sand: [0x585284, 0x625c90, 0x6a649a, 0x7670a8], ripple: null, bits: [[0xd8c8ff, 0.95], [0x4a447a, 0.92]] }, 80),
};
