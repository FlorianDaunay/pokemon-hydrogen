/** Icones : dessins au trait pour les menus, images du jeu pour les objets et les Pokemon. */
import { dex, speciesNum } from '../game/mons.ts';
import type { Mon, StatusId } from '../game/types.ts';
import type { Pack } from '../world/assets.ts';
import { itemIcon, typeName } from './names.ts';

/** Traces dans une grille de 24, trait arrondi. */
const LINES = {
  map: 'M3 6l6-2.5 6 2.5 6-2.5v14.5l-6 2.5-6-2.5-6 2.5zM9 3.5V18M15 6v14.5',
  ball: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h6M15 12h6M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  bag: 'M6 9a6 6 0 0 1 12 0v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM9 4.2V2.5h6v1.7M9 21v-6h6v6M6 12H3.5v6H6M18 12h2.5v6H18',
  quest: 'M6 3h9l4 4v14H6zM15 3v4h4M9 11.5l1.5 1.5 3-3M9 17h6.5',
  players: 'M9 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.3 3.3 0 0 1 0 6.2M17.5 14.3c2.5.6 4 2.6 4 5.7',
  options: 'M4 7h9M18.5 7H20M4 17h1.5M11 17h9M15.7 4.3a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4zM8.2 14.3a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4z',
  save: 'M4 4h12.5L20 7.5V20H4zM8 4v5h7V4M7.5 20v-6.5h9V20',
  close: 'M6 6l12 12M18 6L6 18', back: 'M10 5l-7 7 7 7M3 12h18', check: 'M4 12.5l5 5L20 6.5', plus: 'M12 4v16M4 12h16', minus: 'M4 12h16', next: 'M9 5l7 7-7 7',
  swap: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4', sword: 'M20 4l-9.5 9.5M20 4v4l-8 8-3-3 8-8zM6 12l6 6M8.5 15.5L4 20', run: 'M3 12h12M10 6l6 6-6 6M20 4v16',
  bike: 'M6 12.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM18 12.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM6 16.5l3.5-8h7l1.5 8M9.5 8.5l3.5 8H6M13 16.5l3.5-8M8 5.5h3M15 5h2.5',
  flag: 'M5 21V4M5 4.5h13l-3 4.5 3 4.5H5', link: 'M10 14a4 4 0 0 0 6 .4l3-3a4.2 4.2 0 0 0-6-6l-1.3 1.3M14 10a4 4 0 0 0-6-.4l-3 3a4.2 4.2 0 0 0 6 6l1.3-1.3',
  download: 'M12 3v12M7 10.5l5 5 5-5M4 20h16', upload: 'M12 16V4M7 8.5l5-5 5 5M4 20h16', home: 'M3 11.5L12 4l9 7.5M6 9.5V20h12V9.5M10 20v-5.5h4V20',
  play: 'M7 4l13 8-13 8z', history: 'M4 5v5h5M4.6 10a8 8 0 1 1-.6 4M12 8v4.5l3 2', music: 'M9 18V5l11-2v13M6.5 15.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM17.5 13.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  star: 'M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2 6.4 20.3l1.2-6.3L3 9.6l6.3-.8z', badge: 'M12 2.5l8 4.8v9.4l-8 4.8-8-4.8V7.3zM12 7l4 2.5v5L12 17l-4-2.5v-5z',
  coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10 17V7h3.2a2.8 2.8 0 0 1 0 5.6H8.5M8.5 15h5', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5.5l3.5 2', dex: 'M5 3h14v18H5zM5 9h14M8 6h.1M11 6h.1M9 13h6M9 17h6',
  pin: 'M12 21.5S5 14.6 5 9.5a7 7 0 0 1 14 0c0 5.1-7 12-7 12zM12 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', box: 'M3.5 8L12 3.5 20.5 8v8.5L12 21l-8.5-4.5zM3.5 8l8.5 4.5L20.5 8M12 12.5V21', up: 'M12 20V5M6 10.5L12 4.5l6 6', hand: 'M4 13h4l2 2h5a2 2 0 0 0 0-3.5h-3M15 13l4.5-2.5a1.8 1.8 0 0 1 2 2.9L15 18.5H8L4 18.5M13 3v6M10 6h6',
  heart: 'M12 20S3.5 14.5 3.5 8.8A4.6 4.6 0 0 1 12 6.4a4.6 4.6 0 0 1 8.5 2.4C20.5 14.5 12 20 12 20z', cross: 'M9 3.5h6V9h5.5v6H15v5.5H9V15H3.5V9H9z', berry: 'M12 8c-5 0-7 3-7 6.5S8 21 12 21s7-3 7-6.5S17 8 12 8zM12 8c0-3 1.5-5 5-5 0 3-2 5-5 5zM12 8C11 5.5 9 4.5 6.5 5', gem: 'M7 4h10l4.5 6L12 20.5 2.5 10zM2.5 10h19M9 10l3 10 3-10M9 10l2-6M15 10l-2-6', key: 'M7 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 12h10.5v4M17 12v3', spark: 'M12 2.5l2.3 7.2 7.2 2.3-7.2 2.3L12 21.5l-2.3-7.2L2.5 12l7.2-2.3z',
  mega: 'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM8 5.5c7 3 8 10 8 13M16 5.5c-7 3-8 10-8 13M9.5 9h5M9.5 15h5',
  pen: 'M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM14 6.5l3.5 3.5',
  chat: 'M4 5h16v11H10l-4.5 3.5V16H4zM8 9.5h8M8 12.5h5', aim: 'M12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM12 2v5M12 17v5M2 12h5M17 12h5', send: 'M3.5 11.5L20.5 4l-6 16.5-3-6.5zM11.5 14L20.5 4',
  disc: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM7 9a5.5 5.5 0 0 1 3-2.6',
  // Ciel
  aube: 'M3 18h18M6 14.5a6 6 0 0 1 12 0M12 3v3M4.5 7l1.8 1.8M19.5 7l-1.8 1.8M8 21.5h8', jour: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3L19 19M5 19l1.7-1.7M17.3 6.7L19 5', nuit: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
  nuage: 'M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.2 10.6 3.8 3.8 0 0 0 7 18z', pluie: 'M7 14h10a3.6 3.6 0 0 0 .5-7.2A5.6 5.6 0 0 0 6.6 7.3 3.4 3.4 0 0 0 7 14zM8 17.5l-1 3M12.5 17.5l-1 3M17 17.5l-1 3', orage: 'M7 14h10a3.6 3.6 0 0 0 .5-7.2A5.6 5.6 0 0 0 6.6 7.3 3.4 3.4 0 0 0 7 14zM12.5 12l-3 5h4l-2 4.5',
  neige: 'M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8M9.5 3.8L12 6l2.5-2.2M9.5 20.2L12 18l2.5 2.2', sable: 'M3 8h12a3 3 0 1 0-3-3M3 12h16M3 16h11a3 3 0 1 1-3 3', brume: 'M4 7h16M6.5 11h14M3.5 15h15M7 19h10',
  // Saisons
  printemps: 'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM12 9.5C9 6 10 3 12 3s3 3 0 6.5M14.4 11.2c1.5-4.3 4.6-4.3 5.2-2.4s-1.5 3.7-5.2 3.2M13.5 14c4.2 1.7 4.2 4.7 2.6 5.9s-3.9-.9-4.1-5.4M10.5 14c-4.2 1.7-4.2 4.7-2.6 5.9s3.9-.9 4.1-5.4M9.6 11.2C8.1 6.9 5 6.9 4.4 8.8s1.5 3.7 5.2 3.2',
  automne: 'M5 20L15 9M6.5 18.5C3 12 8 5 20 4c1 11-5 17-13.5 14.5z',
} as const;
export type IconName = keyof typeof LINES;

