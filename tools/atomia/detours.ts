/** Fait serpenter les routes toutes droites. `node tools/atomia/detours.ts`, une seule fois. Les abords des villes, des dresseurs, des gardes et des ponts ne bougent pas. */
import { noise } from '../noise.ts';
import { Carver } from './carve.ts';

const c = new Carver('atomia'), { T, L, map } = c, W = map.width, H = map.height;
if (map.places!.some(p => p.name === 'Bois des Murmures')) { console.error('À lancer avant les autres scripts.'); process.exit(1); }
const REACH = 7, CALM = 4.5, road = (x: number, y: number) => T[y]?.[x] === ',';
interface Run { flat: boolean; at: number; from: number; to: number }
const runs: Run[] = [];
// Troncons droits de deux cases de large.
for (const flat of [true, false]) for (let a = 1; a < (flat ? H : W) - 2; a++) for (let s = 1, from = -1; s < (flat ? W : H); s++) {
  const get = (o: number) => flat ? road(s, a + o) : road(a + o, s), on = get(0) && get(1) && !get(-1) && !get(2);
  if (on && from < 0) from = s;
  if (!on && from >= 0) { if (s - from >= 11) runs.push({ flat, at: a, from, to: s - 1 }); from = -1; }
}
let moved = 0;
for (const r of runs) {
  const cell = (s: number, o: number): [number, number] => r.flat ? [s, r.at + o] : [r.at + o, s];
  /** Peut-on passer a cette distance de l'ancien trace ? */
  const open = (s: number, o: number) => [0, 1].every(k => { const [x, y] = cell(s, o + k), [hx, hy] = cell(s, 0); return c.inside(x, y) && L[y][x] === L[hy][hx] && '.,tf'.includes(T[y][x]) && !c.propAt(x, y, 1) && !c.npcAt(x, y, 1); });
  // Points fixes : les bouts, et tout ce qui donne sur la route.
  const fixed = [r.from, r.to];
  for (let s = r.from; s <= r.to; s++) {
    const [x, y] = cell(s, 0);
    if (map.npcs.some(n => Math.max(Math.abs(n.x - x), Math.abs(n.y - y)) <= (n.sight || n.id.startsWith('garde-') ? 4 : 2)) || c.propAt(x, y, 2) || c.propAt(x + 1, y + 1, 2)) fixed.push(s);
    for (const o of [-1, 2]) { const [a, b] = cell(s, o); if ('^v<>=~'.includes(T[b][a])) fixed.push(s); }
  }
  const room = (s: number, side: number) => { let n = 0; while (n < REACH && open(s, (n + 1) * side)) n++; return n; };
  const want: number[] = [];
  for (let s = r.from; s <= r.to; s++) {
    const calm = Math.min(1, Math.min(...fixed.map(f => Math.abs(f - s))) / CALM), wave = Math.sin((s - r.from) / (5.2 + noise(r.at, 0, 1, 3) * 2.5) + r.at) * 0.8 + (noise(s, r.at, 9, 41) - 0.5) * 1.1;
    const side = wave < 0 ? -1 : 1;
    want.push(side * Math.min(room(s, side), Math.round(Math.min(1, Math.abs(wave) * 1.15) * REACH * calm)));
  }
  // Jamais plus d'une case de cote a la fois ; un obstacle resserre la courbe avant lui.
  for (let k = 0; k < 8; k++) { for (let i = 1; i < want.length; i++) want[i] = Math.max(want[i - 1] - 1, Math.min(want[i - 1] + 1, want[i])); for (let i = want.length - 2; i >= 0; i--) want[i] = Math.max(want[i + 1] - 1, Math.min(want[i + 1] + 1, want[i])); }
  if (want.some((o, i) => !open(r.from + i, o) && o)) for (let i = 0; i < want.length; i++) if (!open(r.from + i, want[i])) want[i] = 0;
  if (!want.some(o => Math.abs(o) > 1)) continue;
  moved++;
  const old: [number, number][] = [];
  for (let s = r.from; s <= r.to; s++) for (const o of [0, 1]) old.push(cell(s, o));
  for (const [x, y] of old) T[y][x] = '.';
  want.forEach((o, i) => { const last = want[i - 1] ?? o, a = Math.min(o, last), b = Math.max(o, last) + 1; for (let k = a; k <= b; k++) { const [x, y] = cell(r.from + i, k); c.clear(x, y); T[y][x] = ','; } });
  // L'ancien trace se couvre d'herbes, et d'un arbre ou d'un rocher de temps en temps.
  for (const [x, y] of old) if (T[y][x] === '.') {
    const n = noise(x, y, 4, 77);
    if (n > 0.56) T[y][x] = 't'; else if (n < 0.22) T[y][x] = 'f';
  }
  for (const [x, y] of old) if (T[y][x] === '.' && noise(x, y, 1.7, 78) > 0.62 && ![[-1, 0], [0, -1], [2, 0], [0, 2], [2, 1], [1, 2], [-1, 1], [1, -1]].every(([a, b]) => c.covered(x + a, y + b))) c.tree(x, y, noise(x, y, 1, 79) > 0.3 ? 'A' : 'R', (a, b) => T[b][a] !== ',');
}
c.save(`${moved} tronçons sur ${runs.length} serpentent.`);
