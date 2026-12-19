/**
 * Biomes sauvages ajoutes sans toucher au pack : leurs sols, parois, herbes et rochers sont ceux d'un biome deja present, reteintes a l'ouverture.
 * Personne n'a de fichier a reimporter. Leurs arbres principaux sont dans flore.ts.
 */
import type { Pack } from './assets.ts';

type Rgb = [number, number, number];
type Ramp = [dark: Rgb, light: Rgb];
interface Tint { from: string; ground: Ramp; rock?: Ramp; tall: Ramp; tree: Ramp; boulder?: Ramp }
export const TINTS: Record<string, Tint> = {
  jungle: { from: 'sylve', ground: [[42, 112, 56], [74, 156, 70]], rock: [[62, 58, 44], [172, 158, 108]], tall: [[8, 86, 52], [112, 214, 84]], tree: [[6, 62, 50], [70, 176, 84]], boulder: [[48, 70, 48], [164, 186, 118]] },
  mangrove: { from: 'marais', ground: [[96, 104, 68], [136, 140, 92]], rock: [[58, 48, 40], [158, 136, 100]], tall: [[52, 74, 36], [164, 180, 84]], tree: [[40, 66, 46], [138, 170, 88]], boulder: [[60, 60, 46], [160, 156, 116]] },
  savane: { from: 'calcaire', ground: [[204, 168, 82], [232, 202, 116]], rock: [[130, 74, 44], [232, 168, 104]], tall: [[158, 108, 34], [246, 216, 108]], tree: [[98, 92, 34], [212, 196, 92]], boulder: [[124, 78, 52], [232, 178, 122]] },
  bambous: { from: 'prairie', ground: [[134, 184, 88], [170, 214, 112]], rock: [[76, 82, 76], [196, 204, 180]], tall: [[58, 118, 48], [176, 226, 104]], tree: [[40, 98, 52], [150, 206, 96]], boulder: [[84, 92, 88], [214, 222, 204]] },
};
/** Planches reteintees, et leur couleur. */
export const SHEETS = ['sol', 'bord', 'falaise', 'paroi', 'berge', 'grotte', 'sortie', 'herbes', 'B', 'R', 'b'] as const;
const rampOf = (t: Tint, sheet: (typeof SHEETS)[number]): Ramp | undefined => ({ sol: t.ground, bord: t.ground, falaise: t.rock, paroi: t.rock, berge: t.rock, grotte: t.rock, sortie: t.rock, herbes: t.tall, B: t.tree, R: t.boulder, b: t.tree })[sheet];

const luma = (r: number, g: number, b: number) => r * 0.3 + g * 0.59 + b * 0.11;
const isGreen = (r: number, g: number, b: number) => g > r * 1.06 && g > b * 1.06;
/** Feuillage violet des arbres du marais. */
const isViolet = (r: number, g: number, b: number) => b > g * 1.1 && r > g * 0.9;
/** Reporte les nuances d'une image sur un degrade. Falaise : le rebord d'herbe prend la couleur du sol. Arbre : le tronc garde la sienne. */
export function tint(px: Uint8ClampedArray, ramp: Ramp, sheet: string, ground: Ramp): void {
  const cliff = sheet === 'falaise', tree = sheet === 'B', kind = (i: number): Ramp | null => {
    const green = isGreen(px[i], px[i + 1], px[i + 2]) || (tree && isViolet(px[i], px[i + 1], px[i + 2]));
    return cliff ? green ? ground : ramp : tree ? green ? ramp : null : ramp;
  };
  const ranges = new Map<Ramp, [number, number]>(), todo: [number, Ramp][] = [];
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i + 3] > 100 ? kind(i) : null;
    // L'interieur d'une bouche de grotte reste noir, ou clair.
    if (!r || (sheet === 'grotte' && luma(px[i], px[i + 1], px[i + 2]) < 44) || (sheet === 'sortie' && luma(px[i], px[i + 1], px[i + 2]) > 205)) continue;
    const l = luma(px[i], px[i + 1], px[i + 2]), had = ranges.get(r);
    ranges.set(r, had ? [Math.min(had[0], l), Math.max(had[1], l)] : [l, l]);
    todo.push([i, r]);
  }
  for (const [i, r] of todo) {
    const [lo, hi] = ranges.get(r)!, t = (luma(px[i], px[i + 1], px[i + 2]) - lo) / Math.max(1, hi - lo);
    for (const k of [0, 1, 2]) px[i + k] = Math.round(r[0][k] + (r[1][k] - r[0][k]) * t);
  }
}

/** Ajoute au pack les planches des biomes reteintes. */
export async function tints(pack: Pack): Promise<void> {
  await Promise.all(Object.entries(TINTS).flatMap(([name, t]) => SHEETS.map(async sheet => {
    const from = `sol/${t.from}-${sheet}.png`;
    if (!pack.has(from)) return;
    const img = await createImageBitmap(new Blob([pack.bytes(from)], { type: 'image/png' })), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!;
    c.width = img.width; c.height = img.height;
    g.drawImage(img, 0, 0);
    const ramp = rampOf(t, sheet), data = g.getImageData(0, 0, c.width, c.height);
    if (ramp) { tint(data.data, ramp, sheet, t.ground); g.putImageData(data, 0, 0); }
    pack.draw(`sol/${name}-${sheet}.png`, c.toDataURL());
  })));
}