export function Icon({ name, size = 22, label }: { name: IconName; size?: number; label?: string }) {
  return <svg class="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}><path d={LINES[name]} /></svg>;
}

export const TYPE_COLORS: Record<string, string> = {
  Normal: '#8a8a6a', Fighting: '#a83028', Flying: '#7a6cc4', Poison: '#8a3a8a', Ground: '#a07a28', Rock: '#8a7a30', Bug: '#728214', Ghost: '#5f4a82', Steel: '#6f6f92', Fire: '#c8601c', Water: '#3f68c8', Grass: '#3f8f32', Electric: '#a88400', Psychic: '#c83c6a', Ice: '#3f8f8f', Dragon: '#5a30d8', Dark: '#5a4638', Fairy: '#b84a86',
};
/** Symbole plein de chaque type. */
const GLYPHS: Record<string, string> = {
  Normal: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z',
  Fighting: 'M5 6.5a2 2 0 0 1 3.6-1.2A2 2 0 0 1 12 5a2 2 0 0 1 3.5.3A2 2 0 0 1 19 6.5V14c0 4-3 7-7 7s-7-3-7-6.5zM7 12v1.8h6.5a2.3 2.3 0 0 0 2.3-2.3h-6z',
  Flying: 'M3 5c7 1 13 0 18-2 0 5-2 8-5 10 1 0 2 0 3-.3-1.5 3-4.5 4.3-7.5 4.3L8 21l-.5-5C4.5 14 3 10 3 5z',
  Poison: 'M12 3a8 8 0 0 0-8 7.6c0 2.7 1.3 4.7 3.5 5.8V20h9v-3.6c2.2-1.1 3.5-3.1 3.5-5.8A8 8 0 0 0 12 3zM8.7 9a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm6.6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  Ground: 'M2 19L8 8l3.5 5L15 5l7 14z', Rock: 'M8 4h7l6 7-3 9H6l-3-8zm0 3l-2 5 5-2 4-3z',
  Bug: 'M8 3l2 3a4 4 0 0 1 4 0l2-3 1.5 1-2 3.5 1 2H21V11h-4v2.5h4v1.7h-4.2L20 19l-1.4 1-2.6-3a5 5 0 0 1-8 0l-2.6 3L4 19l3.2-3.8H3v-1.7h4V11H3V9.5h4.5l1-2L6.5 4z',
  Ghost: 'M12 3a7.5 7.5 0 0 0-7.5 7.5V21L8 18.5l2 2.5 2-2.5 2 2.5 2-2.5 3.5 2.5V10.5A7.5 7.5 0 0 0 12 3zM9 8.5a1.7 2 0 1 1 0 4 1.7 2 0 0 1 0-4zm6 0a1.7 2 0 1 1 0 4 1.7 2 0 0 1 0-4z',
  Steel: 'M7 3.5h10l5 8.5-5 8.5H7L2 12zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  Fire: 'M13 2c1 4 6 6.5 6 12a7 7 0 0 1-14 0c0-3 1.5-4.5 2.5-6.5.7 1.5 1.5 2 2.5 2.5C10.5 7 10.5 4.5 13 2zm-1 11c-2 1.5-2.5 2.5-2.5 4a2.5 2.5 0 0 0 5 0c0-1.5-1-2.5-2.5-4z',
  Water: 'M12 2.5s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12zM8 14.5c0 2.5 1.5 4 4 4v-1.7c-1.5 0-2.3-.8-2.3-2.3z',
  Grass: 'M21 3C9 3 3 8 3 14.5c0 1.3.3 2.5.8 3.5C7 14 10 11.5 14 9.5 10.5 13 7 16 4.5 21h2.2l1.5-2.5C16 20.5 21 14 21 3z',
  Electric: 'M14 2L4.5 14H11l-1.5 8L19.5 9.5H13z', Psychic: 'M12 5c5 0 8.5 4 10 7-1.5 3-5 7-10 7S3.5 15 2 12c1.5-3 5-7 10-7zm0 2.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4zm0 2.4a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z',
  Ice: 'M11 2h2v4.3l2.5-1.5 1 1.7L13 8.6v1.7l1.5-.9 5.2-3 1 1.7-3.7 2.2 2.5 1.5-1 1.7-4-2.3-.5.3v.2l5.5 3.2-1 1.7-3.7-2.2v3h-2v-4.5L13 13.7v2.7l3.5 2-1 1.7-2.5-1.5V22h-2v-3.4l-2.5 1.5-1-1.7 3.5-2v-2.7l-1.5.9-5.2 3-1-1.7L7 13.7l-2.5-1.5 1-1.7 4 2.3.5-.3v-.2L4.3 9.1l1-1.7L9 9.6v-3h2z',
  Dragon: 'M3 4c4 0 6 1.5 7.5 4L12 4l2 4.5C16 6 18 5 21.5 5 20 7 20 9 20 11c0 5.5-3.5 10-8.5 10C7 21 4 18 4 15c2 1.5 4 1.5 5.5.5C5.5 14 3.5 10 3 4zm11 7l-1 2.5 3.5-.5z',
  Fairy: 'M12 2l2.2 6.1L20 5.5l-2.8 5.6L22 14l-5.8.9L17 21l-5-3.8L7 21l.8-6.1L2 14l4.8-2.9L4 5.5l5.8 2.6zM12 10a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z',
  Dark: 'M16.5 3.2A9.5 9.5 0 1 0 21.5 15 8 8 0 0 1 16.5 3.2z',
};

