/** Experience, niveaux, EV, bonheur, evolutions et capture, regles de la 5e generation. */
import itemsJson from '../../content/items.json';
import speciesJson from '../../content/species.json';
import { isNight } from '../world/climate.ts';
import { createMon, dex, levelMovesAt, maxHp, speciesNum } from './mons.ts';
import type { Mon, Stats } from './types.ts';

type Row = [catchRate: number, exp: number, growth: number, friendship: number, ev: string, common: number, rare: number, veryRare: number];
const ROWS = speciesJson as unknown as Row[];
const row = (species: string) => ROWS[speciesNum(species)] ?? ROWS[0];
export const catchRate = (species: string) => row(species)[0];
export const expYield = (species: string) => row(species)[1];
export const baseFriendship = (species: string) => row(species)[3];

/** Experience totale requise pour un niveau. */
export function expAt(species: string, n: number): number {
  if (n <= 1) return 0;
  const c = n ** 3;
  switch (row(species)[2]) {
    case 1: return Math.floor(n <= 50 ? c * (100 - n) / 50 : n <= 68 ? c * (150 - n) / 100 : n <= 98 ? c * Math.floor((1911 - 10 * n) / 3) / 500 : c * (160 - n) / 100);
    case 2: return Math.floor(n <= 15 ? c * (Math.floor((n + 1) / 3) + 24) / 50 : n <= 36 ? c * (n + 14) / 50 : c * (Math.floor(n / 2) + 32) / 50);
    case 3: return Math.floor(6 * c / 5 - 15 * n * n + 100 * n - 140);
    case 4: return Math.floor(4 * c / 5);
    case 5: return Math.floor(5 * c / 4);
    default: return c;
  }
}

/** Avancement dans le niveau en cours, de 0 a 1. */
export function expRatio(m: Pick<Mon, 'species' | 'level' | 'exp'>): number {
  if (m.level >= 100) return 0;
  const from = expAt(m.species, m.level);
  return Math.min(1, Math.max(0, (m.exp - from) / (expAt(m.species, m.level + 1) - from)));
}

/** Experience gagnee contre un Pokemon vaincu. `share` : nombre de parts. */
export function expGain(foe: Mon, mine: Mon, o: { trainer: boolean; share: number; traded: boolean }): number {
  const L = foe.level, Lp = mine.level;
  const base = Math.floor(expYield(foe.species) * L / 5) * (o.trainer ? 1.5 : 1) / o.share;
  const scaled = Math.floor(base * Math.floor(Math.sqrt(2 * L + 10) * (2 * L + 10) ** 2) / Math.floor(Math.sqrt(L + Lp + 10) * (L + Lp + 10) ** 2)) + 1;
  return Math.max(1, Math.floor(scaled * (o.traded ? 1.5 : 1) * (mine.item === 'luckyegg' ? 1.5 : 1)));
}

const EV_ORDER: (keyof Stats)[] = ['hp', 'atk', 'def', 'spe', 'spa', 'spd'];
const POWER: Record<string, keyof Stats> = { powerweight: 'hp', powerbracer: 'atk', powerbelt: 'def', powerlens: 'spa', powerband: 'spd', poweranklet: 'spe' };
export function gainEvs(m: Mon, foe: string): void {
  EV_ORDER.forEach((k, i) => {
    const gain = (Number(row(foe)[4][i]) + (POWER[m.item ?? ''] === k ? 4 : 0)) * (m.item === 'machobrace' ? 2 : 1);
    const total = EV_ORDER.reduce((n, s) => n + m.evs[s], 0);
    m.evs[k] += Math.max(0, Math.min(gain, 255 - m.evs[k], 510 - total));
  });
}

/** Le bonheur monte moins vite quand il est deja haut. */
export function befriend(m: Mon, low: number, mid = low, high = mid): void {
  const base = m.friendship < 100 ? low : m.friendship < 200 ? mid : high;
  const n = base > 0 ? Math.floor(base * (m.item === 'soothebell' ? 1.5 : 1)) + (m.ball === 'luxuryball' ? 1 : 0) : base;
  m.friendship = Math.max(0, Math.min(255, m.friendship + n));
}

