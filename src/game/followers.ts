/** Correspondance entre un Pokemon et sa planche de suiveur (SoulSilver pour les 493 premiers Pokemon). */
import { speciesNum } from './mons.ts';
import type { Mon } from './types.ts';

/** Especes qui occupent plusieurs planches : nombre de planches en plus, et si la deuxieme est la femelle. */
const EXTRA: [num: number, more: number, female?: boolean][] = [
  [3, 1, true], [25, 1, true], [154, 1, true], [172, 1], [201, 27], [202, 1, true], [208, 1, true], [214, 1, true], [386, 3], [412, 2], [413, 2], [415, 1, true],
  [422, 1], [423, 1], [443, 1, true], [444, 1, true], [445, 1, true], [449, 1, true], [450, 1, true], [479, 5], [487, 1], [492, 1],
];

export function followerSheet(m: Pick<Mon, 'species' | 'gender' | 'shiny'> | undefined): string {
  const num = m ? speciesNum(m.species) : 0;
  if (!m || num < 1 || num > 649) return '';
  // 5e generation : planches fabriquees a partir des sprites de combat (tools/rom/build-pack.ts).
  if (num > 493) return `follow5-${num}${m.shiny ? 's' : ''}`;
  let at = num;
  for (const [n, more, female] of EXTRA) { if (n < num) at += more; else if (n === num && female && m.gender === 'F') at++; }
  return `follow${at}${m.shiny ? 's' : ''}`;
}
