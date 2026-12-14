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
  /** Dessus des parois d'un lieu souterrain ou sous-marin : produit aussi `<biome>-roc`, du sombre au clair. */
  roc?: [Rgb, Rgb];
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
const LIST: Record<string, Biome> = {
  'arene-roche': { ...ARENA, ground: f => ramp(f('gyml_base', 22), [172, 132, 92], [206, 168, 124]), rock: [[92, 62, 44], [206, 164, 118]], boulderColors: [[84, 58, 44], [218, 178, 134]] },
  souterrain: { ...ARENA, ground: f => ramp(f('dun_floor', 52), [96, 84, 88], [138, 122, 118]), rock: [[44, 36, 46], [134, 114, 112]], boulderColors: [[56, 46, 54], [176, 154, 146]] },
  'cristal-roc': { ...ARENA, ground: f => ramp(f('dun_floor', 52), [36, 28, 62], [52, 42, 84]), rock: [[58, 46, 96], [176, 160, 220]] },
  'egouts-roc': { ...ARENA, ground: f => ramp(f('dun_floor', 52), [20, 30, 30], [32, 44, 42]), rock: [[40, 50, 50], [126, 142, 134]] },
  'souterrain-roc': { ...ARENA, ground: f => ramp(f('dun_floor', 52), [34, 29, 40], [44, 38, 50]), rock: [[44, 36, 46], [134, 114, 112]] },
  egouts: { ...ARENA, ground: f => ramp(f('gyml_base', 22), [98, 110, 104], [136, 148, 138]), rock: [[40, 50, 50], [126, 142, 134]], boulderColors: [[52, 62, 60], [160, 176, 164]] },
  fonds: { ...ARENA, ground: f => ramp(f('beach', 6), [58, 112, 158], [104, 158, 192]), rock: [[18, 40, 74], [92, 138, 172]], trees: [{ ...ROUND, leaves: [[142, 44, 92], [255, 158, 170]] }, { ...ROUND, leaves: [[120, 70, 30], [250, 190, 96]] }], boulderColors: [[26, 52, 88], [128, 176, 204]], tall: [[14, 88, 84], [92, 206, 160]] },
  'fonds-roc': { ...ARENA, ground: f => ramp(f('dun_floor', 52), [12, 34, 60], [20, 48, 80]), rock: [[18, 40, 74], [92, 138, 172]] },
  // Fonds marins.
  recif: { ...ARENA, ground: f => ramp(f('beach', 6), [120, 186, 190], [186, 232, 214]), roc: [[18, 62, 84], [30, 84, 106]], rock: [[40, 84, 112], [226, 168, 160]], trees: [{ ...ROUND, leaves: [[186, 44, 84], [255, 168, 150]] }, { ...ROUND, leaves: [[190, 104, 20], [255, 224, 110]] }], boulderColors: [[120, 52, 92], [255, 190, 176]], tall: [[196, 62, 110], [255, 196, 170]] },
  varech: { ...ARENA, ground: f => ramp(f('ngrass', 62), [42, 96, 88], [74, 136, 108]), roc: [[8, 36, 36], [16, 52, 48]], rock: [[14, 46, 50], [84, 132, 108]], trees: [{ ...PINE, leaves: [[16, 70, 40], [134, 190, 70]] }, { ...PINE, leaves: [[48, 62, 20], [186, 178, 70]] }], boulderColors: [[22, 56, 52], [116, 160, 126]], tall: [[12, 74, 44], [128, 200, 84]] },
  abysses: { ...ARENA, ground: f => ramp(f('dun_floor', 52), [28, 30, 72], [56, 60, 112]), roc: [[6, 8, 28], [12, 14, 42]], rock: [[10, 12, 38], [70, 74, 138]], trees: [{ ...ROUND, leaves: [[28, 24, 84], [92, 232, 240]] }, { ...ROUND, leaves: [[50, 20, 92], [236, 120, 240]] }], boulderColors: [[16, 18, 52], [96, 104, 176]], tall: [[24, 40, 110], [104, 236, 232]] },
  fumeurs: { ...ARENA, ground: f => ramp(f('criff', 17), [52, 48, 66], [98, 86, 98]), roc: [[18, 16, 30], [32, 26, 40]], rock: [[24, 20, 34], [128, 96, 92]], trees: [{ ...ROUND, leaves: [[60, 24, 30], [236, 108, 50]] }, { ...ROUND, leaves: [[44, 36, 48], [150, 124, 120]] }], boulderColors: [[34, 26, 34], [196, 120, 78]], tall: [[110, 30, 26], [250, 140, 62]] },
  glaces: { ...ARENA, ground: f => ramp(f('beach', 6), [138, 186, 218], [206, 236, 246]), roc: [[38, 78, 124], [58, 104, 150]], rock: [[54, 100, 156], [210, 240, 252]], trees: [{ ...ROUND, leaves: [[92, 112, 196], [214, 220, 255]] }, { ...PINE, leaves: [[84, 140, 196], [226, 248, 255]] }], boulderColors: [[84, 140, 200], [236, 252, 255]], tall: [[92, 148, 204], [228, 248, 255]] },
  geode: { ...ARENA, ground: f => ramp(f('beach', 6), [96, 92, 166], [152, 148, 212]), roc: [[26, 20, 62], [42, 34, 86]], rock: [[42, 32, 92], [170, 152, 232]], trees: [{ ...ROUND, leaves: [[70, 50, 160], [190, 200, 255]] }, { ...PINE, leaves: [[110, 50, 150], [246, 180, 250]] }], boulderColors: [[76, 70, 190], [224, 232, 255]], tall: [[72, 62, 170], [192, 200, 255]] },
  vase: { ...ARENA, ground: f => ramp(f('beach', 6), [92, 98, 76], [134, 138, 102]), roc: [[26, 34, 32], [40, 48, 42]], rock: [[36, 44, 40], [128, 132, 104]], trees: [{ ...ROUND, leaves: [[54, 56, 34], [148, 152, 82]] }, { ...ROUND, leaves: [[66, 44, 40], [160, 116, 92]] }], boulderColors: [[48, 52, 42], [158, 160, 122]], tall: [[50, 62, 30], [150, 160, 72]] },
  // Souterrain.
  glaciere: { ...ARENA, ground: f => ramp(f('gyml_base', 22), [158, 200, 226], [218, 240, 250]), roc: [[30, 44, 74], [44, 62, 96]], rock: [[56, 92, 146], [206, 234, 250]], trees: [{ tex: 'tree2_01', set: 14 }, { tex: 'tree2_01', set: 14 }], boulderColors: [[84, 140, 200], [240, 252, 255]] },
  mine: { ...ARENA, ground: f => ramp(f('criff', 6), [112, 82, 62], [156, 118, 84]), roc: [[34, 24, 24], [48, 34, 32]], rock: [[50, 34, 34], [176, 128, 86]], trees: [PINE, PINE], boulderColors: [[70, 62, 70], [226, 206, 170]] },
  magma: { ...ARENA, ground: f => ramp(f('criff', 17), [66, 50, 52], [112, 84, 78]), roc: [[24, 14, 18], [40, 22, 24]], rock: [[36, 20, 24], [162, 84, 58]], trees: [PINE, PINE], boulderColors: [[42, 26, 28], [214, 104, 58]] },
  racines: { ...ARENA, ground: f => ramp(f('ngrass', 62), [66, 84, 62], [104, 124, 80]), roc: [[22, 26, 26], [34, 38, 34]], rock: [[38, 32, 30], [142, 118, 82]], trees: [{ ...ROUND, leaves: [[128, 44, 70], [250, 176, 130]] }, { ...ROUND, leaves: [[40, 84, 110], [150, 240, 216]] }], boulderColors: [[58, 54, 44], [166, 158, 112]], tall: [[34, 84, 60], [140, 214, 130]] },
  bunker: { ...ARENA, ground: f => ramp(f('gyml_base', 22), [108, 112, 130], [150, 156, 174]), roc: [[26, 28, 40], [38, 42, 56]], rock: [[40, 42, 60], [158, 164, 186]], trees: [PINE, PINE], boulderColors: [[52, 54, 74], [186, 192, 212]] },
  'arene-ciel': { ...ARENA, ground: f => ramp(f('gyml_base', 22), [196, 212, 230], [232, 242, 250]), rock: [[112, 124, 150], [236, 242, 250]], boulderColors: [[98, 110, 140], [236, 242, 250]] },
  ville: { ground: f => f('c1_g1', 6), rockSet: 6, rock: [[92, 96, 110], [214, 218, 228]], trees: [ROUND, PINE], boulder: 6, boulderColors: [[86, 90, 104], [222, 226, 236]] },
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
    trees: [{ ...PINE, leaves: [[24, 62, 58], [92, 146, 118]] }, PINE], boulder: 6, boulderColors: [[62, 66, 82], [214, 220, 230]], tall: [[44, 84, 72], [146, 180, 128]],
  },
  cristal: {
    ground: f => ramp(f('beach', 6), [196, 190, 222], [226, 222, 244]), rockSet: 6, rock: [[104, 94, 146], [214, 206, 240]],
    trees: [{ tex: 'tree2_01', set: 6, leaves: [[70, 96, 148], [160, 214, 236]] }, { tex: 'tree01', set: 6, leaves: [[96, 78, 150], [206, 178, 240]] }],
    boulder: 6, boulderColors: [[84, 110, 190], [222, 248, 255]], tall: [[92, 92, 168], [178, 186, 240]],
  },
  canyon: { ground: f => ramp(f('criff', 6), [196, 138, 92], [222, 170, 122]), rockSet: 6, rock: [[96, 50, 34], [214, 142, 96]], trees: [{ tex: 'tree01', set: 17 }, PINE], boulder: 6, boulderColors: [[96, 56, 42], [226, 160, 116]] },
  volcan: { ground: f => f('criff', 17), rockSet: 17, trees: [{ tex: 'tree2_01', set: 6, leaves: [[42, 34, 36], [104, 86, 84]] }, PINE], boulder: 17, tall: [[90, 44, 28], [214, 106, 48]] },
  // Lieux rares.
  sylve: {
    ground: f => ramp(f('ngrass', 62), [58, 96, 62], [92, 132, 74]), rockSet: 6, rock: [[44, 56, 48], [142, 158, 124]],
    trees: [{ ...ROUND, leaves: [[14, 48, 40], [82, 142, 74]] }, { ...PINE, leaves: [[14, 42, 48], [72, 126, 88]] }], boulder: 6, boulderColors: [[40, 58, 48], [150, 176, 124]], tall: [[18, 66, 46], [104, 168, 84]],
  },
  cerisaie: {
    ground: f => ramp(f('ngrass', 6), [132, 200, 112], [170, 226, 136]), rockSet: 6,
    trees: [{ ...ROUND, leaves: [[170, 58, 106], [255, 196, 220]] }, { ...ROUND, leaves: [[196, 112, 146], [255, 238, 242]] }], boulder: 6, tall: [[92, 146, 84], [252, 190, 212]],
  },
  lueur: {
    ground: f => ramp(f('ngrass', 62), [44, 68, 86], [66, 100, 106]), rockSet: 6, rock: [[34, 36, 62], [120, 140, 164]],
    trees: [{ ...ROUND, leaves: [[18, 60, 84], [112, 250, 208]] }, { ...PINE, leaves: [[60, 30, 96], [214, 130, 255]] }], boulder: 6, boulderColors: [[38, 48, 80], [150, 240, 230]], tall: [[30, 90, 104], [142, 255, 200]],
  },
  salar: {
    ground: f => ramp(f('beach', 6), [224, 220, 216], [250, 248, 242]), rockSet: 6, rock: [[150, 138, 138], [252, 246, 238]],
    trees: [{ tex: 'tree01', set: 17, leaves: [[140, 116, 96], [226, 208, 176]] }, { tex: 'tree01', set: 17 }], boulder: 6, boulderColors: [[188, 140, 146], [255, 238, 232]], tall: [[164, 96, 104], [242, 190, 172]],
  },
  neige: { ground: f => f('ngrass', 14), rockSet: 14, trees: [{ tex: 'tree2_01', set: 14 }, { tex: 'tree2_01', set: 14 }], boulder: 14, tall: [[110, 148, 190], [214, 234, 250]] },
};

