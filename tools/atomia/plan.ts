/**
 * Plan de la region d'Atomia, d'apres .work/refs/croquis-atomia.jpg.
 * Toutes les positions sont en pixels du croquis (1344 x 756). C'est le fichier a modifier pour changer la region.
 */
export type Pt = [number, number];
export const SKETCH = { w: 1344, h: 756 };
export const SIZE = { w: 640, h: 352 };

export interface Node {
  id: string; name: string; at: Pt; level: number; part: 1 | 2;
  kind: 'town' | 'city' | 'place';
  gym?: string;
  /** Demi-taille de la zone aplanie, en cases. */
  half: [number, number];
  buildings: string[];
}
const TOWN: Pt = [19, 14], PLACE: Pt = [9, 7];
const base = ['pokecenter', 'mart'];

export const NODES: Node[] = [
  // Partie 1 : arenes 1 a 4
  { id: 'hydrogene', name: 'Bourg Hydrogène', at: [672, 535], level: 1, part: 1, kind: 'town', half: TOWN, buildings: [...base, 'house-teal-big', 'house-teal', 'house-teal', 'trou'] },
  { id: 'atome-sud', name: 'Quartier Atome-Sud', at: [772, 592], level: 1, part: 1, kind: 'town', half: TOWN, buildings: [...base, 'tower-a', 'house-blue-big', 'tower-b'] },
  { id: 'alluvial', name: 'Port Alluvial', at: [588, 636], level: 1, part: 1, kind: 'town', half: TOWN, gym: 'Arène 3 : Métaux pauvres', buildings: [...base, 'gym', 'house-blue', 'house-blue'] },
  { id: 'cristallin', name: 'Plateau Cristallin', at: [405, 588], level: 3, part: 1, kind: 'town', half: TOWN, gym: 'Arène 2 : Métalloïdes', buildings: [...base, 'gym', 'house-teal', 'house-blue'] },
  { id: 'covalence', name: 'Covalence', at: [405, 378], level: 2, part: 1, kind: 'town', half: TOWN, buildings: [...base, 'house-teal-big', 'house-teal', 'house-blue'] },
  { id: 'salins', name: 'Marais Salins', at: [215, 385], level: 1, part: 1, kind: 'town', half: TOWN, gym: 'Arène 1 : Halogènes', buildings: [...base, 'gym', 'house-blue'] },
  { id: 'metropole', name: 'Métropole', at: [660, 372], level: 2, part: 1, kind: 'city', half: [28, 19], buildings: [...base, 'tower-a', 'tower-b', 'tower-a', 'tower-b', 'house-teal-big', 'house-blue-big', 'tower-b', 'trou'] },
  { id: 'gorges', name: 'Gorges Anciennes', at: [880, 588], level: 3, part: 1, kind: 'town', half: TOWN, gym: 'Arène 4 : Lanthanides', buildings: [...base, 'gym', 'house-teal'] },
  { id: 'lac', name: 'Rive du Lac Central', at: [560, 388], level: 2, part: 1, kind: 'place', half: PLACE, buildings: ['trou'] },
  // Partie 2 : arenes 5 a 8
  { id: 'valence', name: 'Valence', at: [872, 335], level: 3, part: 2, kind: 'town', half: TOWN, buildings: [...base, 'house-blue-big', 'house-blue', 'house-teal', 'trou'] },
  { id: 'calcaires', name: 'Collines Calcaires', at: [1080, 372], level: 3, part: 2, kind: 'town', half: TOWN, gym: 'Arène 5 : Alcalino-terreux', buildings: [...base, 'gym', 'house-blue', 'house-blue'] },
  { id: 'alcalins', name: 'Sources d’Alkali', at: [925, 222], level: 4, part: 2, kind: 'town', half: TOWN, gym: 'Arène 6 : Alcalins', buildings: [...base, 'gym', 'house-teal'] },
  { id: 'metallique', name: 'Monts Métalliques', at: [665, 190], level: 5, part: 2, kind: 'town', half: TOWN, gym: 'Arène 7 : Métaux de transition', buildings: [...base, 'gym', 'tower-a', 'trou'] },
  { id: 'aurore', name: 'Cimes d’Aurore', at: [375, 230], level: 7, part: 2, kind: 'town', half: TOWN, gym: 'Arène 8 : Gaz nobles', buildings: [...base, 'gym', 'house-blue', 'trou'] },
  { id: 'isotopia', name: 'Ruines d’Isotopia', at: [1010, 480], level: 4, part: 2, kind: 'place', half: [14, 10], buildings: [] },
  { id: 'cratere', name: 'Cratère de l’Atome', at: [893, 430], level: 5, part: 2, kind: 'place', half: PLACE, buildings: ['trou'] },
  { id: 'ligue', name: 'Ligue Pokémon', at: [1228, 412], level: 1, part: 2, kind: 'place', half: [13, 10], buildings: [] },
];

