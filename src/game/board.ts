/** Classement des joueurs (tache 011), d'apres les resumes. Sans affichage. */
import type { Summary } from './summary.ts';

export type CategoryId = 'progression' | 'pokedex' | 'ace' | 'combats' | 'duels' | 'quetes' | 'chromatiques' | 'temps';
/** `by` : valeurs comparees dans l'ordre. `title` : titre du premier. */
export interface Category { id: CategoryId; label: string; title: string; by: (s: Summary) => number[] }
export const CATEGORIES: Category[] = [
  { id: 'progression', label: 'Progression', title: 'Légende d’Atomia', by: s => [s.badges, s.league, s.dex.caught] },
  { id: 'pokedex', label: 'Pokédex', title: 'Collectionneur', by: s => [s.dex.caught, s.dex.seen] },
  { id: 'ace', label: 'Ace', title: 'Maître de l’Ace', by: s => [s.ace?.level ?? 0, s.ace?.power ?? 0] },
  { id: 'combats', label: 'Combats', title: 'Terreur des routes', by: s => [s.battles.won] },
  { id: 'duels', label: 'Duels', title: 'Duelliste', by: s => [s.battles.duelsWon, -s.battles.duelsLost] },
  { id: 'quetes', label: 'Quêtes', title: 'Héros du peuple', by: s => [s.quests.done] },
  { id: 'chromatiques', label: 'Chromatiques', title: 'Chasseur d’étoiles', by: s => [s.shinies] },
  { id: 'temps', label: 'Temps de jeu', title: 'Increvable', by: s => [s.playSeconds] },
];
export const category = (id: CategoryId): Category => CATEGORIES.find(c => c.id === id)!;

const person = (id: string) => id.split('@')[0];
/** Une seule ligne par partie : la copie la plus recente, et `me`, toujours a jour, a la place de la sienne. */
export function players(list: Summary[], me: Summary): Summary[] {
  const out = new Map<string, Summary>();
  for (const s of list) { const k = person(s.id), had = out.get(k); if (!had || s.at > had.at) out.set(k, s); }
  out.set(person(me.id), me);
  return [...out.values()];
}

export interface Ranked { rank: number; s: Summary }
/** Du meilleur au moins bon. A egalite, celui qui y est arrive en jouant moins longtemps passe devant. */
export function ranking(all: Summary[], c: Category): Ranked[] {
  return all.map(s => ({ s, v: c.by(s) })).sort((a, b) => {
    for (let i = 0; i < a.v.length; i++) if (a.v[i] !== b.v[i]) return b.v[i] - a.v[i];
    return a.s.playSeconds - b.s.playSeconds || (a.s.id < b.s.id ? -1 : 1);
  }).map(({ s }, i) => ({ rank: i + 1, s }));
}
/** Version courte : les trois premiers et moi, ou le quatrieme si j'en fais partie. */
export function short(list: Ranked[], me: string): Ranked[] {
  const mine = list.find(r => r.s.id === me);
  return [...list.slice(0, 3), ...mine && mine.rank > 3 ? [mine] : list.slice(3, 4)];
}
/** Titres de chacun : premier d'une categorie, s'il y a quelqu'un a battre et autre chose que zero. */
export function titles(all: Summary[]): Map<string, Category[]> {
  const out = new Map<string, Category[]>();
  if (all.length > 1) for (const c of CATEGORIES) { const { s } = ranking(all, c)[0]; if (c.by(s)[0] > 0) out.set(s.id, [...out.get(s.id) ?? [], c]); }
  return out;
}
