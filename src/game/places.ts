/**
 * Maps et portes. Un interieur partage (Centre, Boutique) porte le nom de sa ville : `centre@salins`.
 * Deux joueurs dans deux Centres differents ne se voient donc pas, et l'on ressort toujours au bon endroit.
 */
import kindsJson from '../../content/props.json';
import alcalins from '../../content/maps/arene-alcalins.json';
import alluvial from '../../content/maps/arene-alluvial.json';
import arene from '../../content/maps/arene-cristallin.json';
import aurore from '../../content/maps/arene-aurore.json';
import calcaires from '../../content/maps/arene-calcaires.json';
import gorges from '../../content/maps/arene-gorges.json';
import metallique from '../../content/maps/arene-metallique.json';
import salins from '../../content/maps/arene-salins.json';
import atomia from '../../content/maps/atomia.json';
import boutique from '../../content/maps/boutique.json';
import centre from '../../content/maps/centre.json';
import abysses from '../../content/maps/donjon-abysses.json';
import englouti from '../../content/maps/donjon-englouti.json';
import fonds from '../../content/maps/fonds.json';
import souterrain from '../../content/maps/souterrain.json';
import type { Dive, GameMap, Prop, PropKind, World } from '../world/map.ts';
import { build, floorId, FURNITURE, landing, type Building } from './rooms.ts';
import type { Position } from './types.ts';

export const KINDS: Record<string, PropKind> = { ...kindsJson as unknown as Record<string, PropKind>, ...FURNITURE };
/** Maisons et immeubles, par nom. */
export const BUILDINGS: Record<string, Building> = Object.assign({}, ...Object.values(import.meta.glob<Record<string, Building>>('../../content/interieurs/*.json', { eager: true, import: 'default' })));
export const MAPS = Object.fromEntries([atomia, souterrain, fonds, centre, boutique, arene, salins, alluvial, gorges, calcaires, alcalins, metallique, aurore, englouti, abysses, ...Object.entries(BUILDINGS).flatMap(([id, b]) => build(id, b))].map(m => [m.id, m as unknown as GameMap]));

/** Map d'apres son nom, ou null si elle n'existe pas (ou plus). */
export function openMap(id: string): GameMap | null {
  const [base, town] = id.split('@'), map = Object.hasOwn(MAPS, base) ? MAPS[base] : null;
  if (!map || !town) return map;
  return doorOf(id) ? { ...map, id } : null;
}

/** Interieur d'un batiment, ou null s'il n'est pas encore construit. */
export function interiorOf(p: Prop): string | null {
  const kind = KINDS[p.model].interior;
  if (!kind || !p.id) return null;
  if (kind === 'maison') return p.id in BUILDINGS ? p.id : null;
  if (kind !== 'arene' && kind !== 'donjon') return `${kind}@${p.id}`;
  return `${kind}-${p.id}` in MAPS ? `${kind}-${p.id}` : null;
}

/** Case devant l'autre bout d'un passage. */
export function passageOf(from: string, p: Prop): Position | null {
  if (!KINDS[p.model].passage) return null;
  for (const m of Object.values(MAPS)) if (m.id !== from) for (const q of m.props)
    if (q.id === p.id && KINDS[q.model].passage) return { map: m.id, x: q.x + KINDS[q.model].entry![0], y: q.y + KINDS[q.model].h, dir: 'down' };
  return null;
}

/** Arrivee a l'autre bout d'un escalier. */
export function stairsOf(from: string, p: Prop): Position | null {
  const way = KINDS[p.model].stairs, [id, level = '0'] = from.split('/');
  if (!way) return null;
  const to = MAPS[floorId(id, +level + way)], end = to?.props.find(q => KINDS[q.model].stairs === -way);
  return end ? { map: to.id, ...landing(end) } : null;
}
/** Arrivee par l'ascenseur. */
export function liftOf(map: string): Position | null {
  const p = MAPS[map]?.props.find(q => KINDS[q.model].lift);
  return p ? { map, ...landing(p) } : null;
}

/** Lieu ou l'on se trouve : dans une maison, celui de la rue. */
export function areaAt(world: World, x: number, y: number): string {
  const out = world.map.house && doorOf(world.map.id), m = out ? openMap(out.map) : null;
  return out && m ? m.areaNames[m.areas[out.y][out.x]] ?? m.name : world.area(x, y);
}

/** Autre bout d'une plongee : la meme case, au fond ou a la surface. */
export function diveOf(from: string, d: Dive, x: number, y: number): Position | null {
  for (const m of Object.values(MAPS)) if (m.id !== from) for (const e of m.dives ?? [])
    if (e.id === d.id) return { map: m.id, x: e.x + Math.min(e.w - 1, x - d.x), y: e.y + Math.min(e.h - 1, y - d.y), dir: 'down' };
  return null;
}

/** Colonne de porte devant laquelle on se tient ? */
export const atDoor = (p: Prop, x: number, y: number): boolean => y === p.y + KINDS[p.model].h - 1 && !!KINDS[p.model].entry?.includes(x - p.x);

/** Lieu de reveil apres une defaite : le Centre ou l'on est entre en dernier, sinon le plus proche de `home`. */
export function refuge(home: Position): Position {
  const at = (id: string): Position | null => { const w = openMap(id)?.wake; return w ? { map: id, x: w.x, y: w.y, dir: w.dir } : null; };
  const known = at(home.map);
  if (known) return known;
  const out = doorOf(home.map) ?? home, far = (m: string, x: number, y: number) => (m === out.map ? 0 : 1e6) + Math.hypot(x - out.x, y - out.y);
  const all = Object.values(MAPS).filter(m => !m.exits).flatMap(m => m.props.flatMap(p => { const id = interiorOf(p), to = id ? at(id) : null; return to ? [{ to, d: far(m.id, p.x, p.y) }] : []; }));
  return all.reduce((a, b) => b.d < a.d ? b : a).to;
}

/** Case exterieure devant la porte d'un interieur. */
export function doorOf(id: string): Position | null {
  const base = id.split('/')[0];
  for (const m of Object.values(MAPS)) if (!m.exits) for (const p of m.props)
    if (interiorOf(p) === base) return { map: m.id, x: p.x + KINDS[p.model].entry![0], y: p.y + KINDS[p.model].h, dir: 'down' };
  return null;
}
