/** Habillage des biomes : textures de Platine reprises telles quelles ou recolorees. Produit sol/<biome>-*.png. */
import { Image } from './image.ts';

type Rgb = [number, number, number];
/** Recupere une texture dans un jeu de textures de Platine (numero de map_tex_set). */
export type Fetch = (name: string, set: number) => Image;

const map = (src: Image, f: (c: Rgb, x: number, y: number) => Rgb | null): Image => {
  const out = new Image(src.w, src.h);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const i = (y * src.w + x) * 4;
    if (src.px[i + 3] < 100) continue;
    const c = f([src.px[i], src.px[i + 1], src.px[i + 2]], x, y);
    if (c) out.set(x, y, c.map(v => Math.max(0, Math.min(255, Math.round(v)))));
  }
  return out;
};
const luma = ([r, g, b]: Rgb) => (r * 0.3 + g * 0.59 + b * 0.11) / 255;
const isGreen = ([r, g, b]: Rgb) => g > r * 1.06 && g > b * 1.06;

/** Reporte les nuances d'une image sur un degrade du sombre au clair, en etirant le contraste d'origine. */
function ramp(src: Image, dark: Rgb, light: Rgb, only: (c: Rgb) => boolean = () => true): Image {
  let lo = 1, hi = 0;
  map(src, c => { if (only(c)) { lo = Math.min(lo, luma(c)); hi = Math.max(hi, luma(c)); } return null; });
  const span = Math.max(0.001, hi - lo);
  return map(src, c => {
    if (!only(c)) return c;
    const t = (luma(c) - lo) / span;
    return dark.map((d, i) => d + (light[i] - d) * t) as Rgb;
  });
}

interface Biome {
  ground: (f: Fetch) => Image;
  /** Jeu fournissant falaises et berges, et recoloration eventuelle de la roche. */
  rockSet: number; rock?: [Rgb, Rgb];
  /** Arbres A et B : jeu et texture d'origine, puis couleurs du feuillage. */
  trees: { tex: string; set: number; leaves?: [Rgb, Rgb] }[];
  /** Jeu du rocher 2x2 et couleurs eventuelles. */
  boulder: number; boulderColors?: [Rgb, Rgb];
  tall?: [Rgb, Rgb];
}