/** Passe au niveau suivant. Renvoie les attaques a apprendre. */
export function levelUp(m: Mon): string[] {
  const before = maxHp(m);
  m.level++;
  m.exp = Math.max(m.exp, expAt(m.species, m.level));
  if (m.hp > 0) m.hp = Math.min(maxHp(m), m.hp + maxHp(m) - before);
  befriend(m, 5, 4, 3);
  return levelMovesAt(m.species, m.level).filter(id => !m.moves.some(x => x.id === id));
}

export type Moment = { on: 'level' | 'trade'; partner?: string } | { on: 'item'; item: string };
export interface Surroundings { biome: string; party: Mon[]; hour: number }
export { isNight };

/** Espece suivante si toutes les conditions sont reunies, sinon null. */
export function evolution(m: Mon, when: Moment, at: Surroundings): string | null {
  if (m.item === 'everstone' && when.on !== 'item') return null;
  const night = isNight(at.hour);
  for (const name of dex.species.get(m.species).evos ?? []) {
    const e = dex.species.get(name), need = (e.evoCondition ?? '').toLowerCase();
    if (e.num > 649 || e.num < 1 || e.forme || e.id === 'shedinja') continue;
    const item = e.evoItem ? dex.items.get(e.evoItem).id : '';
    if (need.includes('night') && !night) continue;
    if (/\bday\b/.test(need) && night) continue;
    if (when.on === 'item') {
      if (e.evoType === 'useItem' && item === when.item && sexOk(e.id, m)) return e.id;
      continue;
    }
    if (when.on === 'trade') {
      if (e.evoType === 'trade' && (!item || m.item === item) && partnerOk(e.id, when.partner)) return e.id;
      continue;
    }
    switch (e.evoType) {
      case undefined: {
        if (!e.evoLevel || m.level < e.evoLevel || !sexOk(e.id, m)) break;
        // Chenipotte : son destin depend du Pokemon, pas du hasard du moment.
        if (e.id === 'silcoon' || e.id === 'cascoon') { if ((parseInt(m.uid.replace(/\W/g, '').slice(0, 4), 16) % 2 === 0) === (e.id === 'silcoon')) return e.id; break; }
        if (['hitmonlee', 'hitmonchan', 'hitmontop'].includes(e.id)) {
          const gap = stat(m, 'atk') - stat(m, 'def');
          if (e.id === (gap > 0 ? 'hitmonlee' : gap < 0 ? 'hitmonchan' : 'hitmontop')) return e.id;
          break;
        }
        return e.id;
      }
      case 'levelFriendship': if (m.friendship >= 220) return e.id; break;
      case 'levelHold': if (m.item === item) return e.id; break;
      case 'levelMove': if (m.moves.some(x => x.id === dex.moves.get(e.evoMove ?? '').id)) return e.id; break;
      case 'levelExtra': case 'other':
        if (e.id === 'mantine') { if (at.party.some(p => p.species === 'remoraid')) return e.id; }
        else if (PLACES[e.id]?.includes(at.biome)) return e.id;
        break;
    }
  }
  return null;
}
/** Evolutions liees a un lieu : champ magnetique, rochers de mousse et de glace. */
const PLACES: Record<string, string[]> = { magnezone: ['dorsale', 'volcan', 'mine'], probopass: ['dorsale', 'volcan', 'mine'], leafeon: ['marais', 'automne', 'racines', 'sylve', 'jungle', 'bambous'], glaceon: ['neige', 'glaciere'] };
const ONLY: Record<string, 'M' | 'F'> = { wormadam: 'F', mothim: 'M', vespiquen: 'F', froslass: 'F', gallade: 'M' };
const sexOk = (id: string, m: Mon) => !ONLY[id] || ONLY[id] === m.gender;
const PARTNERS: Record<string, string> = { escavalier: 'shelmet', accelgor: 'karrablast' };
const partnerOk = (id: string, partner?: string) => !PARTNERS[id] || PARTNERS[id] === partner;

const stat = (m: Mon, k: 'atk' | 'def') => {
  const n = dex.natures.get(m.nature);
  return Math.floor((Math.floor((2 * dex.species.get(m.species).baseStats[k] + m.ivs[k] + Math.floor(m.evs[k] / 4)) * m.level / 100) + 5) * (n.plus === k ? 1.1 : n.minus === k ? 0.9 : 1));
};

