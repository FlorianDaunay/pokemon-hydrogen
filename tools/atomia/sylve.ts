/** Le Bois des Murmures, entre la Route 7 et la Route 4. `node tools/atomia/sylve.ts`, une seule fois, apres detours.ts. */
import { hash, noise } from '../noise.ts';
import { Carver, type Pt } from './carve.ts';

const c = new Carver('atomia'), { T, L, C, B, A, map } = c, NAME = 'Bois des Murmures';
if (map.places!.some(p => p.name === NAME)) { console.error('Le bois existe déjà.'); process.exit(1); }
const letter = c.area(NAME), wood = new Set<string>(), key = (x: number, y: number) => `${x},${y}`, inWood = (x: number, y: number) => wood.has(key(x, y));
c.place(NAME, 244, 211);

// Sol, biome et lieu. L'eau et les routes ne bougent pas.
c.blob(246, 211, 32, 23, 5, (x, y) => {
  if (x > 278 || y < 187 || y > 237 || T[y][x] === ',' || T[y][x] === '~' || (T[y - 1]?.[x] === ',') || T[y + 1]?.[x] === ',' || c.npcAt(x, y, 1)) return;
  wood.add(key(x, y));
});
for (const k of wood) { const [x, y] = k.split(',').map(Number); c.clear(x, y); C[y][x] = '.'; B[y][x] = 'Q'; A[y][x] = letter; if ('tf'.includes(T[y][x])) T[y][x] = '.'; }

// Sentiers : un grand, qui traverse et hesite, et des traces qui se perdent.
const way = new Set<string>(), glade = new Set<string>();
const path = (line: Pt[], r: number, paint: string, seed: number) => c.along(c.curve(line, 1.6, seed), r, (x, y) => { if (!inWood(x, y)) { if ('.tf'.includes(T[y][x])) c.clear(x, y); return; } way.add(key(x, y)); if (paint === ',' && noise(x, y, 5, seed) > 0.2) T[y][x] = ','; });
const main: Pt[] = [[237, 185], [231, 194], [240, 200], [232, 208], [243, 216], [252, 208], [255, 218], [246, 225], [254, 232], [259, 240]];
path(main, 1.5, ',', 11);
const clearing = (x: number, y: number, rx: number, ry: number, seed: number) => c.blob(x, y, rx, ry, seed, (a, b) => { if (inWood(a, b)) glade.add(key(a, b)); });
clearing(245, 208, 5.5, 4.5, 21); clearing(225, 203, 5, 4, 22); clearing(234, 222, 5, 4, 23); clearing(263, 230, 5, 3.5, 24); clearing(252, 194, 4.5, 3, 25); clearing(268, 208, 4.5, 4.5, 26); clearing(222, 216, 3.5, 3, 27);
path([[232, 198], [228, 201], [225, 203]], 1.2, '.', 12);          // la mare
path([[240, 213], [237, 218], [234, 222]], 1.1, '.', 13);          // le rond de champignons
path([[254, 226], [259, 229], [263, 230]], 1.1, '.', 14);          // la chapelle
path([[240, 199], [246, 196], [252, 194]], 1.1, '.', 15);          // la cabane aux bidons
path([[225, 206], [221, 211], [222, 216]], 0.9, '.', 16);          // une cachette, vers l'ouest

// La mare.
c.blob(224, 203, 3.4, 2.6, 31, (x, y) => { if (inWood(x, y) && L[y][x] === '2') T[y][x] = '~'; });
c.put('barque', 223, 203);
// Le vieil arbre, au centre.
c.put('vieil-arbre', 244, 206, { script: [{ say: 'Un arbre si vieux que son tronc s’est creusé. Dans le noir, deux lueurs clignent, puis disparaissent.' }, { say: 'Le vent passe dans les feuilles. On dirait des voix.' }] });
c.put('stele', 242, 209, { script: [{ say: '« Ici, on parle bas. La forêt répète tout. »' }] });
// Le rond des champignons, qui brillent la nuit.
for (const [m, x, y] of [['champignon-bleu', 231, 220], ['champignon-rouge', 236, 220], ['champignon-bleu', 237, 224], ['champignon-rouge', 230, 224], ['champignons-bleus', 233, 219], ['champignons', 235, 225], ['champignons-bleus', 232, 225]] as const) c.put(m, x, y);
// La chapelle oubliee.
c.put('temple-ouvert', 262, 226, { script: [{ say: 'Une petite chapelle de bois. L’autel est vide, mais quelqu’un y dépose encore des baies.' }, { say: 'Une inscription : « Elle traverse le temps comme d’autres traversent un ruisseau. »' }] });
c.put('stele-lueur', 260, 229, { script: [{ say: 'Les signes brillent doucement. « Quand la forêt se tait, elle est là. »' }] });
c.put('stele-lueur', 266, 229, { script: [{ say: 'Les signes brillent doucement. « Elle ne reste jamais là où elle a eu peur. »' }] });
// Le campement du nord.
c.put('tente-bleue', 251, 191); c.put('souche', 254, 194); c.put('baril', 250, 194);
// La butte, en haut du plateau de l'est : on y monte depuis le sentier.
for (const [x, y] of c.trail([254, 213], [267, 209], { paint: '.', seed: 8, sway: 5 })) way.add(key(x, y));
c.put('tronc', 268, 206); c.put('longue-vue', 271, 210);

