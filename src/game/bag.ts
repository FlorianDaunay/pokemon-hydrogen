/** Sac, boutique et soins en dehors des combats. */
import shelvesJson from '../../content/rayons.json';
import shopJson from '../../content/shop.json';
import { applyMedicine, ITEMS } from '../battle/session.ts';
import { itemName, monName, moveName } from '../ui/names.ts';
import { befriend, evolution, levelUp, type Surroundings } from './growth.ts';
import { dex, learnable, machines, maxHp } from './mons.ts';
import type { Mon, Save, Stats } from './types.ts';

export type Prompt = { t: 'evolve'; uid: string; to: string; when: { on: 'level' | 'trade' } | { on: 'item'; item: string } } | { t: 'learn'; uid: string; move: string };
const STAT_NAMES: Record<keyof Stats, string> = { hp: 'PV', atk: 'Attaque', def: 'Défense', spa: 'Attaque Spéciale', spd: 'Défense Spéciale', spe: 'Vitesse' };
export interface UseResult { text: string; prompts?: Prompt[] }
const NONE: UseResult = { text: "Cela n'aurait aucun effet." };

export const price = (id: string) => ITEMS[id]?.price || (dex.items.get(id).isBerry ? 80 : dex.items.get(id).exists ? 2000 : 0);
/** Rayons du Grand magasin. */
export const SHELVES = shelvesJson as Record<string, { name: string; items: string[] }>;
export const stock = (badges: number) => (shopJson as { badges: number; items: string[] }[]).filter(s => s.badges <= badges).flatMap(s => s.items);
export const holdable = (id: string) => !!ITEMS[id]?.held || (!ITEMS[id] && dex.items.get(id).exists);
export const usable = (id: string) => { const i = ITEMS[id]; return !!i && !!(i.heal || i.cure || i.revive || i.pp || i.repel || i.candy || i.ev || i.stone || i.rod || i.teach || i.bike || i.link); };

export type Pocket = 'soins' | 'balls' | 'combat' | 'tenus' | 'baies' | 'outils' | 'tresors' | 'ct' | 'cles';
/** Poche du sac ou se range un objet. */
export function pocket(id: string): Pocket {
  const i = ITEMS[id];
  if (!i) return dex.items.get(id).isBerry ? 'baies' : 'tenus';
  if (i.ball) return 'balls';
  if (i.heal || i.cure || i.revive || i.pp) return 'soins';
  if (i.boost || i.focus) return 'combat';
  if (i.teach) return 'ct';
  if (i.rod || i.bike || i.key || i.link) return 'cles';
  return i.held ? 'tenus' : i.sell ? 'tresors' : 'outils';
}

/** Meilleure canne du sac, de 1 a 3, ou 0. */
export const hasRod = (s: Save): number => Math.max(0, ...Object.keys(s.bag).filter(id => s.bag[id] > 0).map(id => ITEMS[id]?.rod ?? 0));

/** Repousses du sac, le dernier utilise en premier, puis du plus court au plus long. */
export const repels = (s: Save, last = ''): string[] => Object.keys(ITEMS).filter(id => ITEMS[id].repel && s.bag[id] > 0)
  .sort((a, b) => Number(b === last) - Number(a === last) || ITEMS[a].repel! - ITEMS[b].repel!);

const CS = { surf: 'cs03', waterfall: 'cs05', dive: 'cs06', fly: 'cs02', /** Pas une attaque : la tenue ignifugee. */ lava: 'ignifuge' };
export type Skill = keyof typeof CS;
/** Sait surfer, remonter une cascade ou plonger : grace a la CS, ou a un Pokemon de l'equipe qui connait l'attaque. */
export const able = (s: Save, move: Skill): boolean => s.bag[CS[move]] > 0 || s.flags[`sait.${move}`] > 0 || s.party.some(m => m.moves.some(v => v.id === move));
/** Retient ce que l'equipe sait faire avant de partir sur l'eau : echanger le Pokemon en route ne laisse jamais coince sur une ile. */
export function remember(s: Save): void { for (const move of Object.keys(CS) as Skill[]) if (able(s, move)) s.flags[`sait.${move}`] = 1; }

export function add(s: Save, id: string, n: number): void {
  s.bag[id] = (s.bag[id] ?? 0) + n;
  if (s.bag[id] <= 0) delete s.bag[id];
}