/** Evolue sur place. Renvoie les attaques a apprendre et l'eventuel Munja qui apparait. */
export function evolve(m: Mon, to: string, when: Moment, roomInParty: boolean): { learn: string[]; extra: Mon | null } {
  const from = dex.species.get(m.species), next = dex.species.get(to), before = maxHp(m);
  const slot = (Object.entries(from.abilities).find(([, a]) => dex.abilities.get(a).id === m.ability)?.[0] ?? '0') as '0';
  m.species = next.id;
  m.ability = dex.abilities.get(next.abilities[slot] ?? next.abilities[0]).id;
  if (m.hp > 0) m.hp = Math.max(1, Math.min(maxHp(m), m.hp + maxHp(m) - before));
  if (when.on !== 'item' && next.evoItem && m.item === dex.items.get(next.evoItem).id) delete m.item;
  let extra: Mon | null = null;
  if (to === 'ninjask' && roomInParty) {
    extra = { ...createMon({ species: 'shedinja', level: m.level, nature: m.nature, shiny: m.shiny, ivs: m.ivs, evs: m.evs, moves: m.moves.map(x => x.id) }, m.ot), exp: m.exp };
  }
  return { learn: levelMovesAt(to, m.level).filter(id => !m.moves.some(x => x.id === id)), extra };
}

/** Niveau naturel d'un sauvage : il a deja evolue s'il en a l'age. */
export function grown(species: string, level: number): string {
  const next = (dex.species.get(species).evos ?? []).map(e => dex.species.get(e)).find(e => !e.evoType && e.evoLevel && e.evoLevel <= level && e.num <= 649 && !e.forme);
  return next ? grown(next.id, level) : dex.species.get(species).id;
}

export function wildItem(species: string, roll: number): string | undefined {
  const [, , , , , common, rare, veryRare] = row(species);
  const num = common && common === rare ? common : roll < 0.5 ? common : roll < 0.55 ? rare : roll < 0.56 ? veryRare : 0;
  return num ? itemByNum().get(num) : undefined;
}
let nums: Map<number, string> | undefined;
const itemByNum = () => nums ??= new Map([...dex.items.all().filter(i => i.gen <= 5 && i.num > 0).map(i => [i.num, i.id] as const), ...Object.entries(itemsJson).map(([id, i]) => [i.num, id] as const)]);

export interface BallContext { turn: number; hour: number; caught: boolean }
export function ballRate(ball: string, base: number, foe: Mon, c: BallContext): number {
  const types = dex.species.get(foe.species).types;
  switch (ball) {
    case 'netball': return types.includes('Water') || types.includes('Bug') ? 3 : 1;
    case 'nestball': return Math.max(1, (41 - foe.level) / 10);
    case 'repeatball': return c.caught ? 3 : 1;
    case 'timerball': return Math.min(4, 1 + c.turn * 1229 / 4096);
    case 'duskball': return isNight(c.hour) ? 3.5 : 1;
    case 'quickball': return c.turn <= 1 ? 5 : 1;
    default: return base;
  }
}

/** Lancer de Ball : nombre de secousses, capture ou non, capture critique selon le nombre d'especes attrapees. */
export function throwBall(foe: Mon, hp: number, max: number, rate: number, species: number, random: () => number): { caught: boolean; shakes: number; critical: boolean } {
  if (rate >= 255) return { caught: true, shakes: 3, critical: false };
  const status = foe.status === 'slp' || foe.status === 'frz' ? 2.5 : foe.status ? 1.5 : 1;
  const a = Math.min(255, (3 * max - 2 * hp) * catchRate(foe.species) * rate / (3 * max) * status);
  const p = species > 600 ? 2.5 : species > 450 ? 2 : species > 300 ? 1.5 : species > 150 ? 1 : species > 30 ? 0.5 : 0;
  const critical = random() * 256 < Math.floor(a * p / 6), checks = critical ? 1 : 3;
  const b = a >= 255 ? 65536 : Math.floor(65536 / Math.sqrt(Math.sqrt(255 / a)));
  let shakes = 0;
  while (shakes < checks && random() * 65536 < b) shakes++;
  return { caught: shakes === checks, shakes, critical };
}
