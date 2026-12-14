/**
 * Coupes du Stade (content/coupes.json) : des combats a la suite, contre des dresseurs deja croises dans la region.
 * Le tirage change a chaque participation. Perdre ou quitter le Stade met fin a la coupe.
 */
import data from '../../content/coupes.json';
import trainersJson from '../../content/trainers.json';
import { roll } from '../world/climate.ts';
import { CHAMPIONS, squad, stageAt } from './champions.ts';
import { check } from './quests.ts';
import { teamFor } from './trainers.ts';
import type { Command, Condition, Save, Trainer, TrainerMon } from './types.ts';

export interface Cup {
  id: string; name: string; needs: Condition;
  /** Ce qu'en dit l'arbitre avant de l'ouvrir. */
  closed: string;
  level: number;
  /** Pokemon par adversaire. */
  size: number;
  /** Equipe soignee entre deux combats. */
  heal?: boolean;
  /** Candidats de chaque tour. Le dernier groupe sert aussi aux tours suivants. */
  pools: string[][]; rounds: string[];
  /** Deux niveaux de plus a chaque victoire, 10 au plus. */
  grows?: boolean;
  first: Command[];
  /** Donnes a tour de role ensuite. */
  again: { give: string; count?: number }[];
}
export const CUPS = data.cups as unknown as Cup[];
/** Drapeaux d'une serie en cours, effaces en quittant le batiment. */
export const SERIES = 'serie.';
const trainers = trainersJson as Trainer[], FROM = data.from as Record<string, string>;
const flag = (c: Cup, what: string) => `coupe.${c.id}.${what}`;

/** Adversaires de la participation n° `n`, dans l'ordre. Jamais deux fois le meme. */
export function bracket(c: Cup, n: number): Trainer[] {
  const out: string[] = [];
  c.rounds.forEach((_, i) => {
    const pool = c.pools[Math.min(i, c.pools.length - 1)].filter(id => !out.includes(id));
    out.push(pool.sort((a, b) => roll(n, `${c.id} ${i} ${a}`) - roll(n, `${c.id} ${i} ${b}`))[0]);
  });
  return out.map(id => trainers.find(t => t.id === id)!);
}

function team(c: Cup, t: Trainer, round: number, n: number, wins: number): TrainerMon[] {
  const champion = CHAMPIONS.find(x => x.id === t.id), level = c.level + round + (c.grows ? Math.min(10, wins * 2) : 0);
  const full = champion ? squad(champion, n, 8, 10) : teamFor(t, 8), list = full.slice(-c.size);
  return list.map((m, i) => {
    const lv = Math.min(100, level + (i === list.length - 1 ? 2 : 0)), species = stageAt(m.species, lv), grown = species === m.species;
    return { ...m, species, level: lv, moves: grown && lv >= 40 ? m.moves : [], ability: grown ? m.ability : undefined };
  });
}

const called = (t: Trainer) => t.name === '???' ? `${t.class} ${FROM[t.id] ?? ''}`.trim() : `${t.class} ${t.name}`;
/** Dresseur d'un tour de coupe, d'apres `coupe.<id>.<tour>`, ou undefined. */
export function cupFoe(id: string, s: Save): Trainer | undefined {
  const [head, cup, round] = id.split('.'), c = head === 'coupe' ? CUPS.find(x => x.id === cup) : undefined, n = c ? s.flags[flag(c, 'essais')] ?? 0 : 0, t = c && bracket(c, n)[+round];
  return c && t && { ...t, id, win: undefined, grows: undefined, tiers: [{ badges: 8, team: team(c, t, +round, n, s.flags[flag(c, 'gains')] ?? 0) }] };
}

/** Sans nom : le choix de la coupe. Sinon, tout son deroulement. */
export function cupScript(id: string, s: Save): Command[] {
  const c = CUPS.find(x => x.id === id);
  if (!c) {
    const open = CUPS.filter(x => check(x.needs, s)), next = CUPS.find(x => !check(x.needs, s));
    return [...data.welcome.map(say => ({ say })), ...next ? [{ say: next.closed }] : [], ...open.length ? [{ ask: data.question, options: [...open.map(x => ({ text: `${x.name} (N. ${x.level + (x.grows ? Math.min(10, 2 * (s.flags[flag(x, 'gains')] ?? 0)) : 0)})`, then: [{ cup: x.id }] })), { text: 'Pas aujourd’hui', then: [{ say: data.no }] }] }] : []];
  }
  const n = (s.flags[flag(c, 'essais')] ?? 0) + 1, wins = s.flags[flag(c, 'gains')] ?? 0, foes = bracket(c, n), last = foes.length - 1;
  const said = (list: string[], i: number) => list[Math.floor(roll(n, `${c.id} replique ${i} ${list[0]}`) * list.length)];
  const play = (i: number): Command[] => [
    { say: `${c.rounds[i]} ! {joueur} contre ${called(foes[i])} !` }, { enter: foes[i].char }, { say: said(data.intros, i) },
    { battle: `coupe.${c.id}.${i}`, win: [{ say: said(data.losses, i) }, { enter: '' }, ...i < last ? [...c.heal ? [{ heal: true as const }, { say: data.healed }] : [{ say: data.next }], ...play(i + 1)]
      : [{ add: flag(c, 'gains') }, { heal: true as const }, { say: `{joueur} remporte la ${c.name} !` }, ...wins ? [{ money: c.level * 60 }, { find: c.again[(wins - 1) % c.again.length].give, count: c.again[(wins - 1) % c.again.length].count ?? 1 }] : c.first, { say: data.bye }]] },
  ];
  return [{ add: flag(c, 'essais') }, { heal: true }, { say: data.rules[c.heal ? 1 : 0] }, ...play(0)];
}