const PINE = { tex: 'tree01', set: 6 }, ROUND = { tex: 'tree2_01', set: 6 };
const ARENA = { rockSet: 6, trees: [PINE, PINE], boulder: 6 };
const BIOMES: Record<string, Biome> = {
  'arene-roche': { ...ARENA, ground: f => ramp(f('gyml_base', 22), [172, 132, 92], [206, 168, 124]), rock: [[92, 62, 44], [206, 164, 118]], boulderColors: [[84, 58, 44], [218, 178, 134]] },
  souterrain: { ...ARENA, ground: f => ramp(f('dun_floor', 52), [96, 84, 88], [138, 122, 118]), rock: [[44, 36, 46], [134, 114, 112]], boulderColors: [[56, 46, 54], [176, 154, 146]] },
  'souterrain-roc': { ...ARENA, ground: f => ramp(f('dun_floor', 52), [34, 29, 40], [44, 38, 50]), rock: [[44, 36, 46], [134, 114, 112]] },
  egouts: { ...ARENA, ground: f => ramp(f('gyml_base', 22), [98, 110, 104], [136, 148, 138]), rock: [[40, 50, 50], [126, 142, 134]], boulderColors: [[52, 62, 60], [160, 176, 164]] },
  fonds: { ...ARENA, ground: f => ramp(f('beach', 6), [58, 112, 158], [104, 158, 192]), rock: [[18, 40, 74], [92, 138, 172]], trees: [{ ...ROUND, leaves: [[142, 44, 92], [255, 158, 170]] }, { ...ROUND, leaves: [[120, 70, 30], [250, 190, 96]] }], boulderColors: [[26, 52, 88], [128, 176, 204]], tall: [[14, 88, 84], [92, 206, 160]] },
  'fonds-roc': { ...ARENA, ground: f => ramp(f('dun_floor', 52), [12, 34, 60], [20, 48, 80]), rock: [[18, 40, 74], [92, 138, 172]] },
  'arene-ciel': { ...ARENA, ground: f => ramp(f('gyml_base', 22), [196, 212, 230], [232, 242, 250]), rock: [[112, 124, 150], [236, 242, 250]], boulderColors: [[98, 110, 140], [236, 242, 250]] },
  prairie: { ground: f => f('ngrass', 6), rockSet: 6, trees: [PINE, ROUND], boulder: 6 },
  automne: {
    ground: f => ramp(f('ngrass', 6), [158, 178, 74], [190, 204, 98]), rockSet: 6,
    trees: [{ ...ROUND, leaves: [[122, 52, 22], [240, 150, 48]] }, { ...ROUND, leaves: [[130, 88, 20], [246, 206, 78]] }], boulder: 6,
    tall: [[128, 70, 20], [226, 150, 50]],
  },
  calcaire: {
    ground: f => ramp(f('ngrass', 6), [196, 210, 126], [216, 226, 150]), rockSet: 6, rock: [[140, 130, 110], [250, 246, 228]],
    trees: [{ tex: 'tree01', set: 17 }, { tex: 'tree2_01', set: 17 }], boulder: 6, boulderColors: [[130, 122, 104], [252, 248, 234]],
  },
  marais: { ground: f => ramp(f('ngrass', 62), [112, 146, 138], [142, 174, 160]), rockSet: 62, trees: [{ tex: 'tree2_01', set: 62 }, { tex: 'tree2_01', set: 62, leaves: [[58, 48, 84], [142, 122, 170]] }], boulder: 62 },
  gorge: { ground: f => ramp(f('criff', 6), [176, 150, 112], [206, 182, 142]), rockSet: 6, rock: [[92, 66, 46], [206, 170, 126]], trees: [{ tex: 'tree01', set: 17 }, PINE], boulder: 0 },
  dorsale: {
    ground: f => ramp(f('criff', 6), [122, 126, 136], [158, 162, 170]), rockSet: 6, rock: [[58, 62, 76], [186, 192, 204]],
    trees: [{ ...PINE, leaves: [[24, 62, 58], [92, 146, 118]] }, PINE], boulder: 6, boulderColors: [[62, 66, 82], [214, 220, 230]],
  },
  cristal: {
    ground: f => ramp(f('beach', 6), [196, 190, 222], [226, 222, 244]), rockSet: 6, rock: [[104, 94, 146], [214, 206, 240]],
    trees: [{ tex: 'tree2_01', set: 6, leaves: [[70, 96, 148], [160, 214, 236]] }, { tex: 'tree01', set: 6, leaves: [[96, 78, 150], [206, 178, 240]] }],
    boulder: 6, boulderColors: [[84, 110, 190], [222, 248, 255]], tall: [[92, 92, 168], [178, 186, 240]],
  },
  canyon: { ground: f => ramp(f('criff', 6), [196, 138, 92], [222, 170, 122]), rockSet: 6, rock: [[96, 50, 34], [214, 142, 96]], trees: [{ tex: 'tree01', set: 17 }, PINE], boulder: 6, boulderColors: [[96, 56, 42], [226, 160, 116]] },
  volcan: { ground: f => f('criff', 17), rockSet: 17, trees: [{ tex: 'tree2_01', set: 6, leaves: [[42, 34, 36], [104, 86, 84]] }, PINE], boulder: 17, tall: [[90, 44, 28], [214, 106, 48]] },
  neige: { ground: f => f('ngrass', 14), rockSet: 14, trees: [{ tex: 'tree2_01', set: 14 }, { tex: 'tree2_01', set: 14 }], boulder: 14, tall: [[110, 148, 190], [214, 234, 250]] },
};

