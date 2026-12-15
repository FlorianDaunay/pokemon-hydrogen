/** Choix de la musique d'apres la situation. Les morceaux sont listes dans content/music.json. */
export type Jingle = 'level' | 'item' | 'quest' | 'caught' | 'evolved' | 'badge' | 'heal';
/** Bruitages joues par-dessus la musique. */
export type Effect = 'hit' | 'hitStrong' | 'hitWeak' | 'throw' | 'open' | 'shake' | 'click' | 'absorb' | 'faint' | 'flee' | 'statUp' | 'statDown' | 'heal' | 'status' | 'sparkle';
export type Foe = 'wild' | 'trainer' | 'leader' | 'duel' | 'elite' | 'master' | 'legend';
/** Morceau : `pl.` (Platine) ou `ss.` (SoulSilver) puis le nom d'origine sans `SEQ_`. `*` final : D le jour, N la nuit. */
export interface MusicTable {
  title: string; default: string; places: Record<string, string>; interiors: Record<string, string>;
  battle: Record<Foe, string>; victory: Record<Foe, string>;
  /** Combats contre un legendaire precis. Les autres prennent `battle.legend`. */
  legends: Record<string, string>; spotted: Record<string, string>;
  evolution: string; trade: string; surf: string; lava: string; bike: string; jingles: Record<Jingle, string>;
  effects: Record<Effect, string>;
  /** Bruitage d'une attaque qui n'a pas le sien, par type. Celles qui en ont un sont dans le pack (`data/move-sounds.json`). */
  typeSounds: Record<string, string>;
}
export interface Moment {
  map: string; area: string; night: boolean;
  battle: Foe | null; won: boolean;
  /** Sur le dos d'un Pokemon, a la surface. */
  surfing: boolean;
  /** Sur la lave. A velo. */
  lava?: boolean; biking?: boolean;
  /** Classe du dresseur qui approche. */
  facing: string | null;
  /** Espece du legendaire affronte. */
  legend?: string | null;
  evolving: boolean; trading: boolean;
}

export const variant = (id: string, night: boolean): string => id.replace('*', night ? 'N' : 'D');

/** Morceau du lieu, ou null dans une zone sans nom : on garde alors le precedent. */
export function placeTrack(t: MusicTable, m: Moment): string | null {
  const id = t.interiors[m.map.split(/[@-]/)[0]] ?? t.places[m.area];
  if (m.surfing && !t.interiors[m.map.split(/[@-]/)[0]]) return m.lava ? t.lava : t.surf;
  if (m.biking) return t.bike;
  return id ? variant(id, m.night) : null;
}

/** Morceau qui passe avant celui du lieu. */
export function eventTrack(t: MusicTable, m: Moment): string | null {
  if (m.battle === 'legend' && !m.won && m.legend && t.legends[m.legend]) return t.legends[m.legend];
  if (m.battle) return (m.won ? t.victory : t.battle)[m.battle];
  if (m.trading) return t.trade;
  if (m.evolving) return t.evolution;
  if (m.facing !== null) return t.spotted[m.facing] ?? t.spotted.default;
  return null;
}

/** Tous les morceaux a mettre dans le pack. */
export function allTracks(t: MusicTable): string[] {
  const list = [t.title, t.default, t.evolution, t.trade, t.surf, t.lava, t.bike, ...[t.places, t.interiors, t.battle, t.victory, t.legends, t.spotted, t.jingles, t.effects, t.typeSounds].flatMap(g => Object.values(g))];
  return [...new Set(list.flatMap(id => [variant(id, false), variant(id, true)]))].sort();
}
