/**
 * Les 92 CT de Platine (memes numeros, noms et icones que le pack), et le Maitre des capacites et le Ressouvenir.
 * Une CT ne s'use pas, comme depuis la 5e generation. `node tools/atomia/ct.ts`, une seule fois.
 * - 8 en recompense d'arene, dans le theme du champion ;
 * - 18 utilitaires au Grand magasin, 10 puissantes au meme rayon a partir de 6 badges ;
 * - les autres au sol, a la place d'objets ordinaires : les plus fortes la ou les sauvages sont les plus forts.
 */
import fs from 'node:fs';

const CT = ['focuspunch', 'dragonclaw', 'waterpulse', 'calmmind', 'roar', 'toxic', 'hail', 'bulkup', 'bulletseed', 'hiddenpower', 'sunnyday', 'taunt', 'icebeam', 'blizzard', 'hyperbeam', 'lightscreen', 'protect', 'raindance', 'gigadrain', 'safeguard', 'frustration', 'solarbeam', 'irontail', 'thunderbolt', 'thunder', 'earthquake', 'return', 'dig', 'psychic', 'shadowball', 'brickbreak', 'doubleteam', 'reflect', 'shockwave', 'flamethrower', 'sludgebomb', 'sandstorm', 'fireblast', 'rocktomb', 'aerialace', 'torment', 'facade', 'secretpower', 'rest', 'attract', 'thief', 'steelwing', 'skillswap', 'snatch', 'overheat', 'roost', 'focusblast', 'energyball', 'falseswipe', 'brine', 'fling', 'chargebeam', 'endure', 'dragonpulse', 'drainpunch', 'willowisp', 'silverwind', 'embargo', 'explosion', 'shadowclaw', 'payback', 'recycle', 'gigaimpact', 'rockpolish', 'flash', 'stoneedge', 'avalanche', 'thunderwave', 'gyroball', 'swordsdance', 'stealthrock', 'psychup', 'captivate', 'darkpulse', 'rockslide', 'xscissor', 'sleeptalk', 'naturalgift', 'poisonjab', 'dreameater', 'grassknot', 'swagger', 'pluck', 'uturn', 'substitute', 'flashcannon', 'trickroom'];
const id = (move: string) => `ct${String(CT.indexOf(move) + 1).padStart(2, '0')}`;

/** Arene -> CT offerte avec le badge. */
const GYMS: Record<string, string> = { cristallin: 'rocktomb', salins: 'sludgebomb', alluvial: 'energyball', gorges: 'shadowball', calcaires: 'drainpunch', alcalins: 'chargebeam', metallique: 'flashcannon', aurore: 'dragonpulse' };
const SHOP = ['roar', 'toxic', 'hail', 'hiddenpower', 'sunnyday', 'taunt', 'lightscreen', 'protect', 'raindance', 'safeguard', 'doubleteam', 'reflect', 'sandstorm', 'rest', 'endure', 'flash', 'sleeptalk', 'swagger'];
const STRONG = ['icebeam', 'thunderbolt', 'flamethrower', 'blizzard', 'thunder', 'fireblast', 'hyperbeam', 'gigaimpact', 'earthquake', 'substitute'];
const PRICE: Record<string, number> = { hiddenpower: 3000, protect: 3000, toxic: 3000, rest: 3000, hyperbeam: 7500, gigaimpact: 7500 };
/** Objets ordinaires remplaces par une CT. */
const PLAIN = new Set(['superpotion', 'hyperpotion', 'fullheal', 'revive', 'ether', 'elixir', 'maxether', 'maxelixir', 'greatball', 'nestball', 'healball', 'duskball', 'ultraball', 'quickball', 'diveball', 'stardust', 'pearl', 'nugget', 'bigmushroom', 'tinymushroom', 'starpiece', 'bignugget', 'bigpearl', 'maxpotion']);

const fail = (t: string): never => { console.error(t); process.exit(1); };
const read = (f: string) => fs.readFileSync(f, 'utf8');
const once = (text: string, from: string, to: string, where: string): string => {
  const n = text.split(from).length - 1;
  if (n !== 1) fail(`${where} : ${n} occurrence(s) de ${JSON.stringify(from.slice(0, 80))} au lieu d'une.`);
  return text.replace(from, to);
};