/** Arche de 64 x 28, taillee dans la texture d'entree de grotte, avec l'interieur rempli : noir, ou lumiere du jour. */
function mouth(src: Image, lit: boolean): Image {
  const out = new Image(64, 28), dark: Rgb = [14, 12, 20], soil: Rgb = [40, 34, 44], day: Rgb = [255, 252, 232], glow: Rgb = [246, 222, 160];
  for (let y = 0; y < 28; y++) for (let x = 0; x < 64; x++) {
    const i = ((y + 36) * 64 + x) * 4, t = Math.max(0, (y - 18) / 10);
    if (src.px[i + 3] > 100) { out.set(x, y, [src.px[i], src.px[i + 1], src.px[i + 2]]); continue; }
    const [a, b] = lit ? [day, glow] : [dark, soil];
    out.set(x, y, a.map((v, k) => Math.round(v + (b[k] - v) * t)));
  }
  return out;
}

export function biomeTextures(f: Fetch): Map<string, Image> {
  const out = new Map<string, Image>();
  const pathEdge = f('nsandp', 6), grassColors = new Set<string>();
  map(f('ngrass', 6), c => { grassColors.add(c.join()); return null; });

  // Bords decoupes : seul l'interieur reste, le sol du biome se voit autour.
  const cut = (src: Image) => map(src, c => isGreen(c) ? null : c);
  out.set('chemin', f('nsand', 6));
  out.set('chemin-bord', cut(pathEdge));
  out.set('sable', f('beach', 6));
  out.set('sable-bord', cut(f('beachp', 6)));
  out.set('cascade', ramp(f('sea', 6), [96, 176, 240], [226, 246, 255]));
  const plank = f('nbridge', 6), bridge = new Image(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const i = ((24 + y % 8) * plank.w + x) * 4;
    if (plank.px[i + 3] > 100) bridge.set(x, y, [plank.px[i], plank.px[i + 1], plank.px[i + 2]]);
  }
  out.set('pont', bridge);
  out.set('escalier', f('newstep', 6));
  // Ciel sous les arenes : degrade et nuages de l'arene 6 de Platine.
  const sky = new Image(96, 96), cloud = f('gym06_06', 27);
  for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) sky.set(x, y, [120, 190, 244]);
  for (const [cx, cy] of [[8, 10], [18, 14], [30, 11], [58, 40], [68, 44], [78, 40], [24, 70], [35, 73], [74, 78]]) sky.blit(cloud, cx, cy);
  out.set('ciel', sky);
  out.set('lave', ramp(f('sea', 6), [198, 44, 12], [255, 190, 60]));
  out.set('fleurs', map(f('nhana', 6), c => grassColors.has(c.join()) ? null : c));
  for (const name of ['eau', 'eau-bord']) {
    // Eau translucide sur DS, posee sur un fond : ici une seule couche, donc opaque.
    const src = f(name === 'eau' ? 'lake' : 'lakep.1', 6);
    const img = new Image(src.w, src.h);
    for (let i = 0; i < src.w * src.h; i++) img.set(i % src.w, (i / src.w) | 0, src.px[i * 4 + 3] ? [src.px[i * 4], src.px[i * 4 + 1], src.px[i * 4 + 2]] : [98, 196, 255]);
    out.set(name, img);
  }
  // Eaux profondes, ou l'on plonge, et taches de clarte au fond, ou l'on remonte : contour des chemins.
  for (const [name, dark, light] of [['eau-profonde', [22, 74, 150], [44, 112, 190]], ['clarte', [150, 214, 236], [214, 246, 255]]] as [string, Rgb, Rgb][]) {
    const fill = ramp(f('sea', 6), dark, light);
    out.set(name, fill);
    out.set(`${name}-bord`, map(pathEdge, (c, x, y) => { if (isGreen(c)) return null; const i = ((y % fill.h) * fill.w + (x % fill.w)) * 4; return [fill.px[i], fill.px[i + 1], fill.px[i + 2]]; }));
  }

  out.set('pierre-grotte', mouth(ramp(f('dhole_05', 10), [58, 60, 66], [206, 206, 198]), false));

  for (const [name, b] of Object.entries(BIOMES)) {
    const ground = b.ground(f);
    out.set(`${name}-sol`, ground);
    // Contour arrondi emprunte aux chemins, rempli avec le sol du biome.
    out.set(`${name}-bord`, map(pathEdge, (c, x, y) => {
      if (isGreen(c)) return null;
      const i = ((y % ground.h) * ground.w + (x % ground.w)) * 4;
      return [ground.px[i], ground.px[i + 1], ground.px[i + 2]];
    }));
    const light = averageColor(ground);
    const lip = [light.map(v => v * 0.82) as Rgb, light.map(v => Math.min(255, v * 1.04)) as Rgb] as const;
    const stone = (img: Image) => b.rock ? ramp(img, b.rock[0], b.rock[1], c => !isGreen(c)) : img;
    const own = b.rockSet === 14 || b.rockSet === 17 ? b.rockSet : 6;
    // La neige et la roche volcanique ont leur propre falaise, deja sans herbe.
    out.set(`${name}-falaise`, own === 14 ? f('criffp', 14) : ramp(stone(f('criffp2', own)), lip[0], lip[1], isGreen));
    out.set(`${name}-paroi`, stone(f('criffp', own === 14 ? 6 : own)));
    out.set(`${name}-berge`, stone(f('seaside3', own)));
    // Bouche de grotte de Platine : noire vue du dehors, claire vue du dedans.
    out.set(`${name}-grotte`, mouth(stone(f('dhole', 6)), false));
    out.set(`${name}-sortie`, mouth(stone(f(name === 'egouts' ? 'dhole_05' : 'dhole', name === 'egouts' ? 10 : 6)), true));
    b.trees.forEach((t, i) => {
      const img = f(t.tex, t.set);
      out.set(`${name}-${'AB'[i]}`, t.leaves ? ramp(img, t.leaves[0], t.leaves[1], c => isGreen(c) || (t.set === 62 && c[1] >= c[0])) : img);
    });
    const imped = f('imped', b.boulder), rock = new Image(32, 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const i = ((y + 32) * 64 + x) * 4;
      if (imped.px[i + 3] > 100) rock.set(x, y, [imped.px[i], imped.px[i + 1], imped.px[i + 2]]);
    }
    out.set(`${name}-R`, b.boulderColors ? ramp(rock, b.boulderColors[0], b.boulderColors[1]) : rock);
    // Obstacle d'une case : buisson la ou il y a de la verdure, caillou ailleurs.
    const stony = ['gorge', 'dorsale', 'canyon', 'volcan', 'neige', 'cristal', 'arene-roche', 'arene-ciel', 'souterrain', 'souterrain-roc', 'egouts', 'fonds', 'fonds-roc'].includes(name), small = new Image(16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const i = ((y + (stony ? 48 : 32)) * 64 + x + (stony ? 32 : 48)) * 4;
      if (imped.px[i + 3] > 100) small.set(x, y, [imped.px[i], imped.px[i + 1], imped.px[i + 2]]);
    }
    const tint = stony ? b.boulderColors : b.trees[0].leaves;
    out.set(`${name}-b`, tint ? ramp(small, tint[0], tint[1]) : small);
    const tall = map(f('nectgr', 6), c => grassColors.has(c.join()) ? null : c);
    out.set(`${name}-herbes`, b.tall ? ramp(tall, b.tall[0], b.tall[1]) : tall);
  }
  return out;
}

export function averageColor(img: Image): Rgb {
  const sum = [0, 0, 0];
  let n = 0;
  map(img, c => { c.forEach((v, i) => { sum[i] += v; }); n++; return null; });
  return sum.map(v => v / Math.max(1, n)) as Rgb;
}
