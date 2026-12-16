/** La Ligue ne s'atteint que par la Route Victoire : ni le surf, ni la plongee, ni le souterrain ne coupent par la mer. */
import { describe, expect, it } from 'vitest';
import { check } from '../src/game/quests.ts';
import { diveOf, KINDS, MAPS } from '../src/game/places.ts';
import type { Save } from '../src/game/types.ts';
import { reachable, World } from '../src/world/map.ts';

const NAMES = ['atomia', 'souterrain', 'fonds'], worlds = Object.fromEntries(NAMES.map(m => [m, new World(MAPS[m], KINDS)]));
/** Sanctuaire des Gardiens, au sommet de la Route Victoire (`tools/atomia/victoire.ts`). */
const DOOR = 585, summit = (x: number, y: number) => Math.abs(x - DOOR) <= 11 && y >= 242 && y <= 256;
const LIGUE = MAPS.atomia.places!.find(p => p.name === 'Ligue Pokémon')!;

/** Cases atteintes sur les trois maps, avec tous les talents, par les grottes et les plongees. `cut` : sommet barre. */
function explore(cut: boolean): Record<string, Uint8Array> {
  const save = { badges: Array(8).fill('x'), flags: {}, quests: {}, bag: {} } as unknown as Save, swim = { badges: 8, climb: true, suit: true };
  const seen: Record<string, Uint8Array> = Object.fromEntries(NAMES.map(m => [m, new Uint8Array(MAPS[m].width * MAPS[m].height)]));
  const s = MAPS.atomia.spawns[0], todo: [string, number, number][] = [['atomia', s.x, s.y]];
  for (const [m, x, y] of todo) {
    const map = MAPS[m], W = map.width, got = seen[m];
    if (got[y * W + x]) continue;
    const guards = new Set(map.npcs.filter(n => n.id.startsWith('garde-') && check(n.when!, save)).map(n => `${n.x},${n.y}`));
    reachable(worlds[m], x, y, (a, b) => guards.has(`${a},${b}`) || cut && m === 'atomia' && summit(a, b), false, swim).forEach((v, i) => { if (v) got[i] = 1; });
    for (const d of map.dives ?? []) if (got[d.y * W + d.x]) { const to = diveOf(m, d, d.x, d.y)!; todo.push([to.map, to.x, to.y]); }
    for (const p of map.props) if (KINDS[p.model].passage && got[(p.y + 1) * W + p.x]) for (const n of NAMES) if (n !== m) for (const q of MAPS[n].props) if (q.id === p.id && KINDS[q.model].passage) todo.push([n, q.x, q.y + 1]);
  }
  return seen;
}

describe('accès à la Ligue', () => {
  const at = (s: Record<string, Uint8Array>) => !!s.atomia[LIGUE.y * MAPS.atomia.width + LIGUE.x];
  it('par la Route Victoire, avec 8 Badges', () => expect(at(explore(false))).toBe(true));
  it('jamais sans traverser le sommet, même en surfant, en plongeant ou par le souterrain', () => expect(at(explore(true))).toBe(false));
});
