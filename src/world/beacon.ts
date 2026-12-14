/** Veilleuses des anciens d'Isotopia : lanternes de pierre, eteintes ou allumees, dessinees point par point. */
import type { Pack } from './assets.ts';

const W = 32, H = 40, FRAMES = 8;
export const beaconSheet = (on: boolean): string => `veilleuse-${on ? 'allumee' : 'eteinte'}`;
const STONE = ['#4a4f63', '#6b7188', '#8f96ab', '#b7bdcd'], FIRE = ['#ff8a2a', '#ffc04a', '#fff0b0'], COLD = ['#26324a', '#33425f', '#4a5f82'];

function draw(on: boolean): string {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = W * FRAMES; c.height = H;
  for (let f = 0; f < FRAMES; f++) {
    const box = (x: number, y: number, w: number, h: number, color: string) => { g.fillStyle = color; g.fillRect(f * W + x, y, w, h); };
    // Socle, fut, chapiteau.
    box(8, 35, 16, 4, STONE[0]); box(9, 34, 14, 3, STONE[1]); box(9, 34, 14, 1, STONE[3]);
    box(12, 22, 8, 12, STONE[0]); box(13, 22, 5, 12, STONE[1]); box(13, 22, 2, 12, STONE[2]);
    // Anneaux d'atome graves.
    box(13, 27, 6, 1, on ? FIRE[0] : COLD[2]); box(15, 25, 2, 5, on ? FIRE[1] : COLD[1]);
    box(8, 20, 16, 3, STONE[0]); box(8, 20, 16, 1, STONE[3]);
    // Cage de verre.
    box(10, 8, 12, 12, STONE[0]); box(11, 9, 10, 11, on ? '#7a3410' : COLD[0]);
    if (on) {
      const tall = f % 2;
      box(12, 13 - tall, 8, 7 + tall, FIRE[0]); box(13, 12 + tall, 6, 8 - tall, FIRE[1]); box(14, 14, 4, 5, FIRE[2]); box(15, 10 - tall, 2, 4, FIRE[1]);
    } else { box(12, 10, 2, 8, COLD[2]); box(15, 17, 2, 3, COLD[1]); }
    box(10, 8, 1, 12, STONE[2]); box(21, 8, 1, 12, STONE[1]);
    // Toit.
    box(7, 6, 18, 3, STONE[0]); box(8, 5, 16, 2, STONE[2]); box(11, 3, 10, 2, STONE[1]); box(14, 1, 4, 2, STONE[2]); box(8, 5, 16, 1, STONE[3]);
  }
  return c.toDataURL();
}

/** Ajoute les deux planches au pack. */
export function beacons(pack: Pack): void {
  for (const on of [false, true]) pack.put(beaconSheet(on), { name: 'Veilleuse', w: W, h: H, frames: FRAMES }, () => draw(on));
}