export interface Road {
  name: string; from: string; to: string; via: Pt[];
  /** Poste de garde : position et badges exiges. */
  gate?: { name: string; at: Pt; badges: number };
  /** Largeur moyenne de la zone ouverte autour du chemin, en cases. */
  open?: number;
}
export const ROADS: Road[] = [
  // Partie 1 : trois boucles, aucune arene n'est un passage oblige.
  { name: 'Route 1', from: 'hydrogene', to: 'metropole', via: [[705, 490], [690, 440]], open: 9 },
  { name: 'Route 2', from: 'hydrogene', to: 'alluvial', via: [[650, 590]], open: 7 },
  { name: 'Route 3', from: 'hydrogene', to: 'atome-sud', via: [[725, 555]], open: 7 },
  { name: 'Route 4', from: 'hydrogene', to: 'cristallin', via: [[610, 525], [520, 520], [455, 550]], open: 8 },
  { name: 'Route 5', from: 'cristallin', to: 'covalence', via: [[350, 520], [375, 455]], open: 8 },
  { name: 'Route 6', from: 'covalence', to: 'salins', via: [[320, 395], [270, 410]], open: 9 },
  { name: 'Route 7', from: 'covalence', to: 'lac', via: [[480, 385]], open: 8 },
  { name: 'Route 8', from: 'lac', to: 'metropole', via: [[605, 395]], open: 7 },
  { name: 'Route 9', from: 'alluvial', to: 'cristallin', via: [[510, 628], [455, 625]], open: 7 },
  { name: 'Route 10', from: 'atome-sud', to: 'gorges', via: [[825, 612]], open: 7 },
  { name: 'Route 11', from: 'salins', to: 'cristallin', via: [[235, 470], [290, 545], [345, 590]], open: 8 },
  // Les trois cols entre les deux parties.
  { name: 'Col de la Métropole', from: 'metropole', to: 'valence', via: [[740, 362], [785, 350], [830, 345]], gate: { name: 'Poste Est', at: [772, 355], badges: 4 }, open: 6 },
  { name: 'Col du Nord', from: 'metropole', to: 'metallique', via: [[655, 320], [650, 280], [668, 235]], gate: { name: 'Poste Nord', at: [652, 288], badges: 4 }, open: 6 },
  { name: 'Col des Gorges', from: 'gorges', to: 'isotopia', via: [[935, 578], [972, 560], [1000, 525]], gate: { name: 'Poste Sud', at: [962, 565], badges: 4 }, open: 6 },
  // Partie 2 : trois entrees, deux boucles.
  { name: 'Route 12', from: 'valence', to: 'calcaires', via: [[950, 345], [1010, 365]], open: 10 },
  { name: 'Route 13', from: 'valence', to: 'alcalins', via: [[890, 285]], open: 8 },
  { name: 'Route 14', from: 'alcalins', to: 'metallique', via: [[860, 190], [790, 175], [730, 195]], open: 8 },
  { name: 'Route 15', from: 'metallique', to: 'aurore', via: [[590, 185], [520, 200], [450, 215]], open: 7 },
  { name: 'Route 16', from: 'calcaires', to: 'isotopia', via: [[1065, 430]], open: 8 },
  { name: 'Route 17', from: 'valence', to: 'cratere', via: [[885, 385]], open: 6 },
  { name: 'Route Victoire', from: 'calcaires', to: 'ligue', via: [[1130, 392], [1180, 410]], gate: { name: 'Porte de la Ligue', at: [1140, 396], badges: 8 }, open: 6 },
];

/** La Dorsale : la chaine de montagnes continue qui separe les deux parties, d'une cote a l'autre. */
export const RIDGE: Pt[] = [
  [130, 300], [200, 305], [290, 305], [380, 302], [470, 292], [560, 285], [652, 288], [720, 300], [765, 330], [772, 355], [765, 410],
  [755, 460], [790, 505], [850, 528], [910, 535], [950, 548], [962, 565], [975, 600], [990, 660],
];

export const COAST: Pt[] = [
  [140, 365], [160, 320], [170, 275], [215, 245], [240, 195], [310, 165], [380, 140], [450, 140], [500, 140], [545, 115], [600, 92], [660, 75],
  [730, 80], [790, 95], [850, 108], [930, 115], [1000, 112], [1060, 122], [1110, 155], [1122, 200], [1095, 240], [1115, 258], [1165, 275],
  [1190, 310], [1172, 350], [1165, 400], [1145, 440], [1122, 475], [1085, 515], [1045, 560], [1000, 605], [945, 640], [880, 655], [820, 660],
  [765, 655], [720, 640], [690, 632], [660, 655], [630, 690], [570, 695], [525, 675], [480, 668], [430, 672], [375, 665], [340, 645],
  [330, 615], [275, 595], [225, 550], [205, 500], [205, 465], [165, 440], [145, 400],
];
export const ISLANDS: { at: Pt; r: Pt; biome: string }[] = [
  { at: [1228, 412], r: [52, 46], biome: 'g' }, { at: [180, 625], r: [42, 30], biome: 'g' },
  { at: [280, 690], r: [24, 18], biome: 'g' }, { at: [125, 560], r: [24, 18], biome: 'g' }, { at: [1180, 165], r: [26, 18], biome: 'v' },
];

