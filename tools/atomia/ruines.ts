/** Ruines sous-marines : la Cite engloutie, au coeur des fonds, et le Temple des Abysses. `node tools/atomia/ruines.ts`, une seule fois. */
import { noise } from '../noise.ts';
import { Carver, type Pt } from './carve.ts';
import type { Command } from '../../src/game/types.ts';

const c = new Carver('fonds'), { T, L, C, A, B } = c;
if (Object.values(c.map.areaNames).includes('Cité Engloutie')) { console.error('Les ruines sont déjà là.'); process.exit(1); }
const say = (...t: string[]): Command[] => t.map(s => ({ say: s }));
const fresh = new Set<string>();
const dig = (area: string, biome: string) => (x: number, y: number) => {
  if (C[y][x] !== '#') return;
  C[y][x] = '.'; T[y][x] = '.'; L[y][x] = '1'; A[y][x] = area; B[y][x] = biome; fresh.add(`${x},${y}`);
};
const pave = (x0: number, y0: number, x1: number, y1: number) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (C[y][x] === '.' && L[y][x] === '1' && !c.propAt(x, y)) T[y][x] = ','; };
/** Maison en ruine : quatre murs mal en point, une porte au sud. */
const house = (x: number, y: number, w: number, h: number) => {
  const wall = (a: number, b: number) => c.maybe(noise(a, b, 2, 31) > 0.55 ? 'mur-noye-brise' : 'mur-noye', a, b);
  for (let i = 0; i < w; i += 2) { wall(x + i, y); if (i !== (w >> 2) * 2) wall(x + i, y + h); }
  for (let j = 1; j < h; j++) if (noise(x, y + j, 1, 9) > 0.3) { C[y + j][x] = 'b'; if (j !== h - 2) C[y + j][x + w - 1] = 'b'; }
};

// --- Cite engloutie ---
const city = c.area('Cité Engloutie'), cx = 93, cy = 112;
c.blob(cx, cy, 27, 17, 41, dig(city, 'p'));
for (let y = cy - 17; y < cy; y++) for (let x = cx - 8; x <= cx + 6; x++) dig(city, 'p')(x, y);
for (const [pts, r] of [[[[cx + 20, cy], [128, 116], [145, 112]], 2.6], [[[cx - 20, cy - 2], [52, 108], [34, 104]], 2.6], [[[cx + 2, cy - 12], [104, 90], [118, 80]], 2.4]] as [Pt[], number][]) c.along(c.curve(pts, 3, 12), r, dig(city, 'p'));
pave(cx - 1, cy - 9, cx, cy + 12); pave(cx - 20, cy - 1, cx + 20, cy); pave(cx - 5, cy - 4, cx + 4, cy + 3);
c.put('obelisque', cx - 2, cy - 2, { script: say('L’obélisque penche. « Ici se tenait Hydra, première ville d’Atomia, port des deux mers. »', 'Dessous, d’une autre main : « La mer a rendu ce qu’on lui avait pris. »') });
c.put('temple', cx - 6, cy - 16, { script: say('Les portes du temple sont scellées par le corail. Un chant grave monte de dessous.', 'La gravure montre un Pokémon immense, les ailes repliées, endormi au fond d’une fosse.') });
for (const [x, y] of [[-9, -8], [6, -8], [-9, -4], [7, -4], [-9, 3], [7, 3], [-5, 8], [3, 8]]) c.maybe((x + y) % 3 ? 'colonne' : 'colonne-brisee', cx + x, cy + y);
for (const [x, y, w, h] of [[-21, -8, 8, 5], [-20, 4, 8, 5], [12, -8, 8, 5], [11, 3, 8, 5], [-12, 8, 6, 4], [7, 9, 6, 4]]) house(cx + x, cy + y, w, h);
for (const [m, x, y] of [['statue-gardien', -4, -8], ['statue-gardien', 2, -8], ['amphore', -18, -5], ['amphore', -17, -6], ['amphore', 15, 7], ['amphore', 10, 11], ['cristal-bleu', 17, -5], ['gemme', -16, 7], ['amphore', -10, 10], ['fresque-oiseau', 17, 1]] as const) c.maybe(m, cx + x, cy + y);
c.put('stele-noyee', cx + 6, cy + 2, { script: say('« Nous avons creusé pour la lumière. Au troisième puits, l’eau est entrée. »', 'La pierre est marquée d’un atome. Ce dessin, tu l’as déjà vu ailleurs.') });
c.loot('waterstone', cx - 17, cy - 5); c.loot('bigpearl', cx + 16, cy - 5); c.loot('nugget', cx + 15, cy + 6); c.loot('rarecandy', cx - 16, cy + 6); c.loot('diveball', cx - 10, cy + 11, 3);
c.talk('cite-archeologue', 'archeologue-plongee', cx + 4, cy + 5, 'left', 'Hydra ! La ville existait donc. Les Gorges Anciennes n’ont pas été les premières.', 'On raconte qu’un gardien dort sous le temple. Il faudrait quelque chose pour le réveiller...');
c.foe('cite-neptune', 'plongeur', cx - 12, cy - 1, 'right', 5);
c.foe('cite-corine', 'plongeuse', cx + 14, cy + 0, 'left', 5);

// --- Temple des Abysses, au bout d'un boyau de la cote nord ---
const deep = c.area('Temple des Abysses'), tx = 142, ty = 46;
c.blob(tx, ty, 14, 9, 77, dig(deep, 'z'));
c.along(c.curve([[tx, ty - 6], [138, 32], [142, 21]], 3, 5), 2.4, dig(deep, 'z'));
pave(tx - 1, ty - 8, tx, ty + 2);
c.maybe('arche', tx - 3, ty - 5);
c.put('statue-dragon', tx - 2, ty + 2, { script: say('Une statue au long corps de serpent. Ses yeux sont deux éclats bleus.', '« Quand la tempête s’endort, il se couche. Quand il se lève, les îles se cachent. »') });
for (const [m, x, y] of [['colonne', -7, -4], ['colonne-brisee', 5, -4], ['colonne-brisee', -8, 2], ['colonne', 6, 2], ['amphore', -4, 4], ['amphore', 4, 5], ['cristal-bleu', -10, -1], ['cristal-bleu', 9, -1]] as const) c.maybe(m, tx + x, ty + y);
c.loot('bigpearl', tx - 5, ty + 5); c.loot('dawnstone', tx + 8, ty + 4);
c.foe('abysses-nautile', 'plongeur-abysses', tx + 3, ty, 'left', 4);

// --- Vestiges epars, pour mettre sur la piste ---
for (const [m, x, y] of [['colonne-brisee', 122, 158], ['mur-noye', 128, 158], ['mur-noye-brise', 136, 167], ['amphore', 139, 163], ['colonne', 124, 73], ['mur-noye-brise', 133, 80], ['amphore', 122, 78], ['colonne-brisee', 32, 92], ['amphore', 34, 100], ['mur-noye', 50, 142], ['colonne-brisee', 70, 152], ['arche', 88, 24], ['colonne-brisee', 102, 30]] as const) if (C[y][x] === '.' && L[y][x] === '1') c.maybe(m, x, y);
// Algues et coraux, hors des allees.
for (const k of fresh) { const [x, y] = k.split(',').map(Number); if (T[y][x] === '.' && C[y][x] === '.' && !c.propAt(x, y) && !c.npcAt(x, y, 1) && noise(x, y, 6, 55) > 0.66) T[y][x] = 't'; }
c.place('Cité Engloutie', cx, cy); c.place('Temple des Abysses', tx, ty);
c.save('Les ruines reposent au fond.');
