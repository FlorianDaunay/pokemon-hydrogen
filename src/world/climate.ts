/**
 * Heure, saison et meteo, calculees depuis l'horloge : tous les joueurs voient la meme chose sans rien echanger.
 * Reglages dans content/climate.json.
 */
// `with` : les outils lancent ce fichier directement avec Node.
import data from '../../content/climate.json' with { type: 'json' };

export type Season = 'printemps' | 'ete' | 'automne' | 'hiver';
export type Weather = keyof typeof data.weathers;
export type Ambient = 'petales' | 'feuilles' | 'lucioles' | 'fonds' | 'recif' | 'varech' | 'abysses' | 'fumeurs' | 'glaces' | 'geode' | 'vase' | 'givre' | 'poussiere' | 'braises' | 'spores' | 'eclats' | 'sylve' | 'pollen' | 'retombees' | 'sel' | 'vapeurs' | 'follets';
interface Table {
  dayMinutes: number;
  seasonHours: number;
  /** Decalage par rapport a l'heure universelle : la saison change a minuit en France. */
  seasonShiftHours: number;
  weatherMinutes: number;
  /** Habillage d'un biome selon la saison : il emprunte les textures d'un autre. */
  skins: Record<string, Partial<Record<Season, string>>>;
  ambient: Record<string, Partial<Record<Season, Ambient>>>;
  /** Sous terre, sous l'eau et dans quelques lieux rares : ambiance permanente de chaque biome. */
  depths: Record<string, Ambient>;
  /** Chances de chaque temps, par biome et par saison. */
  zones: Record<string, Record<Season, Partial<Record<Weather, number>>>>;
  /** `battle` : meteo du simulateur. `boost` : types plus ou moins frequents. */
  weathers: Record<Weather, { name: string; battle?: string; boost: Record<string, number> }>;
  night: Record<string, number>; day: Record<string, number>;
}
export const CLIMATE = data as unknown as Table;
export const SEASONS: Season[] = ['printemps', 'ete', 'automne', 'hiver'];
export const SEASON_NAMES: Record<Season, string> = { printemps: 'Printemps', ete: 'Été', automne: 'Automne', hiver: 'Hiver' };
/** Valeurs imposees, pour les essais. */
export const force: { hour?: number; season?: Season; weather?: Weather } = {};

/** Heure du jeu, de 0 a 24 : un jour complet dure `dayMinutes`. */
export const hourAt = (now: number): number => force.hour ?? now / 60_000 / CLIMATE.dayMinutes % 1 * 24;
/** Moitie du temps : dix minutes de jour, dix minutes de nuit. */
export const isNight = (hour: number): boolean => hour >= 18 || hour < 6;
export function phase(hour: number): 'Aube' | 'Jour' | 'Crépuscule' | 'Nuit' {
  return hour >= 5 && hour < 7 ? 'Aube' : hour >= 17 && hour < 19 ? 'Crépuscule' : isNight(hour) ? 'Nuit' : 'Jour';
}
export const seasonAt = (now: number): Season => force.season ?? SEASONS[Math.floor((now / 3_600_000 + CLIMATE.seasonShiftHours) / CLIMATE.seasonHours) % 4];

/** Tirage reproductible entre 0 et 1. */
export function roll(n: number, text: string): number {
  let h = n | 0;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 0x5bd1e995) ^ h >>> 13;
  h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d);
  h = Math.imul(h ^ h >>> 12, 0x297a2d39);
  return ((h ^ h >>> 15) >>> 0) / 2 ** 32;
}

/** Temps qu'il fait dans un biome. Les regions ne changent pas toutes au meme moment. */
export function weatherAt(now: number, biome: string): Weather {
  const zone = CLIMATE.zones[biome];
  if (!zone) return 'clair';
  if (force.weather) return force.weather;
  const span = CLIMATE.weatherMinutes * 60_000, slot = Math.floor(now / span + roll(0, biome));
  const list = Object.entries(zone[seasonAt(now)]) as [Weather, number][];
  let at = roll(slot, biome) * list.reduce((n, [, w]) => n + w, 0);
  const got = (list.find(([, w]) => (at -= w) < 0) ?? list[0])[0];
  // Pas de grand soleil la nuit.
  return got === 'soleil' && isNight(hourAt(now)) ? 'clair' : got;
}

/** Feuilles, petales ou lucioles quand il fait beau. */
export function ambientAt(now: number, biome: string): Ambient | null {
  if (CLIMATE.depths[biome]) return CLIMATE.depths[biome];
  const a = CLIMATE.ambient[biome]?.[seasonAt(now)] ?? null;
  return (a === 'lucioles') === isNight(hourAt(now)) ? a : null;
}

/** Teinte generale, par heure : [heure, rouge, vert, bleu]. */
const LIGHT = [[0, 0.46, 0.52, 0.84], [4.6, 0.46, 0.52, 0.84], [6, 1, 0.82, 0.8], [7.4, 1, 1, 1], [16.6, 1, 1, 1], [18, 1, 0.76, 0.6], [19.4, 0.46, 0.52, 0.84], [24, 0.46, 0.52, 0.84]];
export function lightAt(hour: number): [number, number, number] {
  const i = Math.max(1, LIGHT.findIndex(l => l[0] > hour)), a = LIGHT[i - 1], b = LIGHT[i], t = (hour - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t) as [number, number, number];
}

/** Frequence d'un Pokemon selon ses types, le temps et l'heure. */
export function boost(types: string[], weather: Weather, night: boolean): number {
  return types.reduce((n, t) => n * (CLIMATE.weathers[weather].boost[t] ?? 1) * ((night ? CLIMATE.night : CLIMATE.day)[t] ?? 1), 1);
}
