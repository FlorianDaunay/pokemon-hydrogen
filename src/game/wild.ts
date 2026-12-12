/** Rencontres sauvages : table du lieu, sinon celle du biome, modulee par l'heure, la saison et la meteo. */
import encountersJson from '../../content/encounters.json';
import { boost, type Season, type Weather } from '../world/climate.ts';
import { grown, wildItem } from './growth.ts';
import { createMon, dex } from './mons.ts';
import type { Mon } from './types.ts';

/** Une espece dans une table. Sans condition, elle est toujours presente. */
export interface Encounter { species: string; rate: number; time?: 'jour' | 'nuit'; seasons?: Season[]; weathers?: Weather[] }
export interface EncounterTable { levels: [number, number]; mons: Encounter[] }
export interface Encounters { biomes: Record<string, EncounterTable>; /** Par nom de lieu : remplace la table du biome. */ places: Record<string, EncounterTable> }
export const ENCOUNTERS = encountersJson as unknown as Encounters;

export interface Spot { biome: string; area: string; season: Season; weather: Weather; night: boolean }
/** Chance de rencontre a chaque pas dans les hautes herbes. */
export const RATE = 0.1;
/** Les sauvages suivent la progression : les arenes se font dans n'importe quel ordre. */
const PER_BADGE = 3;

/** Especes presentes et leurs chances, de somme 1. */
export function odds(at: Spot, all: Encounters = ENCOUNTERS): { species: string; chance: number }[] {
  const table = all.places[at.area] ?? all.biomes[at.biome] ?? all.biomes.prairie;
  const here = table.mons.filter(m => (!m.time || (m.time === 'nuit') === at.night) && (!m.seasons || m.seasons.includes(at.season)) && (!m.weathers || m.weathers.includes(at.weather)));
  const list = (here.length ? here : table.mons).map(m => ({ species: m.species, chance: m.rate * boost(dex.species.get(m.species).types, at.weather, at.night) }));
  const total = list.reduce((n, m) => n + m.chance, 0);
  return list.map(m => ({ ...m, chance: m.chance / total }));
}

export function wildMon(at: Spot, badges: number, random = Math.random): Mon {
  const { levels: [min, max] } = ENCOUNTERS.places[at.area] ?? ENCOUNTERS.biomes[at.biome] ?? ENCOUNTERS.biomes.prairie, list = odds(at);
  let roll = random();
  const { species } = list.find(m => (roll -= m.chance) < 0) ?? list[0];
  const level = Math.min(100, min + Math.floor(random() * (max - min + 1)) + badges * PER_BADGE);
  const id = grown(species, level);
  return createMon({ species: id, level, item: wildItem(id, random()) }, { id: 'sauvage', name: 'Sauvage' }, random);
}
