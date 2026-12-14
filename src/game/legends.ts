/**
 * Legendaires (content/legendes.json). Les gardiens attendent a leur place, sous condition.
 * Les fuyards changent de lieu toutes les `minutes` : le tirage ne depend que de l'heure, les amis les cherchent donc au meme endroit.
 * Chacun a les siens. Etat dans les drapeaux `legende.<id>.*` :
 *   pris : attrape. ko : mis K.O., vaut le nombre de victoires sur la Ligue a depasser pour le revoir. vu : deja rencontre.
 *   graine : tirage de l'individu, garde d'une rencontre a l'autre. perdu, mal : PV perdus et statut d'un fuyard. repos : periode ou il se cache.
 */
import data from '../../content/legendes.json';
import type { Outcome } from '../battle/session.ts';
import { CLIMATE, hourAt, roll, weatherAt, type Weather } from '../world/climate.ts';
import type { Npc } from '../world/map.ts';
import { followerSheet } from './followers.ts';
import { isNight } from './growth.ts';
import { createMon, levelMoves, maxHp } from './mons.ts';
import { check } from './quests.ts';
import type { Command, Condition, Dir, Mon, Save } from './types.ts';

export interface Guardian {
  id: string; level: number; map: string; x: number; y: number; dir: Dir;
  /** N'apparait qu'a ces conditions. */
  when?: Condition; time?: 'jour' | 'nuit';
  /** Une nuit sur deux : 0 ou 1. */
  night?: number;
  /** Seulement par ce temps, dans ce biome. */
  weather?: { biome: string; kinds: Weather[] };
  /** Visible, mais endormi tant que ce n'est pas rempli. */
  wake?: Condition; asleep?: string[];
  lines: string[];
}
export interface Runaway { id: string; level: number; when: Condition; haunts: string; lines: string[] }
export const GUARDIANS = data.guardians as unknown as Guardian[], RUNAWAYS = data.runaways as unknown as Runaway[];
const HAUNTS = data.haunts as unknown as Record<string, [number, number][]>;
const STATUS = ['', 'brn', 'par', 'psn', 'slp', 'frz'] as Mon['status'][];
/** Attaques qui mettraient fin a la rencontre. */
const BANNED = ['roar', 'whirlwind', 'teleport'];
/** Victoires sur la Ligue. */
export const WINS = 'ligue.victoires';

const key = (id: string, what: string) => `legende.${id}.${what}`;
export const runTurn = (now: number): number => Math.floor(now / 60_000 / data.minutes);
export const runEnd = (now: number): number => (runTurn(now) + 1) * 60_000 * data.minutes;
/** Numero de la nuit : ne change pas a minuit. */
export const nightOf = (now: number): number => Math.floor(now / 60_000 / CLIMATE.dayMinutes + 0.25);

/** Encore dans la nature : ni attrape, ni en train de se remettre d'un K.O. */
export function free(id: string, s: Save): boolean { return !s.flags[key(id, 'pris')] && (s.flags[key(id, 'ko')] ?? 0) <= (s.flags[WINS] ?? 0); }

export function present(g: Guardian, s: Save, now: number): boolean {
  const dark = isNight(hourAt(now));
  return free(g.id, s) && (!g.when || check(g.when, s)) && (!g.time || (g.time === 'nuit') === dark) && (g.night === undefined || (dark && (nightOf(now) & 1) === g.night))
    && (!g.weather || g.weather.kinds.includes(weatherAt(now, g.weather.biome)));
}

/** Fuyards laches dans la region, et leur place en ce moment. Jamais deux au meme endroit. */
export function runaways(s: Save, now: number): { id: string; x: number; y: number; hiding: boolean }[] {
  const turn = runTurn(now), taken = new Set<string>();
  return RUNAWAYS.map(r => {
    const list = HAUNTS[r.haunts], from = Math.floor(roll(turn, r.id) * list.length);
    const [x, y] = list.map((_, i) => list[(from + i) % list.length]).find(p => !taken.has(String(p)))!;
    taken.add(`${x},${y}`);
    return { r, id: r.id, x, y, hiding: s.flags[key(r.id, 'repos')] === turn };
  }).filter(({ r }) => check(r.when, s) && free(r.id, s)).map(({ r, ...at }) => at);
}

