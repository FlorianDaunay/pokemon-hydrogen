import data from '../../content/atomic.json';
import { dex } from './mons.ts';
import type { Mon, Save } from './types.ts';

/** Le joueur infiltre la Team Atomic : commandes du jour, revente, rangs (content/atomic.json). */
export interface Order { species: string; level: number; gender?: 'M' | 'F'; by: string }
export interface Tier { name: string; points: number; money: number; orders: Order[] }

export const ATOMIC = data as { ranks: { name: string; points: number }[]; tiers: Tier[]; sale: { perBase: number; perLevel: number; perfect: number; shiny: number; legend: Record<string, number>; points: number; rare: number; bonus: number }; shelf: string };

/** Drapeaux que le jeu ecrit lui-meme, hors des scripts. */
export const FLAGS = { points: 'atomic.points', rank: 'atomic.rang', day: 'atomic.jour', done: 'atomic.livrees', sold: 'atomic.ventes', delivered: 'atomic.commandes', network: 'atomic.fin' } as const;

/** Jour local au format 20261215 : les memes commandes pour tous les amis le meme jour. */
export const dayOf = (now = Date.now()): number => { const d = new Date(now); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };

const hash = (n: number): number => { let h = n | 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return (h ^ (h >>> 16)) >>> 0; };

/** Une commande par palier, tiree selon le jour. */
export const ordersOf = (day: number): { tier: Tier; order: Order; index: number }[] =>
  ATOMIC.tiers.map((tier, index) => ({ tier, index, order: tier.orders[hash(day * 7 + index) % tier.orders.length] }));

export const rankOf = (s: Save): number => s.flags[FLAGS.rank] ?? 0;
export const rankName = (s: Save): string => ATOMIC.ranks[rankOf(s)].name;
export const points = (s: Save): number => s.flags[FLAGS.points] ?? 0;

/** Livrees aujourd'hui (un bit par palier). Le compteur repart a zero chaque jour. */
export function deliveredToday(s: Save, day = dayOf()): number { return s.flags[FLAGS.day] === day ? s.flags[FLAGS.done] ?? 0 : 0; }

export const fits = (o: Order, m: Mon): boolean => m.species === o.species && m.level >= o.level && (!o.gender || m.gender === o.gender);

/** Pokemon qu'on peut ceder, equipe puis boite : jamais le dernier en forme de l'equipe, jamais celui promis dans un echange. */
export function spare(s: Save): Mon[] {
  const party = s.party ?? [], promised = new Set((s.trades?.pending ?? []).map(t => t.give));
  return [...party.filter(m => party.some(o => o !== m && o.hp > 0)), ...s.box ?? []].filter(m => !promised.has(m.uid));
}

/** Une ligne du devis : multiplicateur, ou somme pour la base. */
export interface Term { label: string; value: number; times?: boolean }
const LEGENDS: Record<string, string> = { 'Sub-Legendary': 'Légendaire', Mythical: 'Fabuleux', 'Restricted Legendary': 'Légendaire majeur' };

/**
 * Devis du Masque : la force de l'espece (cube du total des stats de base) et le niveau, puis les IV (jusqu'a x3 s'ils sont parfaits),
 * et surtout la rarete : legendaire, fabuleux, chromatique. Les Capitaines touchent un bonus.
 */
export function appraise(m: Mon, s: Save): { terms: Term[]; total: number } {
  const { perBase, perLevel, perfect, shiny, legend, bonus } = ATOMIC.sale, sp = dex.species.get(m.species), st = sp.baseStats;
  const bst = st.hp + st.atk + st.def + st.spa + st.spd + st.spe, ivs = Object.values(m.ivs).reduce((a, b) => a + b, 0);
  const terms: Term[] = [{ label: `Espèce (total ${bst})`, value: Math.round((bst / 100) ** 3 * perBase) }, { label: `Niveau ${m.level}`, value: m.level * perLevel }];
  terms.push({ label: `IV ${ivs}/186`, value: Math.round((1 + perfect * (ivs / 186) ** 2) * 100) / 100, times: true });
  const tag = sp.tags.find(t => legend[t]);
  if (tag) terms.push({ label: LEGENDS[tag] ?? tag, value: legend[tag], times: true });
  if (m.shiny) terms.push({ label: 'Chromatique', value: shiny, times: true });
  if (rankOf(s) >= 2) terms.push({ label: 'Prime de Capitaine', value: 1 + bonus, times: true });
  const total = terms.reduce((p, t) => (t.times ? p * t.value : p + t.value), 0);
  return { terms, total: Math.round(total / 10) * 10 };
}

export const price = (m: Mon, s: Save): number => appraise(m, s).total;
/** Un chromatique ou un legendaire vaut aussi plus de confiance. */
export const trust = (m: Mon): number => (m.shiny || dex.species.get(m.species).tags.some(t => ATOMIC.sale.legend[t]) ? ATOMIC.sale.rare : ATOMIC.sale.points);

/** Vend un Pokemon au Masque : renvoie la somme touchee. */
export function sellMon(s: Save, m: Mon): number {
  const gain = price(m, s);
  part(s, m);
  s.money += gain;
  score(s, trust(m));
  s.flags[FLAGS.sold] = (s.flags[FLAGS.sold] ?? 0) + 1;
  return gain;
}

/** Recompense d'une commande. Le reseau garde par le joueur paie la moitie en plus. */
export const reward = (t: Tier, s: Save): number => Math.round(t.money * (s.flags[FLAGS.network] === 1 ? 1.5 : 1));

/** Retire un Pokemon de l'equipe ou de la boite ; son objet revient dans le sac. */
export function part(s: Save, m: Mon): void {
  s.party = (s.party ?? []).filter(o => o !== m);
  s.box = (s.box ?? []).filter(o => o !== m);
  if (m.item) s.bag[m.item] = (s.bag[m.item] ?? 0) + 1;
}

export function score(s: Save, n: number): void { s.flags[FLAGS.points] = points(s) + n; }
