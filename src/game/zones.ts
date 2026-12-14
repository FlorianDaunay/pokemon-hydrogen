/**
 * Carte a decouvrir zone par zone : chaque zone a sa veilleuse, une lanterne des anciens d'Isotopia.
 * S'en approcher la rallume, dessine la zone sur la carte et en fait un point d'arrivee pour Vol.
 * Tout tient dans les drapeaux de la sauvegarde : `veilleuse.<zone>` et `visite.<lieu>`.
 */
import zonesJson from '../../content/zones.json';
import { roll } from '../world/climate.ts';
import { nearest, type PlaceName, type World } from '../world/map.ts';
import type { Position, Save } from './types.ts';

/** `x`, `y` : la veilleuse. La zone est tout ce qui en est plus proche que des autres. */
export interface Zone { id: string; name: string; x: number; y: number }
export const ZONES = zonesJson as Zone[];
/** Distance, en cases, a laquelle une veilleuse se rallume. */
export const NEAR = 2;

const lit = (id: string) => `veilleuse.${id}`;
export const isLit = (s: Save, z: Zone): boolean => s.flags[lit(z.id)] > 0;
export const light = (s: Save, z: Zone): void => { s.flags[lit(z.id)] = 1; };
export const litCount = (s: Save): number => ZONES.filter(z => isLit(s, z)).length;

/** Ondulation douce, pour que les limites ne soient pas des traits droits. */
const wave = (x: number, y: number, k: number) => Math.sin(x / 11 + k) * 5 + Math.sin(y / 7 + k * 2.3) * 4 + Math.sin((x + y) / 4.3 + k) * 1.6;
export function zoneAt(x: number, y: number): Zone {
  const a = x + wave(y, x, 1), b = y + wave(x, y, 4);
  return ZONES.reduce((best, z) => Math.hypot(z.x - a, (z.y - b) * 1.15) < Math.hypot(best.x - a, (best.y - b) * 1.15) ? z : best);
}
let cells: Uint8Array | null = null;
/** Rang de la zone de chaque case, calcule une fois. */
export function zoneCells(w: number, h: number): Uint8Array {
  if (cells?.length === w * h) return cells;
  cells = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells[y * w + x] = ZONES.indexOf(zoneAt(x, y));
  return cells;
}
/** Grain du parchemin sur les zones inconnues, de 0 a 1. */
export const grain = (x: number, y: number): number => roll(x * 7919 + y, 'carte');

// --- Lieux visites et Vol ---

const slug = (name: string): string => name.normalize('NFD').replace(/[^a-zA-Z]+/g, '').toLowerCase();
const seen = (name: string) => `visite.${slug(name)}`;
export const visited = (s: Save, name: string): boolean => s.flags[seen(name)] > 0;
/** Retient un lieu nomme de la carte. Vrai la premiere fois. */
export function visit(s: Save, places: PlaceName[], name: string): boolean {
  if (visited(s, name) || !places.some(p => p.name === name)) return false;
  s.flags[seen(name)] = 1;
  return true;
}

export interface Stop { name: string; x: number; y: number }
/** Ou l'on peut voler : villes et lieux deja visites, et veilleuses rallumees. */
export const stops = (s: Save, places: PlaceName[]): Stop[] => [...places.filter(p => p.kind !== 'gate' && visited(s, p.name)), ...ZONES.filter(z => isLit(s, z)).map(z => ({ name: `Veilleuse : ${z.name}`, x: z.x, y: z.y }))];
/** Case ou se poser. */
export function landing(w: World, at: Stop, badges: number): Position | null {
  const free = nearest(w, at.x, at.y + 1, badges);
  return free && { map: w.map.id, ...free, dir: 'down' };
}

/** Partie commencee avant les veilleuses : ce qu'elle a deja parcouru est dessine d'office. */
export function catchUp(s: Save, places: PlaceName[], known: Stop[]): void {
  if (s.flags.carte) return;
  s.flags.carte = 1;
  if (s.playSeconds < 60) return;
  for (const p of known) { visit(s, places, p.name); light(s, zoneAt(p.x, p.y)); }
}
