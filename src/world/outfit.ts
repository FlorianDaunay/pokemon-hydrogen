/**
 * Apparence du joueur : un protagoniste de Platine, SoulSilver ou Blanche, et les couleurs qu'il a choisies.
 * Elle tient dans un texte court, `modele~zone:rrggbb~...`, qui sert de nom de planche et voyage tel quel entre les joueurs.
 */
import json from '../../content/protagonists.json';
import type { Pack } from './assets.ts';
import type { Colour, Look } from './look.ts';

export interface Protagonist {
  name: string; walk: string; bike: string; surf: string; fish: string;
  /** Zones a colorier : nom affiche, couleur d'origine. */ colors: Record<string, [string, string]>;
  /** Allure du portrait de l'ecran « VS », et les couleurs qu'y prend chaque zone. */
  portrait: { look: Partial<Look>; paint: Record<string, Colour[]> };
}
export const PROTAGONISTS = json as unknown as Record<string, Protagonist>;
export type Pose = 'walk' | 'bike' | 'surf' | 'fish';
const POSES: Pose[] = ['walk', 'bike', 'surf', 'fish'];

/** Couleurs d'origine de chaque zone : toutes sont recalculees a partir de la premiere, en gardant leur difference de clarte. */
const SKIN = { peau: ['ffd6bd', 'dea57b'] }, SNOW = ['efefff', 'cecede', 'ada5ce'];
const PT_M = { tete: ['de6b7b', 'bd394a'], tenue: ['39638c', '394252'], sac: ['cecede', 'efefff', 'ada5ce'], detail: ['5a84e7', '6373bd'], ...SKIN };
const PT_F = { tete: SNOW, tenue: ['39638c', '394252'], echarpe: ['c63939', 'f76b4a'], detail: ['ef94c6', 'c66b9c'], ...SKIN };
/** Par planche : zone -> couleurs. La premiere est la reference de la zone. */
const INKS: Record<string, Record<string, string[]>> = {
  pl90: PT_M, pl92: PT_M, pl159: PT_M, pl166: PT_M, pl91: PT_F, pl93: PT_F, pl160: PT_F, pl167: PT_F,
  pl417: { tete: ['f76b4a', 'c63939'], tenue: ['4a6363', '394242', '394252'], sac: ['ffde5a', 'ce9c39'], detail: ['638cd6'], ...SKIN },
  pl418: { tete: SNOW, tenue: ['39638c', '394252'], echarpe: ['c63939', 'f76b4a'], sac: ['ffde5a', 'ce9c39'], detail: ['ef94c6', 'c66b9c'], ...SKIN },
  ...Object.fromEntries(['ss69', 'ss71', 'ss73', 'ss79'].map(k => [k, { tete: ['ffb521', 'bd7321'], tenue: ['4a6363', '394242', '292939'], haut: ['c63939', 'f76b4a'], sac: ['bdb5d6', '9c94b5', '948cad'], ...SKIN }])),
  ...Object.fromEntries(['ss70', 'ss72', 'ss74', 'ss80'].map(k => [k, { tete: SNOW, cheveux: ['7b4242', '5a2121'], haut: ['ff6b63', 'ce3939'], tenue: ['39638c', '394252'], sac: ['ffde5a', 'ce9c39'], ...SKIN }])),
  ...Object.fromEntries(['bl6', 'bl7', 'bl8', 'bl156'].map(k => [k, { tete: ['ef6b6b', '9c5a6b', 'a5526b'], sac: ['ffffff', 'cedeef', 'adbdd6'], cheveux: ['634231', '6b4a31', '392939'], haut: ['427bc6', '73a5e7', '39529c'], tenue: ['5a5a84', '42425a', '393952'], peau: ['ffd6bd', 'd69c73'] }])),
  ...Object.fromEntries(['bl9', 'bl10', 'bl11', 'bl157'].map(k => [k, { tete: ['ef5a9c', 'c65284', '844263'], sac: ['ffffff', 'cedeef', 'adbdd6'], cheveux: ['634239', '7b4a31', '422939'], tenue: ['427bc6', '39529c'], peau: ['ffd6bd', 'd69c73', '7b5a52'] }])),
};