// --- Objets ---
let items = read('content/items.json');
if (items.includes('"ct01"')) fail('Les CT existent déjà : le script a déjà tourné ?');
const price = (m: string) => PRICE[m] ?? (STRONG.includes(m) ? 10000 : SHOP.includes(m) ? 2000 : 0);
items = once(items, `  "cs06": {"num":425,"price":0,"teach":"dive"},\n`, `  "cs06": {"num":425,"price":0,"teach":"dive"},\n${CT.map((m, i) => `  "${id(m)}": {"num":${328 + i},"price":${price(m)},"teach":"${m}"},\n`).join('')}`, 'items.json');

// --- Grand magasin ---
let shelves = read('content/rayons.json');
shelves = once(shelves, `{\n`, `{\n  "ct": {"name":"Grand magasin, CT","items":${JSON.stringify(SHOP.map(id))}},\n  "ct-forts": {"name":"Grand magasin, CT puissantes","items":${JSON.stringify(STRONG.map(id))}},\n`, 'rayons.json');
let metro = read('content/interieurs/metropole.json');
// Vendeur des CT au premier etage, et le Maitre des capacites et le Ressouvenir a l'Ecole de dresseurs.
metro = once(metro, `"name": "Grand magasin, vitamines",`, `"name": "Grand magasin, vitamines et CT",`, 'metropole.json');
metro = once(metro, `          "QQ......QQ..",\n          "............",\n          "QQ.....1QQ..",`, `          "QQ...3..QQ..",\n          "............",\n          "QQ.....1QQ..",`, 'metropole.json');
// Les chiffres sont les rangs dans `people` : le vendeur des CT passe avant celui des vitamines.
metro = once(metro, `"I..xx....3..",`, `"I..xx....4..",`, 'metropole.json');
const clerk = { id: 'magasin.ct', char: 'pl33', dir: 'down', script: [{ if: { flag: 'magasin.fin' }, then: [{ if: { badges: 6 }, then: [{ say: 'Rayon des CT ! Une CT ne s’use pas : elle sert à toute l’équipe.' }, { ask: 'Lesquelles veux-tu voir ?', options: [{ text: 'Les CT de tous les jours', then: [{ shop: 'ct' }] }, { text: 'Les CT puissantes', then: [{ shop: 'ct-forts' }] }] }], else: [{ say: 'Rayon des CT ! Une CT ne s’use pas : elle sert à toute l’équipe. Les plus puissantes, je les garde pour qui a six badges.' }, { shop: 'ct' }] }], else: [{ say: 'Rayon des CT. Les disques sont encore dans les cartons.' }] }] };
metro = once(metro, `{"id":"magasin.vitamines",`, `${JSON.stringify(clerk)},\n          {"id":"magasin.vitamines",`, 'metropole.json');
metro = once(metro, `          "I.....1.......BB",\n          "................",\n          "..mm..mm..mm....",\n          ".....2..........",`, `          "I.....1.......BB",\n          ".............5..",\n          "..mm..mm..mm....",\n          ".....2........6.",`, 'metropole.json');
const tutor = { id: 'ecole.maitre', char: 'pl34', dir: 'left', script: [{ say: 'Je suis le Maître des capacités. Des attaques qu’aucune CT n’enseigne, contre un peu d’argent.' }, { tutor: true }] };
const reminder = { id: 'ecole.ressouvenir', char: 'pl40', dir: 'left', script: [{ say: 'Moi, je fais se souvenir les Pokémon des attaques qu’ils ont oubliées, ou qu’ils auraient pu apprendre plus tôt. 500 ₽ la séance.' }, { remind: true }] };
metro = once(metro, `{"char":"pl2","dir":"up","say":["Chut ! Je dors."]}`, `{"char":"pl2","dir":"up","say":["Chut ! Je dors."]},\n          ${JSON.stringify(tutor)},\n          ${JSON.stringify(reminder)}`, 'metropole.json');

// --- Arenes ---
const trainers = JSON.parse(read('content/trainers.json')) as { id: string; win?: Record<string, unknown>[] }[];
for (const [gym, move] of Object.entries(GYMS)) {
  const t = trainers.find(x => x.id === gym) ?? fail(`Champion ${gym} introuvable.`), win = t.win ?? fail(`${gym} : pas de victoire.`);
  const at = win.findIndex(c => 'badge' in c);
  if (at < 0) fail(`${gym} : pas de badge.`);
  win.splice(at + 2, 0, { give: id(move) }, { say: 'Une CT ne s’use pas : apprends-la à autant de Pokémon que tu veux.' });
}

