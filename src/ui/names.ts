import json from '../../content/items.json';
import recent from '../../content/noms-6g.json';
import { abilityNum, dex, moveNum, speciesNum } from '../game/mons.ts';
import type { Mon } from '../game/types.ts';
import type { Pack } from '../world/assets.ts';

interface Names { species: string[]; moves: string[]; abilities: string[]; items: string[]; types: string[]; natures: string[]; moveDescriptions: string[]; itemDescriptions: string[]; abilityDescriptions: string[] }
let names: Names = { species: [], moves: [], abilities: [], items: [], types: [], natures: [], moveDescriptions: [], itemDescriptions: [], abilityDescriptions: [] };

const items = json as Record<string, { num: number; teach?: string; icon?: number; name?: string; desc?: string }>;

export function loadNames(pack: Pack): void { names = JSON.parse(new TextDecoder().decode(pack.bytes('data/names-fr.json'))); }
/** Attaques et talents de la 6e generation, absents des ROMs. */
const NEW = recent as unknown as Record<'moves' | 'abilities', Record<number, [string, string]>>;
/** « Méga-Dracaufeu X ». */
export const speciesName = (id: string): string => {
  const name = names.species[speciesNum(id)] || id, s = dex.species.get(id);
  return s.isMega ? `Méga-${name}${/ [XY]$/.test(s.forme.replace('-', ' ')) ? ` ${s.forme.slice(-1)}` : ''}` : name;
};
export const moveName = (id: string) => NEW.moves[moveNum(id)]?.[0] ?? (names.moves[moveNum(id)] || id);
export const abilityName = (id: string) => NEW.abilities[abilityNum(id)]?.[0] ?? (names.abilities[abilityNum(id)] || id);
/** Une CS porte le nom de son attaque. */
export const itemName = (id: string): string => { const teach = items[id]?.teach; return teach ? `${plainItem(id)} ${moveName(teach)}` : plainItem(id); };
const itemNum = (id: string) => items[id]?.num ?? dex.items.get(id).num;
/** Icone d'un objet. Ceux qui n'existaient pas en 4e generation en empruntent une. */
export const itemIcon = (id: string) => `icone/objet/${items[id]?.icon ?? itemNum(id)}.png`;
export const itemDescription = (id: string): string => { const it = items[id]; return it?.desc ?? (it?.teach ? moveDescription(it.teach) : names.itemDescriptions?.[itemNum(id)]) ?? ''; };
const plainItem = (id: string) => items[id]?.name ?? (names.items[itemNum(id)] || dex.items.get(id).name || id);
export const abilityDescription = (id: string) => NEW.abilities[abilityNum(id)]?.[1] ?? names.abilityDescriptions?.[abilityNum(id)] ?? '';
export const moveDescription = (id: string) => NEW.moves[moveNum(id)]?.[1] ?? names.moveDescriptions[moveNum(id)] ?? '';
/** Ordre des types dans les jeux. */
const TYPES = ['Normal', 'Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel', 'Fire', 'Water', 'Grass', 'Electric', 'Psychic', 'Ice', 'Dragon', 'Dark', 'Fairy'];
export const typeName = (t: string) => t === 'Fairy' ? 'Fée' : names.types[TYPES.indexOf(t)] || t;
const NATURES = ['hardy', 'lonely', 'brave', 'adamant', 'naughty', 'bold', 'docile', 'relaxed', 'impish', 'lax', 'timid', 'hasty', 'serious', 'jolly', 'naive', 'modest', 'mild', 'quiet', 'bashful', 'rash', 'calm', 'gentle', 'sassy', 'careful', 'quirky'];
export const natureName = (id: string) => (names.natures[NATURES.indexOf(id)] ?? id).toLowerCase();
export const monName = (m: Mon) => m.nickname ?? speciesName(m.species);
/** Son nom sous une autre forme ; un surnom ne change pas. */
export const formName = (m: Mon, species: string) => m.nickname ?? (dex.species.get(species).isMega ? speciesName(species) : monName(m));

export function monImage(pack: Pack, m: Pick<Mon, 'species' | 'shiny' | 'gender'>, view: 'front' | 'back' = 'front'): { url: string; num: number; pad: number; size: number; poses: number } {
  const num = speciesNum(m.species), s = m.shiny ? '-s' : '', mega = `battle/mega-${m.species}-${view}${s}.png`;
  // Un pack d'avant les Mega-Evolutions montre la forme de base.
  if (pack.has(mega)) return { num, url: pack.url(mega), pad: pack.pads[`mega-${m.species}-${view}`] ?? 0, size: 96, poses: 1 };
  const female = `battle/${num}-${view}-f${s}.png`, male = `battle/${num}-${view}${s}.png`;
  const path = (m.gender === 'F' && pack.has(female)) || !pack.has(male) ? female : male;
  // Les planches 4G font 80 pixels et contiennent deux poses cote a cote, celles de 5G 96 et une seule.
  return { num, size: num <= 493 ? 80 : 96, poses: num <= 493 ? 2 : 1, url: pack.url(path), pad: pack.pads[path.slice(7, -4).replace(/-s$/, '')] ?? 0 };
}