export function TypeGlyph({ type, size = 16 }: { type: string; size?: number }) {
  return <svg class="glyph" viewBox="0 0 24 24" width={size} height={size} fill="currentColor" fill-rule="evenodd" aria-hidden><path d={GLYPHS[type] ?? GLYPHS.Normal} /></svg>;
}
/** Pastille d'un type ; `small` ne garde que le symbole. */
export function TypeBadge({ type, small }: { type: string; small?: boolean }) {
  return <span class={`type${small ? ' small' : ''}`} style={{ background: TYPE_COLORS[type] }} title={typeName(type)} role={small ? 'img' : undefined} aria-label={small ? typeName(type) : undefined}><TypeGlyph type={type} size={small ? 14 : 15} />{!small && typeName(type)}</span>;
}
export const Types = ({ species, small }: { species: string; small?: boolean }) => <span class="types">{dex.species.get(species).types.map(t => <TypeBadge key={t} type={t} small={small} />)}</span>;

const KIND_PATH = { Physical: 'M12 1.5l2.5 5.7 6-2-2 6L24 12l-5.5 2.3 2 6-6-2L12 22.5l-2.5-4.2-6 2 2-6L0 12l5.5-.8-2-6 6 2z', Special: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', Status: 'M12 2.5l8.5 3v6c0 5-3.5 8.5-8.5 10.5-5-2-8.5-5.5-8.5-10.5v-6z' };
const KIND_NAME = { Physical: 'Physique', Special: 'Spéciale', Status: 'Statut' };
/** Physique, speciale ou de statut. */
export const Kind = ({ kind }: { kind: keyof typeof KIND_PATH }) => <svg class={`kind ${kind}`} viewBox="0 0 24 24" width={17} height={17} fill="currentColor" fill-rule="evenodd" role="img" aria-label={KIND_NAME[kind]}><title>{KIND_NAME[kind]}</title><path d={KIND_PATH[kind]} /></svg>;

const STATUS: Record<string, [string, string, string]> = { brn: ['BRÛ', '#c8601c', 'Brûlé'], par: ['PAR', '#a88400', 'Paralysé'], slp: ['SOM', '#6f6f92', 'Endormi'], frz: ['GEL', '#3f8f8f', 'Gelé'], psn: ['PSN', '#8a3a8a', 'Empoisonné'], tox: ['PSN', '#6a1a6a', 'Gravement empoisonné'] };
export function Status({ id }: { id: StatusId }) { const s = STATUS[id]; return s ? <span class="status" style={{ background: s[1] }} title={s[2]}>{s[0]}</span> : null; }

export const Sex = ({ of }: { of: Mon['gender'] }) => of === 'N' ? null : <span class={`sex ${of}`} aria-label={of === 'M' ? 'mâle' : 'femelle'}>{of === 'M' ? '♂' : '♀'}</span>;

/** Image 32x32 d'un objet. */
export function ItemIcon({ pack, id, size = 32 }: { pack: Pack; id: string; size?: number }) {
  const path = itemIcon(id);
  return pack.has(path) ? <img class="pixel" src={pack.url(path)} width={size} height={size} alt="" /> : <Icon name="bag" size={size * 0.7} />;
}

/** Petite icone animee d'un Pokemon (deux poses l'une sous l'autre). Un Pokemon K.O. ne bouge plus. */
export function MonIcon({ pack, species, size = 32, still }: { pack: Pack; species: string; size?: number; still?: boolean }) {
  return <span class={`monicon${still ? ' still' : ''}`} aria-hidden style={{ '--s': `${size}px`, backgroundImage: `url(${pack.url(`icone/mon/${speciesNum(species)}.png`)})` }} />;
}
