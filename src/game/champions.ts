/**
 * Revanches : un champion battu quitte son arene et change de place toutes les `hours` heures (content/champions.json).
 * Le tirage ne depend que de l'heure : les joueurs au meme point de l'aventure le cherchent au meme endroit.
 */
import data from '../../content/champions.json';
import trainersJson from '../../content/trainers.json';
import { roll } from '../world/climate.ts';
import type { Npc } from '../world/map.ts';
import { dex } from './mons.ts';
import { LEVEL_CURVE } from './trainers.ts';
import type { Command, Dir, Save, Trainer, TrainerMon } from './types.ts';

/** `home` : chez lui, au poste de son arene. `badges` : lieu ignore avant d'en avoir autant. */
export interface Haunt { map: string; x: number; y: number; dir: Dir; hint: string; home?: boolean; badges?: number }
type Fighter = Omit<TrainerMon, 'level'>;
export interface Champion {
  /** Identifiant du dresseur dans content/trainers.json, et de son badge. */
  id: string;
  places: Haunt[];
  lines: { intro: string; lose: string; after: string };
  /** Donnees a tour de role, une par victoire. */
  rewards: { give: string; count?: number }[];
  /** Toujours present, en dernier. */
  ace: Fighter;
  /** De 8 a 14 Pokemon, ou l'on tire le reste de l'equipe. */
  pool: Fighter[];
}
export const CHAMPIONS = data.champions as Champion[];
const trainers = trainersJson as Trainer[];
const PREFIX = 'revanche.';
/** Valeur imposee, pour les essais. */
export const forced: { turn?: number } = {};

export const turnAt = (now: number): number => forced.turn ?? Math.floor(now / 3_600_000 / data.hours);
/** Fin de la periode en cours. */
export const turnEnd = (now: number): number => (turnAt(now) + 1) * 3_600_000 * data.hours;
export const beaten = (s: Save): Champion[] => CHAMPIONS.filter(c => s.flags[`battu.${c.id}`] > 0);
export const winsOver = (c: Champion, s: Save): number => s.flags[`${PREFIX}${c.id}.gains`] ?? 0;
/** Deja battu depuis qu'il est a cet endroit ? */
export const resting = (c: Champion, s: Save, turn: number): boolean => s.flags[PREFIX + c.id] === turn;

/** Ou se trouve un champion. Il change d'endroit a chaque periode (sauf hasard au raccord de deux blocs de 64). */
export function hauntOf(c: Champion, turn: number, badges: number): Haunt {
  const open = c.places.filter(p => (p.badges ?? 0) <= badges), n = open.length;
  // Un pas de 1 a n-1 a chaque periode, ajoute a un depart tire par bloc de 64 pour que la somme reste courte.
  let at = Math.floor(roll(turn >> 6, c.id) * n);
  for (let t = (turn >> 6) * 64 + 1; t <= turn; t++) at = (at + 1 + Math.floor(roll(t, c.id) * (n - 1))) % n;
  return open[at];
}

/** Stade d'evolution credible a ce niveau. */
export function stageAt(species: string, level: number): string {
  let s = dex.species.get(species);
  while (s.prevo && level < (s.evoLevel ?? (s.evoType === 'levelFriendship' ? 20 : 30))) s = dex.species.get(s.prevo);
  return s.id;
}

/** Equipe d'une revanche : plus grande et plus forte avec les badges et les victoires, differente a chaque fois. */
export function squad(c: Champion, turn: number, badges: number, wins: number): TrainerMon[] {
  const level = Math.min(98, LEVEL_CURVE[Math.min(badges, LEVEL_CURVE.length - 1)] + Math.min(wins, 10)), size = badges >= 7 ? 6 : badges >= 5 ? 5 : badges >= 2 ? 4 : 3;
  const drawn = c.pool.map((m, i) => ({ m, k: roll(turn * 31 + wins * 7 + i, `${c.id} equipe`) })).sort((a, b) => a.k - b.k).slice(0, size - 1).map(x => x.m);
  return [...drawn, c.ace].map(m => {
    const lv = m === c.ace ? level + 2 : level, species = stageAt(m.species, lv), grown = species === m.species;
    // Trop jeune pour ses grandes attaques : celles de son niveau, son talent au hasard.
    return { ...m, species, level: lv, moves: grown && lv >= 40 ? m.moves : [], ability: grown ? m.ability : undefined };
  });
}

/** Dresseur a affronter pour une revanche, ou undefined si `id` n'en est pas une. */
export function rematch(id: string, s: Save, now: number): Trainer | undefined {
  const c = id.startsWith(PREFIX) ? CHAMPIONS.find(x => x.id === id.slice(PREFIX.length)) : undefined, t = trainers.find(x => x.id === c?.id);
  return c && t && { ...t, id, win: undefined, lines: c.lines, tiers: [{ badges: s.badges.length, team: squad(c, turnAt(now), s.badges.length, winsOver(c, s)) }] };
}
export const isLeader = (t: Trainer | null): boolean => !!t && (t.id.startsWith(PREFIX) || !!t.win?.some(c => 'badge' in c));

function script(c: Champion, s: Save, turn: number): Command[] {
  const wins = winsOver(c, s);
  return [{ if: { flag: PREFIX + c.id, min: turn }, then: [{ say: c.lines.after }], else: [{ say: c.lines.intro }, { battle: PREFIX + c.id, win: [
    { set: PREFIX + c.id, value: turn }, { set: `${PREFIX}${c.id}.gains`, value: wins + 1 }, { say: c.lines.lose }, c.rewards[wins % c.rewards.length], { say: c.lines.after },
  ] }] }];
}

/** Habitants d'une map, champions en vadrouille compris. Le script est relu a chaque conversation : il depend des victoires. */
export function residents(map: string, npcs: Npc[], s: Save, now: number): Npc[] {
  const turn = turnAt(now), out = beaten(s).map(c => ({ c, at: hauntOf(c, turn, s.badges.length) }));
  const live = (c: Champion, n: Npc): Npc => Object.defineProperty({ ...n, trainer: undefined }, 'script', { enumerable: true, get: () => script(c, s, turn) });
  return [
    ...npcs.flatMap(n => { const o = out.find(x => x.c.id === n.trainer); return !o ? [n] : o.at.home ? [live(o.c, n)] : []; }),
    ...out.filter(o => !o.at.home && o.at.map === map).map(({ c, at }) => live(c, { id: PREFIX + c.id, char: trainers.find(t => t.id === c.id)!.char, x: at.x, y: at.y, dir: at.dir })),
  ];
}
