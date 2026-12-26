/** Escaliers : chacun relie deux niveaux voisins, celui du bas et celui du haut, sans flotter ni rentrer dans la falaise. */
import { describe, expect, it } from 'vitest';
import { KINDS, MAPS } from '../src/game/places.ts';
import { World } from '../src/world/map.ts';

const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;

describe('escaliers', () => {
  it('le bas au niveau de l’escalier, le haut un niveau au-dessus, les deux praticables', () => {
    const wrong: string[] = [];
    for (const m of Object.values(MAPS)) {
      const w = new World(m, KINDS);
      for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
        const s = w.stairs(x, y);
        if (!s) continue;
        const [dx, dy] = D[s], l = w.level(x, y), [hx, hy, lx, ly] = [x + dx, y + dy, x - dx, y - dy];
        // Une volee peut compter plusieurs marches ; elle peut aussi sortir de l'eau.
        const top = w.stairs(hx, hy) === s ? w.level(hx, hy) === l + 1 : w.level(hx, hy) === l + 1 && w.open(hx, hy);
        const low = w.stairs(lx, ly) === s ? w.level(lx, ly) === l - 1 : w.level(lx, ly) === l && (w.open(lx, ly) || w.wet(lx, ly));
        if (!top || !low) wrong.push(`${m.id} ${x},${y} ${s}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});
