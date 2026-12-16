/**
 * Lio, le rival : il part le meme jour que le joueur, avec le starter qui bat le sien.
 * Son choix est fixe au premier combat (drapeau `rival.starter`, numero du Pokedex), puis evolue avec les niveaux.
 */
import { dex, speciesNum } from './mons.ts';
import { POOL } from './starters.ts';
import type { Save, TrainerMon } from './types.ts';

export const RIVAL_FLAG = 'rival.starter';

/** Premier de la lignee : celui du vivier s'il y en a un (Rondoudou, pas Toudoudou), sinon la base. */
const root = (species: string): string => {
  const pool = new Set(POOL.map(p => p.species));
  let s = dex.species.get(species);
  while (s.prevo && !pool.has(s.id)) s = dex.species.get(s.prevo);
  return s.id;
};

/** Starter du joueur : son plus ancien Pokemon du vivier, equipe puis boite ; a defaut (starter retire du vivier), son premier Pokemon. */
export function playerStarter(s: Save): string | undefined {
  const pool = new Set(POOL.map(p => p.species)), own = [...s.party, ...s.box].filter(m => m.ot.id === s.playerId).map(m => root(m.species));
  return own.find(id => pool.has(id)) ?? own[0];
}

/** Meme reponse pour un meme joueur, sans favoriser le debut de la liste. */
const hash = (key: string): number => { let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/** Le starter qui bat celui du joueur et ne craint pas ses attaques de type ; a defaut, celui qui le bat, puis celui qui y resiste. */
export function counter(mine: string | undefined, key: string): string {
  const others = POOL.map(p => p.species).filter(id => id !== mine);
  if (!mine) return others[hash(key) % others.length];
  const own = [...dex.species.get(mine).types], hits = (from: string[], to: string[]) => from.some(t => dex.getImmunity(t, to) && dex.getEffectiveness(t, to) > 0);
  const beats = others.filter(id => hits([...dex.species.get(id).types], own)), safe = beats.filter(id => !hits(own, [...dex.species.get(id).types]));
  // Rien ne bat un Electrik sans Sol dans le vivier : il prend alors un starter qui resiste a ses attaques.
  const resists = others.filter(id => own.every(x => dex.getEffectiveness(x, [...dex.species.get(id).types]) < 0 || !dex.getImmunity(x, [...dex.species.get(id).types])));
  const list = safe.length ? safe : beats.length ? beats : resists.length ? resists : others;
  return list[hash(key) % list.length];
}

/** Starter de Lio, choisi une fois pour toutes. */
export function rivalStarter(s: Save): string {
  const kept = POOL.find(p => speciesNum(p.species) === s.flags[RIVAL_FLAG])?.species;
  if (kept) return kept;
  const pick = counter(playerStarter(s), s.playerId);
  s.flags[RIVAL_FLAG] = speciesNum(pick);
  return pick;
}

/** Forme atteinte a ce niveau : par niveau comme dans les jeux ; pour une pierre, l'amitie ou un echange, au niveau 30 et 10 niveaux apres l'evolution precedente. */
export function grown(species: string, level: number): string {
  let s = dex.species.get(species), since = 0;
  for (;;) {
    const next = s.evos.map(id => dex.species.get(id)).find(e => e.exists && !e.forme && e.num <= 649 && (e.evoLevel ? e.evoLevel <= level : level >= Math.max(30, since + 10)));
    if (!next) return s.id;
    since = next.evoLevel ?? Math.max(30, since + 10);
    s = next;
  }
}

/** Equipe de Lio : la place marquee `starter` prend son starter, evolue pour le niveau. */
export const withStarter = (team: TrainerMon[], s: Save): TrainerMon[] => team.map(m => m.starter ? { ...m, species: grown(rivalStarter(s), m.level), moves: [] } : m);