/** Biomes : chaque case prend celui du repere le plus proche (distance divisee par le poids), avec un contour bruite. */
export const BIOME_SEEDS: { at: Pt; biome: string; w?: number; level: number }[] = [
  { at: [200, 385], biome: 'm', level: 1 }, { at: [235, 470], biome: 'm', level: 1, w: 0.9 }, { at: [275, 400], biome: 'm', level: 1, w: 0.7 },
  { at: [320, 560], biome: 'k', level: 3 }, { at: [405, 590], biome: 'k', level: 3 }, { at: [400, 500], biome: 'k', level: 3 }, { at: [490, 530], biome: 'k', level: 2, w: 0.7 },
  { at: [400, 375], biome: 'a', level: 2 }, { at: [490, 400], biome: 'a', level: 2 }, { at: [560, 440], biome: 'a', level: 2 }, { at: [600, 340], biome: 'a', level: 2 },
  { at: [672, 535], biome: 'g', level: 1 }, { at: [660, 440], biome: 'g', level: 2, w: 0.8 }, { at: [600, 630], biome: 'g', level: 1 }, { at: [770, 590], biome: 'g', level: 1 }, { at: [665, 372], biome: 'g', level: 2, w: 0.8 },
  { at: [880, 590], biome: 'r', level: 3 }, { at: [930, 605], biome: 'r', level: 3 },
  { at: [850, 440], biome: 'r', level: 5 }, { at: [1010, 480], biome: 'r', level: 4 }, { at: [960, 500], biome: 'r', level: 4 },
  { at: [870, 335], biome: 'g', level: 3 }, { at: [960, 370], biome: 'g', level: 3, w: 0.8 },
  { at: [1080, 320], biome: 'l', level: 4, w: 1.2 }, { at: [1090, 400], biome: 'l', level: 3 },
  { at: [1010, 190], biome: 'v', level: 4, w: 1.2 }, { at: [925, 220], biome: 'v', level: 4 },
  { at: [760, 160], biome: 'c', level: 5, w: 1.2 }, { at: [650, 180], biome: 'c', level: 5, w: 1.1 }, { at: [850, 170], biome: 'c', level: 4, w: 0.8 }, { at: [770, 260], biome: 'c', level: 4, w: 0.7 },
  { at: [370, 220], biome: 'n', level: 7, w: 1.3 }, { at: [270, 235], biome: 'n', level: 6 }, { at: [480, 200], biome: 'n', level: 7 },
];

/** Plans d'eau et de lave, toujours horizontaux. `hole` : ile centrale. */
export const POOLS: { at: Pt; r: Pt; level: number; lava?: boolean; hole?: Pt }[] = [
  { at: [560, 338], r: [46, 30], level: 2 },
  { at: [822, 455], r: [50, 38], level: 4, hole: [17, 13] },
  { at: [330, 555], r: [15, 10], level: 3 }, { at: [452, 590], r: [14, 10], level: 3 }, { at: [425, 480], r: [12, 9], level: 3 },
  { at: [180, 430], r: [13, 10], level: 1 }, { at: [262, 360], r: [13, 8], level: 1 }, { at: [290, 450], r: [14, 9], level: 1 }, { at: [185, 350], r: [11, 8], level: 1 },
  { at: [945, 270], r: [16, 10], level: 4 }, { at: [880, 240], r: [11, 8], level: 4 },
  { at: [1010, 205], r: [17, 9], level: 4, lava: true }, { at: [975, 170], r: [13, 8], level: 4, lava: true },
];
export const RIVERS: { path: Pt[]; width: number; level: number }[] = [
  { path: [[560, 365], [592, 420], [585, 465], [628, 500], [632, 550], [618, 590], [655, 620], [662, 665]], width: 4, level: 1 },
];
/** Sommets purement decoratifs : hauteur ajoutee et rayon. */
export const PEAKS: { at: Pt; r: number; up: number; crater?: boolean }[] = [
  { at: [1040, 160], r: 42, up: 10, crater: true }, { at: [330, 180], r: 45, up: 7 }, { at: [450, 170], r: 40, up: 6 }, { at: [270, 235], r: 34, up: 5 },
  { at: [660, 115], r: 45, up: 6 }, { at: [770, 115], r: 34, up: 4 }, { at: [1110, 320], r: 24, up: 3 }, { at: [1035, 310], r: 20, up: 3 },
];