// Sous-bois : des arbres partout ou rien ne passe, des fougeres et de hautes herbes le long des traces.
const near = (x: number, y: number, r: number) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (way.has(key(x + a, y + b)) || glade.has(key(x + a, y + b))) return true; return false; };
for (const k of wood) {
  const [x, y] = k.split(',').map(Number);
  if (T[y][x] !== '.' || C[y][x] !== '.' || c.propAt(x, y)) continue;
  const n = noise(x, y, 4, 51);
  if (near(x, y, 1) && !way.has(k) && n > (glade.has(k) ? 0.62 : 0.5)) T[y][x] = 't';
  else if (way.has(k) && n > 0.74) T[y][x] = 't';
}
const taken = new Set([...way, ...glade]);
for (let y = 186; y < 238; y += 2) for (let x = 212; x < 280; x += 2) {
  if (![0, 1].every(a => [0, 1].every(b => inWood(x + a, y + b) && !taken.has(key(x + a, y + b)) && T[y + b][x + a] !== ','))) continue;
  const h = hash(x, y, 61);
  if (h < 0.94) { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (T[y + b][x + a] === 't') T[y + b][x + a] = '.'; c.tree(x, y, h < 0.5 ? 'A' : h < 0.88 ? 'B' : 'R'); }
}
for (const k of wood) {
  const [x, y] = k.split(',').map(Number), h = hash(x, y, 71);
  if (T[y][x] !== '.' || c.covered(x, y) || c.propAt(x, y) || c.npcAt(x, y)) continue;
  if (h < 0.13) c.maybe('fougere', x, y); else if (h < 0.165) c.maybe('champignons', x, y); else if (h < 0.185 && glade.has(k)) c.maybe('champignons-bleus', x, y); else if (h > 0.985 && !way.has(k)) c.maybe('souche', x, y);
}

// Habitants, dresseurs, objets.
c.talk('bois-garde', 'pl40', 235, 189, 'down', 'Bienvenue au Bois des Murmures. Le grand sentier mène à la Route 4. Enfin, d’habitude.', 'Si tu entends ton nom, ne réponds pas : la forêt imite tout ce qu’on lui dit.');
c.talk('bois-herboriste', 'ss129', 228, 206, 'left', 'La mare est toujours calme. Les Pokémon y viennent boire à la tombée du jour.', 'Une lumière verte danse parfois au-dessus de l’eau. Elle ne revient jamais deux soirs de suite.');
c.talk('bois-conteuse', 'ss159', 261, 232, 'right', 'Cette chapelle est plus vieille qu’Isotopia. On y remercie celle qui voyage dans le temps.', 'On la croise quand on ne la cherche pas. Ceux qui courent après elle la font fuir.');
c.foe('bois-emile', 'ss161', 232, 201, 'down', 3); c.foe('bois-agathe', 'pl51', 254, 197, 'left', 0); c.foe('bois-sylvain', 'bl51', 246, 212, 'up', 4); c.foe('bois-faustine', 'ss83', 236, 227, 'left', 0); c.foe('bois-octave', 'pl9', 270, 209, 'left', 0);
c.loot('leafstone', 222, 217); c.loot('superpotion', 229, 222, 2); c.loot('nestball', 250, 196, 3); c.loot('miracleseed', 265, 227); c.loot('rarecandy', 269, 205); c.loot('tinymushroom', 238, 222, 3);
c.save('Le Bois des Murmures murmure.', inWood);
