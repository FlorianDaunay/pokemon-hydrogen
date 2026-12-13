/** Rivieres, courants et eaux profondes de la region. */
export type Pt = [number, number];
/** Source et embouchure, en cases, avec d'eventuelles etapes. */
export const STREAMS: { name: string; path: Pt[] }[] = [
  { name: 'Lac du Cratère', path: [[412, 222], [440, 226], [500, 236], [524, 232]] },
  { name: 'Lac d’Alkali', path: [[456, 126], [478, 130], [506, 118]] },
  { name: 'Sources', path: [[420, 112], [446, 124]] },
  { name: 'Étang du plateau', path: [[152, 258], [124, 262], [112, 258]] },
  { name: 'Étang des cristaux', path: [[202, 224], [206, 248], [216, 272]] },
  { name: 'Étang du sud', path: [[216, 275], [200, 300], [186, 314]] },
];
export const CURRENTS = [{ x: 0, y: 134, w: 100, h: 10, badges: 4 }, { x: 478, y: 280, w: 12, h: 72, badges: 4 }, { x: 544, y: 150, w: 96, h: 78, badges: 8 }];
export const DIVES = [
  { id: 'baie', x: 262, y: 326, w: 6, h: 4 }, { id: 'iles', x: 112, y: 290, w: 6, h: 4 }, { id: 'marais', x: 52, y: 196, w: 6, h: 4 }, { id: 'lac', x: 258, y: 152, w: 6, h: 4 },
  { id: 'nord', x: 190, y: 56, w: 6, h: 4 }, { id: 'est', x: 560, y: 92, w: 6, h: 4 }, { id: 'cratere', x: 370, y: 206, w: 4, h: 4 },
];
/** Clairieres des iles, avec une plage d'ou debarquer a l'est. */
export const ISLES: { at: Pt; r: Pt }[] = [{ at: [86, 294], r: [13, 8] }, { at: [63, 257], r: [6, 6] }, { at: [126, 320], r: [6, 5] }, { at: [566, 78], r: [7, 5] }];
export const ISLET: Pt = [273, 158];
