/**
 * Premier Pokemon : cinq questions de caractere, sans rapport visible avec les types.
 * Chaque reponse donne des traits, chaque Pokemon du vivier en a trois ; le jeu propose les meilleurs accords, de types differents.
 */
import json from '../../content/starters.json';
import { dex } from './mons.ts';

export interface Answer { text: string; traits: string[] }
export interface Question { id: string; text: string; answers: Answer[] }
export interface Candidate { species: string; traits: string[]; moves?: string[] }
export const INTRO = json.intro;
export const QUESTIONS = json.questions as Question[];
export const POOL = json.pool as Candidate[];

const type = (species: string): string => dex.species.get(species).types[0];
/** Departage les egalites sans favoriser le debut de la liste, toujours pareil pour les memes reponses. */
const tie = (key: string): number => { let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 2 ** 32; };

/** `answers` : rang de la reponse choisie a chaque question. Propositions par pages de trois : la premiere colle le mieux, toutes les especes finissent par passer. */
export function proposals(answers: number[]): string[][] {
  const traits = answers.flatMap((a, i) => QUESTIONS[i].answers[a]?.traits ?? []), key = answers.join('');
  const score = (c: Candidate) => c.traits.reduce((n, t) => n + traits.filter(x => x === t).length, 0) + tie(key + c.species);
  const left = [...POOL].sort((a, b) => score(b) - score(a)).map(p => p.species), pages: string[][] = [];
  while (left.length) {
    const page: string[] = [];
    for (const s of [...left]) if (page.length < 3 && !page.some(p => type(p) === type(s))) { page.push(s); left.splice(left.indexOf(s), 1); }
    while (page.length < 3 && left.length) page.push(left.shift()!);
    pages.push(page);
  }
  return pages;
}

/** Attaques de depart imposees, pour ceux qui n'en ont aucune offensive au niveau 5. */
export const starterMoves = (species: string): string[] | undefined => POOL.find(p => p.species === species)?.moves;
