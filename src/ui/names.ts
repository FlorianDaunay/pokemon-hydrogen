import itemsJson from '../../content/items.json';
import { abilityNum, dex, moveNum, speciesNum } from '../game/mons.ts';
import type { Mon } from '../game/types.ts';
import type { Pack } from '../world/assets.ts';

interface Names { species: string[]; moves: string[]; abilities: string[]; items: string[]; types: string[]; natures: string[]; moveDescriptions: string[]; itemDescriptions: string[]; abilityDescriptions: string[] }
let names: Names = { species: [], moves: [], abilities: [], items: [], types: [], natures: [], moveDescriptions: [], itemDescriptions: [], abilityDescriptions: [] };

export function loadNames(pack: Pack): void { names = JSON.parse(new TextDecoder().decode(pack.bytes('data/names-fr.json'))); }
export const speciesName = (id: string) => names.species[speciesNum(id)] || id;
export const moveName = (id: string) => names.moves[moveNum(id)] || id;
export const abilityName = (id: string) => names.abilities[abilityNum(id)] || id;
/** Une CS porte le nom de son attaque. */
export const itemName = (id: string): string => { const teach = (itemsJson as Record<string, { teach?: string }>)[id]?.teach; return teach ? `${plainItem(id)} ${moveName(teach)}` : plainItem(id); };
const itemNum = (id: string) => (itemsJson as Record<string, { num: number }>)[id]?.num ?? dex.items.get(id).num;
/** Icone d'un objet. Ceux qui n'existaient pas en 4e generation en empruntent une. */
export const itemIcon = (id: string) => `icone/objet/${(itemsJson as Record<string, { icon?: number }>)[id]?.icon ?? itemNum(id)}.png`;
export const itemDescription = (id: string): string => { const teach = (itemsJson as Record<string, { teach?: string }>)[id]?.teach; return (teach ? moveDescription(teach) : names.itemDescriptions?.[itemNum(id)]) ?? ''; };
const plainItem = (id: string) => names.items[itemNum(id)] || dex.items.get(id).name || id;
export const abilityDescription = (id: string) => names.abilityDescriptions?.[abilityNum(id)] ?? '';
export const moveDescription = (id: string) => names.moveDescriptions[moveNum(id)] ?? '';
/** Ordre des types dans les jeux. */
const TYPES = ['Normal', 'Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel', 'Fire', 'Water', 'Grass', 'Electric', 'Psychic', 'Ice', 'Dragon', 'Dark'];
export const typeName = (t: string) => names.types[TYPES.indexOf(t)] || t;
const NATURES = ['hardy', 'lonely', 'brave', 'adamant', 'naughty', 'bold', 'docile', 'relaxed', 'impish', 'lax', 'timid', 'hasty', 'serious', 'jolly', 'naive', 'modest', 'mild', 'quiet', 'bashful', 'rash', 'calm', 'gentle', 'sassy', 'careful', 'quirky'];
export const natureName = (id: string) => (names.natures[NATURES.indexOf(id)] ?? id).toLowerCase();
export const monName = (m: Mon) => m.nickname ?? speciesName(m.species);

export function monImage(pack: Pack, m: Pick<Mon, 'species' | 'shiny' | 'gender'>, view: 'front' | 'back' = 'front'): { url: string; num: number; pad: number } {
  const num = speciesNum(m.species), s = m.shiny ? '-s' : '';
  const female = `battle/${num}-${view}-f${s}.png`, male = `battle/${num}-${view}${s}.png`;
  const path = (m.gender === 'F' && pack.has(female)) || !pack.has(male) ? female : male;
  return { num, url: pack.url(path), pad: pack.pads[path.slice(7, -4).replace(/-s$/, '')] ?? 0 };
}
