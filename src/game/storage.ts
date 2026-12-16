/** Rangement des Pokemon entre l'equipe et la boite : deplacer, echanger, trier. */
import { isLocked } from '../net/trade.ts';
import { speciesNum } from './mons.ts';
import type { Mon, Save } from './types.ts';

export type Side = 'party' | 'box';
export interface Spot { side: Side; /** Place visee ; au-dela de la fin, le Pokemon va au bout. */ index: number }

export const PARTY_SIZE = 6;
const list = (s: Save, side: Side) => (side === 'party' ? s.party : s.box);
export const sideOf = (s: Save, uid: string): Side | null => (s.party.some(m => m.uid === uid) ? 'party' : s.box.some(m => m.uid === uid) ? 'box' : null);

/**
 * Pose le Pokemon `uid` a la place `to`. Sur un autre Pokemon de l'autre cote, les deux s'echangent ; du meme cote, il s'y insere.
 * Renvoie la raison d'un refus, ou null si c'est fait. Rien ne change en cas de refus.
 */
export function moveMon(s: Save, uid: string, to: Spot): string | null {
  const from = sideOf(s, uid);
  if (!from) return 'Pokémon introuvable.';
  const src = list(s, from), m = src.find(x => x.uid === uid)!, at = src.indexOf(m), dst = list(s, to.side);
  if (from === to.side) {
    src.splice(at, 1);
    src.splice(Math.max(0, Math.min(to.index > at ? to.index - 1 : to.index, src.length)), 0, m);
    return null;
  }
  const other = to.index < dst.length ? dst[to.index] : undefined;
  if (isLocked(s, m.uid) || (other && isLocked(s, other.uid))) return 'Ce Pokémon est promis dans un échange.';
  // Essai sur des copies des listes : l'equipe doit garder un Pokemon en forme, et six au plus.
  const party = s.party.slice(), box = s.box.slice(), a = from === 'party' ? party : box, b = to.side === 'party' ? party : box;
  a.splice(a.indexOf(m), 1);
  if (other) { b.splice(b.indexOf(other), 1, m); a.splice(Math.min(at, a.length), 0, other); }
  else b.push(m);
  if (party.length > PARTY_SIZE) return 'L’équipe est pleine : pose-le sur un Pokémon de l’équipe pour les échanger.';
  if (!party.some(x => x.hp > 0)) return 'Il faut garder au moins un Pokémon en forme dans l’équipe.';
  s.party.splice(0, s.party.length, ...party); s.box.splice(0, s.box.length, ...box);
  return null;
}

export type Order = 'dex' | 'level' | 'name';
/** Trie la boite : numero du Pokedex, niveau ou nom. */
export function sortBox(s: Save, by: Order, name: (m: Mon) => string): void {
  const key: Record<typeof by, (a: Mon, b: Mon) => number> = {
    dex: (a, b) => speciesNum(a.species) - speciesNum(b.species) || b.level - a.level,
    level: (a, b) => b.level - a.level || speciesNum(a.species) - speciesNum(b.species),
    name: (a, b) => name(a).localeCompare(name(b), 'fr'),
  };
  s.box.sort(key[by]);
}
