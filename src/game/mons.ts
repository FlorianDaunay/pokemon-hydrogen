import { Dex } from '@pkmn/sim';
import { baseFriendship, expAt } from './growth.ts';
import type { Mon, Stats, TrainerMon } from './types.ts';

/** Regles de la 6e generation (type Fee, Mega-Evolutions), avec les seuls Pokemon des cinq premieres. */
export const dex = Dex.forGen(6);

export const speciesNum = (id: string) => dex.species.get(id).num;
export const abilityNum = (id: string) => dex.abilities.get(id).num;
export const moveNum = (id: string) => dex.moves.get(id).num;
export const basePp = (id: string) => dex.moves.get(id).pp;

const stats = (f: (k: keyof Stats) => number): Stats => ({ hp: f('hp'), atk: f('atk'), def: f('def'), spa: f('spa'), spd: f('spd'), spe: f('spe') });

export function maxHp(m: Pick<Mon, 'species' | 'level' | 'ivs' | 'evs'>): number {
  const s = dex.species.get(m.species);
  if (s.maxHP) return s.maxHP;
  return Math.floor((2 * s.baseStats.hp + m.ivs.hp + Math.floor(m.evs.hp / 4)) * m.level / 100) + m.level + 10;
}

/** Les six caracteristiques au niveau actuel. */
export function statsOf(m: Pick<Mon, 'species' | 'level' | 'ivs' | 'evs' | 'nature'>): Stats {
  const base = dex.species.get(m.species).baseStats, n = dex.natures.get(m.nature);
  return stats(k => k === 'hp' ? maxHp(m)
    : Math.floor((Math.floor((2 * base[k] + m.ivs[k] + Math.floor(m.evs[k] / 4)) * m.level / 100) + 5) * (n.plus === n.minus ? 1 : n.plus === k ? 1.1 : n.minus === k ? 0.9 : 1)));
}

const byLevel = (species: string) => Object.entries(dex.species.getLearnsetData(dex.species.get(species).id).learnset ?? {})
  .flatMap(([id, how]) => how.map(h => /^6L(\d+)$/.exec(h)).filter(m => m !== null).map(m => ({ id, at: Number(m[1]) })));

/** Attaques apprises exactement a ce niveau. */
export const levelMovesAt = (species: string, level: number): string[] => [...new Set(byLevel(species).filter(m => m.at === level).map(m => m.id))];

/** Les quatre dernieres attaques apprises par niveau en 6G. */
export function levelMoves(species: string, level: number): string[] {
  const known = byLevel(species).filter(m => m.at <= level).sort((a, b) => a.at - b.at).map(m => m.id);
  const last = [...new Set(known.reverse())].slice(0, 4).reverse();
  return last.length ? last : ['struggle'];
}

export function createMon(input: Partial<TrainerMon> & { species: string; level: number }, ot: Mon['ot'], random = Math.random): Mon {
  const s = dex.species.get(input.species);
  if (!s.exists) throw new Error(`Espèce inconnue : ${input.species}`);
  const natures = dex.natures.all();
  const abilities = [s.abilities[0], s.abilities[1]].filter(a => a !== undefined);
  const gender = input.gender ?? (s.gender || (random() < s.genderRatio.M ? 'M' : 'F')) as Mon['gender'];
  const mon: Mon = {
    uid: crypto.randomUUID(), species: s.id, level: input.level, exp: expAt(s.id, input.level), friendship: baseFriendship(s.id),
    nature: input.nature ?? natures[Math.floor(random() * natures.length)].id,
    ability: input.ability ?? dex.abilities.get(abilities[Math.floor(random() * abilities.length)]).id,
    gender, shiny: input.shiny ?? random() < 1 / 4096,
    ivs: stats(k => input.ivs?.[k] ?? Math.floor(random() * 32)), evs: stats(k => input.evs?.[k] ?? 0),
    moves: (input.moves?.length ? input.moves : levelMoves(s.id, input.level)).map(m => {
      const id = dex.moves.get(m).id;
      return { id, pp: basePp(id) };
    }),
    hp: 0, status: '', ot,
  };
  if (input.item) mon.item = input.item;
  mon.hp = maxHp(mon);
  return mon;
}

export function heal(m: Mon): void {
  m.hp = maxHp(m);
  m.status = '';
  for (const slot of m.moves) slot.pp = basePp(slot.id);
}

const learned = new Map<string, Set<string>>();
/** Attaques accessibles jusqu'a la 6e generation, pre-evolutions comprises. */
export function learnable(species: string): Set<string> {
  let out = learned.get(species);
  if (!out) {
    learned.set(species, out = new Set());
    for (let s = dex.species.get(species); s.exists; s = dex.species.get(s.prevo)) {
      for (const [id, how] of Object.entries(dex.species.getLearnsetData(s.id).learnset ?? {})) if (how.some(h => Number(h[0]) <= 6)) out.add(id);
      if (!s.prevo) break;
    }
  }
  return out;
}
