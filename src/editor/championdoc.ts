/** Verifications des revanches des champions, sans interface (testables). */
import type { Champion } from '../game/champions.ts';
import { KINDS, MAPS } from '../game/places.ts';
import { World } from '../world/map.ts';

const worlds = new Map<string, World>();
const world = (map: string) => { let w = worlds.get(map); if (!w && MAPS[map]) worlds.set(map, w = new World(MAPS[map], KINDS)); return w; };

/** Ce qui empeche une revanche de bien se passer. */
export function faults(c: Champion): string[] {
  const out: string[] = [], homes = c.places.filter(p => p.home).length;
  if (homes !== 1) out.push(homes ? 'Un seul lieu peut être « chez lui ».' : 'Il manque le lieu « chez lui » (son poste à l’arène).');
  if (c.places.filter(p => !p.home && !p.badges).length < 1) out.push('Aucun lieu dehors ouvert dès le premier Badge : il resterait toujours chez lui.');
  c.places.forEach((p, i) => {
    if (p.home) return;
    const w = world(p.map);
    if (!w) out.push(`Lieu ${i + 1} : carte inconnue.`);
    else if (!w.open(p.x, p.y)) out.push(`Lieu ${i + 1} : la case ${p.x},${p.y} n’est pas praticable.`);
    if (!p.hint.trim()) out.push(`Lieu ${i + 1} : indice vide (c’est lui que lit le joueur).`);
  });
  if (!c.rewards.length) out.push('Aucune récompense.');
  if (c.pool.length < 5) out.push(`Réserve de ${c.pool.length} Pokémon : il en faut au moins 5 pour une équipe de six.`);
  return out;
}