const script = (id: string, lines: string[]): Command[] => [...lines.map(say => ({ say })), { legend: id }];
/** Legendaires visibles sur une map en ce moment. */
export function legendsOn(map: string, s: Save, now: number): Npc[] {
  const look = (id: string) => followerSheet({ species: id, gender: 'N', shiny: legend(id, s).shiny });
  return [
    ...GUARDIANS.filter(g => g.map === map && present(g, s, now)).map((g): Npc => {
      const up = !g.wake || check(g.wake, s), n = { id: `legende.${g.id}`, char: look(g.id), x: g.x, y: g.y, dir: g.dir };
      // Relu a chaque conversation : l'equipe peut avoir change entre-temps.
      return up && !g.wake ? { ...n, script: script(g.id, g.lines) } : Object.defineProperty(n, 'script', { enumerable: true, get: () => check(g.wake!, s) ? script(g.id, g.lines) : g.asleep!.map(say => ({ say })) });
    }),
    ...map === 'atomia' ? runaways(s, now).filter(r => !r.hiding).map((r): Npc => ({ id: `legende.${r.id}`, char: look(r.id), x: r.x, y: r.y, dir: 'down', script: script(r.id, RUNAWAYS.find(o => o.id === r.id)!.lines) })) : [],
  ];
}
/** Change des qu'un legendaire apparait, disparait ou se deplace. */
export const legendRoster = (map: string, s: Save, now: number): string => [...GUARDIANS.filter(g => g.map === map && present(g, s, now)), ...map === 'atomia' ? runaways(s, now).filter(r => !r.hiding) : []].map(n => `${n.id}@${n.x},${n.y}`).join(' ');

/** Tirage reproductible, pour retrouver le meme individu. */
const draw = (seed: number) => { let n = 0; return () => roll(seed + n++ * 7919, 'individu'); };
export const isRunaway = (id: string): boolean => RUNAWAYS.some(r => r.id === id);

/** Le legendaire tel qu'on va le rencontrer. */
export function legend(id: string, s: Save): Mon {
  const def = GUARDIANS.find(g => g.id === id) ?? RUNAWAYS.find(r => r.id === id);
  if (!def) throw new Error(`Légendaire inconnu : ${id}`);
  const seed = s.flags[key(id, 'graine')] ??= Math.floor(Math.random() * 2 ** 31);
  const m = createMon({ species: id, level: def.level, moves: movesAt(id, def.level) }, { id: '', name: '' }, draw(seed));
  if (isRunaway(id)) { m.hp = Math.max(1, maxHp(m) - (s.flags[key(id, 'perdu')] ?? 0)); m.status = STATUS[s.flags[key(id, 'mal')] ?? 0]; }
  return m;
}
/** Dernieres attaques apprises, sans celles qui interrompent le combat. */
function movesAt(id: string, level: number): string[] {
  const out: string[] = [];
  for (let l = level; l > 0 && out.length < 4; l--) for (const m of levelMoves(id, l).reverse()) if (out.length < 4 && !out.includes(m) && !BANNED.includes(m)) out.push(m);
  return out.reverse();
}

/** Note l'issue du combat. Renvoie vrai s'il n'est plus la. */
export function conclude(id: string, outcome: Outcome, foe: Pick<Mon, 'hp' | 'status' | 'species' | 'level' | 'ivs' | 'evs'>, s: Save, now: number): boolean {
  const set = (what: string, n: number) => { if (n) s.flags[key(id, what)] = n; else delete s.flags[key(id, what)]; };
  if (outcome === 'cancelled') return false;
  set('vu', 1);
  const gone = outcome === 'caught' || outcome === 'win' || (outcome === 'tie' && foe.hp <= 0);
  if (outcome === 'caught') set('pris', 1);
  // Il revient apres la prochaine victoire sur la Ligue, frais et different.
  else if (gone) set('ko', (s.flags[WINS] ?? 0) + 1);
  if (gone) { set('graine', 0); set('perdu', 0); set('mal', 0); } else if (isRunaway(id)) {
    set('perdu', maxHp(foe) - foe.hp);
    set('mal', Math.max(0, STATUS.indexOf(foe.status)));
    s.flags[key(id, 'repos')] = runTurn(now);
  }
  return gone;
}