const HEX = /^#[0-9a-f]{6}$/, KEY = /^[a-z-]{1,12}(~[a-z]{1,10}:[0-9a-f]{6}){0,8}$/;
export const isOutfit = (look: unknown, colors: unknown): boolean => typeof look === 'string' && Object.hasOwn(PROTAGONISTS, look) && typeof colors === 'object' && colors !== null && !Array.isArray(colors) && Object.values(colors).every(c => typeof c === 'string' && HEX.test(c));

/** Nom de l'apparence. Les couleurs d'origine n'y figurent pas. */
export function outfitId(look: string, colors: Record<string, string> = {}): string {
  const { colors: own } = PROTAGONISTS[look];
  return [look, ...Object.keys(own).filter(k => colors[k] && colors[k] !== own[k][1]).map(k => `${k}:${colors[k].slice(1)}`)].join('~');
}
/** Allure du portrait d'une apparence, avec les couleurs choisies. */
export function outfitLook(id: string): Partial<Look> {
  const { look, colors } = readOutfit(id), p = PROTAGONISTS[look], out: Partial<Look> = { ...p.portrait.look };
  for (const [zone, keys] of Object.entries(p.portrait.paint)) for (const k of keys) out[k] = colors[zone] ?? p.colors[zone][1];
  return out;
}
/** Relit une apparence, y compris celle d'un autre joueur. Illisible : apparence d'origine. */
export function readOutfit(id: string): { look: string; colors: Record<string, string> } {
  const [look, ...rest] = KEY.test(id) ? id.split('~') : ['pt-m'];
  return Object.hasOwn(PROTAGONISTS, look) ? { look, colors: Object.fromEntries(rest.map(r => { const [k, c] = r.split(':'); return [k, `#${c}`]; })) } : { look: 'pt-m', colors: {} };
}
/** Nom de la planche d'une pose. */
export const sheetOf = (id: string, pose: Pose = 'walk'): string => `moi/${id}/${pose}`;

const rgb = (c: string) => [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16));
/** Couleur d'origine -> couleur voulue, pour une planche. */
export function inks(sheet: string, model: Protagonist, colors: Record<string, string>): Map<number, number> {
  const out = new Map<number, number>();
  for (const [zone, list] of Object.entries(INKS[sheet] ?? {})) {
    const to = rgb((colors[zone] ?? model.colors[zone]?.[1] ?? `#${list[0]}`).slice(1)), ref = rgb(list[0]);
    for (const c of list) {
      const from = rgb(c);
      // Chaque nuance garde son ecart avec la reference : assombrie par rapport, eclaircie vers le blanc.
      const v = to.map((t, i) => { const k = from[i] / Math.max(1, ref[i]); return Math.round(k <= 1 ? t * k : t + (255 - t) * (from[i] - ref[i]) / Math.max(1, 255 - ref[i])); });
      out.set(parseInt(c, 16), v[0] << 16 | v[1] << 8 | v[2]);
    }
  }
  return out;
}

const ready = new WeakMap<Pack, Map<string, Promise<void>>>();
/** Fabrique les planches d'une apparence. A attendre avant d'utiliser `sheetOf`. */
export function wear(pack: Pack, id: string): Promise<void> {
  let all = ready.get(pack);
  if (!all) ready.set(pack, all = new Map());
  let p = all.get(id);
  if (!p) all.set(id, p = paint(pack, id));
  return p;
}
async function paint(pack: Pack, id: string): Promise<void> {
  const { look, colors } = readOutfit(id), model = PROTAGONISTS[look];
  await Promise.all(POSES.map(async pose => {
    const sheet = model[pose], info = pack.chars[sheet];
    if (!info) return;
    const image = (await pack.texture(`char/${sheet}.png`)).image as CanvasImageSource & { width: number; height: number };
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!, map = inks(sheet, model, colors);
    c.width = image.width; c.height = image.height;
    g.drawImage(image, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) {
      const to = d.data[i + 3] ? map.get(d.data[i] << 16 | d.data[i + 1] << 8 | d.data[i + 2]) : undefined;
      if (to !== undefined) { d.data[i] = to >> 16; d.data[i + 1] = to >> 8 & 255; d.data[i + 2] = to & 255; }
    }
    g.putImageData(d, 0, 0);
    const url = c.toDataURL();
    pack.put(sheetOf(id, pose), info, () => url);
  }));
}
