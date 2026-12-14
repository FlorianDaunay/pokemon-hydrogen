/** Premier Pokemon : trois questions classent le vivier, et le jeu propose les trois meilleurs accords de types differents. */
import json from '../../content/starters.json';
import { dex } from './mons.ts';

export interface Question { id: string; text: string; answers: Record<string, string> }
export const QUESTIONS = json.questions as unknown as Question[];
export const POOL = json.pool as { species: string; tags: string[] }[];

const type = (species: string): string => dex.species.get(species).types[0];

/** Propositions, par pages de trois : la premiere page colle le mieux aux reponses, et toutes les especes finissent par passer. */
export function proposals(answers: string[]): string[][] {
  // Le lieu compte le plus : c'est lui qui donne les types.
  const score = (tags: string[]) => answers.reduce((n, a, i) => n + (tags.includes(a) ? i === 1 ? 2 : 1 : 0), 0);
  const left = POOL.map(p => ({ species: p.species, score: score(p.tags) })).sort((a, b) => b.score - a.score).map(p => p.species), pages: string[][] = [];
  while (left.length) {
    const page: string[] = [];
    for (const s of [...left]) if (page.length < 3 && !page.some(p => type(p) === type(s))) { page.push(s); left.splice(left.indexOf(s), 1); }
    while (page.length < 3 && left.length) page.push(left.shift()!);
    pages.push(page);
  }
  return pages;
}