/** `m` absent pour les objets sans cible. L'objet n'est depense que s'il a un effet. */
export function useItem(s: Save, id: string, m: Mon | undefined, move: string | undefined, at: Surroundings): UseResult {
  const it = ITEMS[id];
  if (!it || !(s.bag[id] > 0)) return NONE;
  const spend = (text: string, prompts?: Prompt[]): UseResult => { add(s, id, -1); return { text, prompts }; };
  if (it.repel) {
    if (s.flags.repousse > 0) return { text: 'Un Repousse fait encore effet.' };
    s.flags.repousse = it.repel;
    return spend(`${itemName(id)} éloigne les Pokémon sauvages faibles.`);
  }
  if (it.allParty) {
    const done = s.party.filter(x => applyMedicine('maxrevive', x));
    return done.length ? spend('Les Pokémon K.O. sont de nouveau en forme !') : NONE;
  }
  if (!m) return NONE;
  if (it.teach) {
    const move = it.teach;
    if (m.moves.some(x => x.id === move)) return { text: `${monName(m)} connaît déjà ${moveName(move)}.` };
    // Une CT suit la compatibilite des machines ; une CS, plus large, tout ce que l'espece peut apprendre.
    if (!(id.startsWith('ct') ? machines(m.species) : learnable(m.species)).has(move)) return { text: `${monName(m)} ne peut pas apprendre ${moveName(move)}.` };
    return { text: m.moves.length < 4 ? `${monName(m)} apprend ${moveName(move)} !` : '', prompts: [{ t: 'learn', uid: m.uid, move }] };
  }
  if (it.link) {
    // Le partenaire d'un Carabing ou d'un Escargaume est cherche dans l'equipe. Le cable ne s'use pas.
    const partner = s.party.find(x => x.uid !== m.uid && ['karrablast', 'shelmet'].includes(x.species))?.species;
    const to = evolution(m, { on: 'trade', partner }, at);
    return to ? { text: '', prompts: [{ t: 'evolve', uid: m.uid, to, when: { on: 'trade' } }] } : { text: `Le Câble Link ne fait rien à ${monName(m)}.` };
  }
  if (it.stone) {
    const to = evolution(m, { on: 'item', item: id }, at);
    return to ? spend('', [{ t: 'evolve', uid: m.uid, to, when: { on: 'item', item: id } }]) : NONE;
  }
  if (it.ev) {
    // Une vitamine ne depasse pas 100 par caracteristique, ni 510 en tout.
    const total = Object.values(m.evs).reduce((a, b) => a + b, 0), gain = Math.min(10, 100 - m.evs[it.ev], 510 - total);
    if (gain <= 0) return NONE;
    const before = maxHp(m);
    m.evs[it.ev] += gain;
    if (m.hp > 0) m.hp += maxHp(m) - before;
    befriend(m, 5, 3, 2);
    return spend(`${STAT_NAMES[it.ev]} de ${monName(m)} : la base augmente !`);
  }
  if (it.candy) {
    if (m.level >= 100) return NONE;
    const learn = levelUp(m), to = evolution(m, { on: 'level' }, at);
    const prompts: Prompt[] = learn.map(x => ({ t: 'learn', uid: m.uid, move: x }));
    if (to) prompts.push({ t: 'evolve', uid: m.uid, to, when: { on: 'level' } });
    return spend(`${monName(m)} monte au niveau ${m.level} !`, prompts);
  }
  const text = applyMedicine(id, m, move);
  return text ? spend(text) : NONE;
}

export function give(s: Save, id: string, m: Mon): string {
  if (!(s.bag[id] > 0) || !holdable(id)) return NONE.text;
  if (m.item) add(s, m.item, 1);
  m.item = id;
  add(s, id, -1);
  return `${monName(m)} tient maintenant ${itemName(id)}.`;
}
export function take(s: Save, m: Mon): string {
  if (!m.item) return NONE.text;
  const id = m.item;
  add(s, id, 1);
  delete m.item;
  return `${itemName(id)} retourne dans le sac.`;
}
/** CT et CS ne s'usent pas : une seule suffit, et on ne les revend pas. */
export const single = (id: string) => !!ITEMS[id]?.teach;
export function buy(s: Save, id: string, n: number): string {
  if (single(id) && (n > 1 || s.bag[id])) return `Tu as déjà ${itemName(id)}. Elle ne s’use pas !`;
  const cost = price(id) * n;
  if (cost > s.money) return "Tu n'as pas assez d'argent.";
  s.money -= cost;
  add(s, id, n);
  // Une Honor Ball offerte pour 10 Poke Balls, comme dans les jeux.
  if (id === 'pokeball' && n >= 10) { add(s, 'premierball', 1); return `Merci ! Et voici une ${itemName('premierball')} en cadeau.`; }
  return `${n} × ${itemName(id)} : ${cost} ₽. Merci !`;
}
export function sell(s: Save, id: string, n: number): string {
  if ((s.bag[id] ?? 0) < n || single(id)) return NONE.text;
  const gain = Math.floor(price(id) / 2) * n;
  add(s, id, -n);
  s.money += gain;
  return `${n} × ${itemName(id)} vendu : ${gain} ₽.`;
}
