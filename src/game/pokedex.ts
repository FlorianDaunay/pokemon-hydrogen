/** Pokedex : ou, quand et avec quelles chances on rencontre chaque espece, d'apres content/encounters.json. */
import habitatsJson from '../../content/habitats.json';
import { CLIMATE, SEASONS, type Season, type Weather } from '../world/climate.ts';
import { grown } from './growth.ts';
import { dex } from './mons.ts';
import { ENCOUNTERS, odds, type Spot } from './wild.ts';

export const DEX_SIZE = 649;
const HABITATS = habitatsJson as Record<string, string>;
/** Especes du Pokedex, par numero. */
export const DEX = Array.from({ length: DEX_SIZE }, (_, i) => i + 1).map(n => dex.species.all().find(s => s.num === n && !s.forme)!.id);

export type Way = 'herbes' | 'eau' | 'peche' | 'lave';
export interface Habitat {
  place: string; way: Way;
  /** Espece tiree : celle-ci, ou sa pre-evolution qui a grandi avec les badges. */
  from: string;
  /** Niveaux sans badge. */
  levels: [number, number];
  /** Badges a partir desquels on la voit sous cette forme. */
  badges: number;
  /** Au-dela, elle a evolue, sauf les jeunes de l'espece tiree (`YOUNG`). */
  until: number;
  /** Chances les plus faibles (hors zero) et les plus fortes, selon le moment. */
  low: number; high: number;
  /** Conditions necessaires. Absentes : n'importe quand. */
  time?: 'jour' | 'nuit'; seasons?: Season[]; weathers?: Weather[]; rod?: number;
  /** Meilleur moment. */
  best: { night: boolean; season: Season; weather: Weather };
}

const WAYS: [Way, Spot['water']][] = [['herbes', undefined], ['eau', 'surf'], ['peche', 3], ['lave', 'lave']];
/** Niveaux gagnes par badge, comme dans wild.ts. */
const PER_BADGE = 3;

interface Moment { night: boolean; season: Season; weather: Weather }
/** Fonds marins : la nuit s'y sent, pas la meteo. Sous terre, seules les saisons comptent. */
const SEA = new Set(['fonds', 'recif', 'varech', 'abysses', 'fumeurs', 'glaces', 'geode', 'vase']);
/** Tous les moments possibles dans un biome. */
export function moments(biome: string): Moment[] {
  const zone = CLIMATE.zones[biome];
  if (!zone) return SEASONS.flatMap(season => (SEA.has(biome) ? [false, true] : [false]).map(night => ({ night, season, weather: 'clair' as const })));
  return SEASONS.flatMap(season => [false, true].flatMap(night => (Object.keys(zone[season]) as Weather[]).filter(w => !(night && w === 'soleil')).map(weather => ({ night, season, weather }))));
}
/** Nombres de badges avec lesquels on la voit souvent sous cette forme : les sauvages grandissent avec le joueur. */
const badgesFor = (from: string, to: string, [min, max]: [number, number]): number[] => [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(b => { for (let l = min; l <= max; l++) if (grown(from, l + b * PER_BADGE) === to) return true; return false; });

let index: Map<string, Habitat[]> | null = null;
export function habitats(species: string): Habitat[] {
  index ??= build();
  return index.get(species) ?? [];
}
function build(): Map<string, Habitat[]> {
  const out = new Map<string, Habitat[]>();
  for (const [way, water] of WAYS) {
    const group = way === 'herbes' ? ENCOUNTERS : way === 'eau' ? ENCOUNTERS.surf : way === 'peche' ? ENCOUNTERS.peche : ENCOUNTERS.lave;
    const tables = [...Object.entries(group.biomes).map(([b, t]) => ({ place: HABITATS[b] ?? b, biome: b, area: '', t })), ...Object.entries(group.places).map(([a, t]) => ({ place: a, biome: t.biome ?? 'dorsale', area: a, t }))];
    for (const { place, biome, area, t } of tables) {
      const all = moments(biome).map(m => ({ ...m, list: odds({ biome, area, water, ...m }) }));
      for (const from of new Set(t.mons.map(m => m.species))) {
        const when = all.flatMap(m => { const c = m.list.find(x => x.species === from)?.chance ?? 0; return c > 0 ? [{ ...m, c }] : []; });
        if (!when.length) continue;
        const best = when.reduce((a, b) => b.c > a.c ? b : a), only = <T,>(f: (m: Moment) => T) => { const here = new Set(when.map(f)); return here.size < new Set(all.map(f)).size ? [...here] : undefined; };
        const nights = only(m => m.night), h = {
          place, way, from, levels: t.levels, low: Math.min(...when.map(m => m.c)), high: best.c, best: { night: best.night, season: best.season, weather: best.weather },
          ...nights ? { time: nights[0] ? 'nuit' as const : 'jour' as const } : {}, ...only(m => m.season) ? { seasons: only(m => m.season) } : {},
          // Une meteo rare peut n'exister que dans certaines saisons : seules les tables disent si elle est necessaire.
          ...t.mons.filter(m => m.species === from).every(m => m.weathers) ? { weathers: [...new Set(t.mons.filter(m => m.species === from).flatMap(m => m.weathers!))] } : {},
          ...way === 'peche' ? { rod: Math.min(...t.mons.filter(m => m.species === from).map(m => m.rod ?? 1)) } : {},
        };
        for (let s = dex.species.get(from), id = from; ;) {
          const badges = badgesFor(from, id, t.levels);
          // L'espece tiree se voit toujours : une part des sauvages n'evolue pas.
          if (badges.length || id === from) out.set(id, [...out.get(id) ?? [], { ...h, badges: id === from ? 0 : badges[0], until: badges.at(-1) ?? -1 }]);
          const next = s.evos.map(e => dex.species.get(e)).find(e => grown(from, 100) === e.id || grown(e.id, 100) === grown(from, 100) && e.num <= DEX_SIZE && !e.forme);
          if (!next || next.id === id) break;
          s = next; id = next.id;
        }
      }
    }
  }
  for (const list of out.values()) list.sort((a, b) => a.badges - b.badges || b.high - a.high);
  return out;
}
