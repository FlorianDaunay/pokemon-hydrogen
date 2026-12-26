/** Rencontres sauvages : table du lieu, sinon celle du biome, modulee par l'heure, la saison et la meteo. */
import encountersJson from '../../content/encounters.json';
import { boost, type Season, type Weather } from '../world/climate.ts';
import { grown, wildItem } from './growth.ts';
import { createMon, dex } from './mons.ts';
import type { Mon } from './types.ts';

/** Une espece dans une table. Sans condition, elle est toujours presente. */
export interface Encounter { species: string; rate: number; time?: 'jour' | 'nuit'; seasons?: Season[]; weathers?: Weather[]; /** Canne minimale, de 1 a 3 (peche). */ rod?: number }
export interface EncounterTable { levels: [number, number]; /** Lieu : biome dominant, dont il suit le climat. */ biome?: string; mons: Encounter[] }
export interface Group { biomes: Record<string, EncounterTable>; /** Par nom de lieu : remplace la table du biome. */ places: Record<string, EncounterTable> }
/** Hautes herbes, puis surface de l'eau, puis peche. */
export interface Encounters extends Group { surf: Group; peche: Group; /** Surface de la lave. */ lave: Group }
export const ENCOUNTERS = encountersJson as unknown as Encounters;

export interface Spot { biome: string; area: string; season: Season; weather: Weather; night: boolean; /** Sur l'eau, ou rang de la canne a peche. Absent : a terre. */ water?: 'surf' | 'lave' | number }
/** Chance de rencontre a chaque pas dans les hautes herbes. */
export const RATE = 0.1, WATER_RATE = 0.05;
/** Niveaux gagnes a chaque rang de canne. */
const PER_ROD = 4;
/** Les sauvages suivent la progression : les arenes se font dans n'importe quel ordre. */
const PER_BADGE = 3;
/** Part des sauvages qui n'ont pas evolue malgre leur niveau : sans elle, les formes de base disparaitraient avec les badges. */
export const YOUNG = 0.3;

const tableAt = (at: Spot, all: Encounters): EncounterTable => { const g = at.water === 'surf' ? all.surf : at.water === 'lave' ? all.lave : at.water ? all.peche : all; return g.places[at.area] ?? g.biomes[at.biome] ?? g.biomes.prairie ?? Object.values(g.biomes)[0]; };

/** Especes presentes et leurs chances, de somme 1. */
export function odds(at: Spot, all: Encounters = ENCOUNTERS): { species: string; chance: number }[] {
  const table = tableAt(at, all), rod = typeof at.water === 'number' ? at.water : 3;
  const here = table.mons.filter(m => (m.rod ?? 1) <= rod && (!m.time || (m.time === 'nuit') === at.night) && (!m.seasons || m.seasons.includes(at.season)) && (!m.weathers || m.weathers.includes(at.weather)));
  const list = (here.length ? here : table.mons).map(m => ({ species: m.species, chance: m.rate * boost(dex.species.get(m.species).types, at.weather, at.night) }));
  const total = list.reduce((n, m) => n + m.chance, 0);
  return list.map(m => ({ ...m, chance: m.chance / total }));
}

/** `shiny` : chance d'un chromatique. */
export function wildMon(at: Spot, badges: number, random = Math.random, shiny = 1 / 4096): Mon {
  const { levels: [min, max] } = tableAt(at, ENCOUNTERS), list = odds(at);
  let roll = random();
  const { species } = list.find(m => (roll -= m.chance) < 0) ?? list[0];
  const level = Math.min(100, min + Math.floor(random() * (max - min + 1)) + badges * PER_BADGE + (typeof at.water === 'number' ? (at.water - 1) * PER_ROD : 0));
  const id = random() < YOUNG ? dex.species.get(species).id : grown(species, level);
  return createMon({ species: id, level, item: wildItem(id, random()), shiny: random() < shiny }, { id: 'sauvage', name: 'Sauvage' }, random);
}