// --- Au sol ---
const enc = JSON.parse(read('content/encounters.json')) as { biomes: Record<string, { levels: number[] }>; places: Record<string, { levels: number[] }> };
const letters = Object.fromEntries([...read('src/world/map.ts').matchAll(/([A-Za-z0-9]): '([a-z-]+)'/g)].map(m => [m[1], m[2]]));
interface Ball { file: string; npc: string; item: string; level: number }
const balls: Ball[] = [];
const DEEP: Record<string, number> = { 'donjon-abysses': 22, 'donjon-englouti': 20, fonds: 16, souterrain: 14 };
for (const f of fs.readdirSync('content/maps')) {
  const m = JSON.parse(read(`content/maps/${f}`)), map = f.replace('.json', '');
  for (const n of m.npcs ?? []) {
    const item = JSON.stringify(n.script ?? []).match(/"find":"([^"]+)"/)?.[1];
    if (!item || !String(n.id).startsWith('objet') || !PLAIN.has(item)) continue;
    const area = m.areaNames?.[m.areas?.[n.y]?.[n.x]], biome = (letters[m.biomes?.[n.y]?.[n.x]] ?? 'prairie').replace(/-roc$/, '');
    const level = enc.places[area]?.levels[0] ?? DEEP[map] ?? enc.biomes[biome]?.levels[0] ?? 10;
    balls.push({ file: `content/maps/${f}`, npc: n.id, item, level });
  }
}
const ground = CT.filter(m => !SHOP.includes(m) && !STRONG.includes(m) && !Object.values(GYMS).includes(m));
if (balls.length < ground.length) fail(`${balls.length} objets ordinaires pour ${ground.length} CT.`);
// Force d'une attaque : sa puissance, 55 pour une attaque de statut ; a force egale, l'ordre des numeros.
const strength = (m: string) => { const i = CT.indexOf(m); return ({ focuspunch: 110, explosion: 120, dreameater: 85, overheat: 120 } as Record<string, number>)[m] ?? POWER[i]; };
const POWER = [150, 80, 60, 55, 55, 55, 55, 55, 25, 60, 55, 55, 90, 110, 150, 55, 55, 55, 75, 55, 55, 120, 100, 90, 110, 100, 55, 80, 90, 80, 75, 55, 55, 60, 90, 90, 55, 110, 60, 60, 55, 70, 70, 55, 55, 60, 70, 55, 55, 130, 55, 120, 90, 40, 65, 55, 50, 55, 85, 75, 55, 60, 55, 250, 70, 50, 55, 150, 55, 55, 100, 60, 55, 55, 55, 55, 55, 55, 80, 75, 80, 55, 55, 80, 100, 55, 55, 60, 70, 55, 80, 55];
const byLevel = balls.slice().sort((a, b) => a.level - b.level || a.npc.localeCompare(b.npc)), byPower = ground.slice().sort((a, b) => strength(a) - strength(b) || CT.indexOf(a) - CT.indexOf(b));
// Les objets en trop gardent leur contenu : on retire ceux des zones les plus basses, un sur deux.
while (byLevel.length > byPower.length) byLevel.splice(Math.floor(byLevel.length / 3) % byLevel.length, 1);
const texts = new Map<string, string>();
byLevel.forEach((b, i) => {
  let t = texts.get(b.file) ?? read(b.file);
  const at = t.indexOf(`"id": "${b.npc}"`) >= 0 ? t.indexOf(`"id": "${b.npc}"`) : t.indexOf(`"id":"${b.npc}"`);
  if (at < 0) fail(`${b.file} : ${b.npc} introuvable.`);
  const rest = t.slice(at).replace(/"find":( ?)"([^"]+)"/, (_, sp, was) => { if (was !== b.item) fail(`${b.npc} : ${was} au lieu de ${b.item}`); return `"find":${sp}"${id(byPower[i])}"`; });
  texts.set(b.file, t.slice(0, at) + rest);
});

fs.writeFileSync('content/items.json', items);
fs.writeFileSync('content/rayons.json', shelves);
fs.writeFileSync('content/interieurs/metropole.json', metro);
fs.writeFileSync('content/trainers.json', JSON.stringify(trainers, null, 1) + '\n');
for (const [f, t] of texts) fs.writeFileSync(f, t);
console.log(`${CT.length} CT : ${Object.keys(GYMS).length} d'arène, ${SHOP.length + STRONG.length} au Grand magasin, ${byLevel.length} au sol.`);
for (const [i, b] of byLevel.entries()) console.log(`  ${b.file.replace('content/maps/', '')} ${b.npc} (N. ${b.level}) : ${b.item} -> ${id(byPower[i])} ${byPower[i]}`);
