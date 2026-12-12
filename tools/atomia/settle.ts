/** Pose les habitants sur une carte, sans rien deplacer de ce qui s'y trouve deja. */
import { DELTA, DIRS, World, type GameMap, type PropKind } from '../../src/world/map.ts';
import { SIZE, SKETCH } from './plan.ts';
import type { Person } from './people.ts';

const REACH = 25;

/** Ajoute a `map` ceux qui n'y sont pas encore. Renvoie ceux qui n'ont pas trouve de place. */
export function settle(map: GameMap, kinds: Record<string, PropKind>, people: Person[]): string[] {
  const w = new World(map, kinds), errors: string[] = [], near = (x: number, y: number) => map.npcs.some(n => Math.max(Math.abs(n.x - x), Math.abs(n.y - y)) < 3) || map.spawns.some(s => Math.max(Math.abs(s.x - x), Math.abs(s.y - y)) < 2);
  const door = (x: number, y: number) => map.props.some(p => { const k = kinds[p.model]; return x >= p.x - 1 && x <= p.x + k.w && y >= p.y + k.h && y < p.y + k.h + 3; });
  const road = (x: number, y: number) => w.terrain(x, y) === 'path';
  for (const { area, near: [px, py], ...npc } of people) {
    if (map.npcs.some(n => n.id === npc.id)) continue;
    const cx = Math.round(px / SKETCH.w * SIZE.w), cy = Math.round(py / SKETCH.h * SIZE.h);
    let best: { x: number; y: number; dir: typeof npc.dir; d: number } | null = null;
    for (let y = cy - REACH; y <= cy + REACH; y++) for (let x = cx - REACH; x <= cx + REACH; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if ((best && d >= best.d) || !w.inside(x, y) || w.area(x, y) !== area || road(x, y) || near(x, y) || door(x, y)) continue;
      // Tout est libre autour : personne ne bouche un passage.
      if (![-1, 0, 1].every(dy => [-1, 0, 1].every(dx => w.open(x + dx, y + dy) && !w.stairs(x + dx, y + dy) && w.terrain(x + dx, y + dy) !== 'bridge' && w.level(x + dx, y + dy) === w.level(x, y)))) continue;
      let dir: typeof npc.dir | undefined = npc.dir;
      if (npc.sight) {
        // Un guetteur voit le chemin, sans rien entre les deux.
        const { range } = npc.sight;
        dir = DIRS.find(k => { const [dx, dy] = DELTA[k]; for (let i = 1; i <= range && w.open(x + dx * i, y + dy * i) && w.level(x + dx * i, y + dy * i) === w.level(x, y); i++) if (road(x + dx * i, y + dy * i)) return true; return false; });
        if (!dir) continue;
      }
      best = { x, y, dir, d };
    }
    if (best) map.npcs.push({ ...npc, x: best.x, y: best.y, dir: best.dir }); else errors.push(`${area} : pas de place pour ${npc.id}`);
  }
  return errors;
}