/** Chaque biome a `roc` gagne sa roche, en dessous de lui. */
const BIOMES: Record<string, Biome> = Object.fromEntries(Object.entries(LIST).flatMap(([name, b]) => b.roc ? [[`${name}-roc`, { ...b, ground: f => ramp(f('dun_floor', 52), ...b.roc!) }], [name, b]] : [[name, b]]) as [string, Biome][]);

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
  // Rue : asphalte borde d'un trottoir, sur la meme planche de bords que les chemins.
  const road = f('c1_r1', 6), kerb = new Image(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const i = ((y % road.h) * road.w + (x % road.w)) * 4, d = y >= 16 ? 31 - y : x >= 16 ? Math.max(x - 16, y) : Math.min(x, y) + (x + y < 3 ? -1 : 0);
    if (d >= 0) kerb.set(x, y, d === 0 ? [142, 148, 166] : d === 1 ? [226, 230, 238] : d === 2 ? [66, 72, 84] : [road.px[i], road.px[i + 1], road.px[i + 2]]);
  }
  out.set('rue', road);
  out.set('rue-bord', kerb);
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
  // Pont suspendu : planches espacees, corde tendue et sa retombee, poteau.
  const wood: Rgb[] = [[96, 62, 40], [150, 104, 66], [184, 134, 88]], cord: Rgb[] = [[110, 78, 48], [206, 170, 116]];
  const slats = new Image(16, 16), ropes = new Image(16, 16), pole = new Image(8, 24);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (y % 4 < 3) slats.set(x, y, x < 1 || x > 14 || y % 4 === 2 ? wood[0] : y % 4 === 0 ? wood[2] : wood[1]);
  for (let y = 0; y < 4; y++) { slats.set(2, y * 4 + 3, cord[0]); slats.set(13, y * 4 + 3, cord[0]); }
  for (let x = 0; x < 16; x++) { ropes.set(x, 0, cord[1]); ropes.set(x, 1, cord[0]); ropes.set(x, 7, cord[0]); }
  for (let y = 2; y < 16; y++) { ropes.set(3, y, cord[1]); ropes.set(11, y, cord[1]); }
  for (let y = 0; y < 24; y++) for (let x = 0; x < 6; x++) pole.set(x, y, y < 2 ? wood[2] : x < 1 || x > 4 ? wood[0] : x < 3 ? wood[2] : wood[1]);
  out.set('tablier', slats); out.set('corde', ropes); out.set('poteau', pole);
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
    out.set(`${name}-sortie`, mouth(stone(f(name.startsWith('egouts') ? 'dhole_05' : 'dhole', name.startsWith('egouts') ? 10 : 6)), true));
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
    const stony = ['gorge', 'dorsale', 'canyon', 'volcan', 'neige', 'cristal', 'arene-roche', 'arene-ciel', 'souterrain', 'souterrain-roc', 'egouts', 'fonds', 'fonds-roc'].includes(name) || !!b.roc, small = new Image(16, 16);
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
