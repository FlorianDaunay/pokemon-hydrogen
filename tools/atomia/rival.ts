/**
 * Lio, le rival (lithium, le troisieme element, apres l'hydrogene du joueur et l'helium d'Helia).
 * Six rencontres sur la trame : laboratoire, Lac Central (2 badges), Valence (4), Observatoire (6), Porte de la Ligue (8),
 * puis Bourg Hydrogene apres la Ligue. Son starter bat celui du joueur (src/game/rival.ts).
 * `node tools/atomia/rival.ts`, une seule fois.
 */
import fs from 'node:fs';

const fail = (t: string): never => { console.error(t); process.exit(1); };
const read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f: string, v: unknown) => fs.writeFileSync(f, JSON.stringify(v, null, 1) + '\n');

// Voisin et ami d'enfance du joueur : sportif, presse, sac a dos, casquette a l'envers.
const LOOK = { body: 'homme', size: 'normal', eyes: 'vif', mark: 'joues', hair: 'balayee', back: 'court', hair1: '#d8442f', hair2: '#f08a2c', skin: '#f6c9a0', iris: '#2f8f5b',
  top: 'blouson', top1: '#2f6fd0', top2: '#f2efe6', bottom: 'pantalon', bottom1: '#2b2730', shoes: 'baskets', shoes1: '#f2efe6', badge: 'sac', badge1: '#f0b429', hat: 'casquette', hat1: '#f2efe6', hat2: '#d8442f', neck: 'rien' };

type Mon = { species: string; level: number; moves: string[]; starter?: boolean };
const m = (species: string, level: number): Mon => ({ species, level, moves: [] });
// Place du starter : l'espece ecrite ne sert qu'a l'editeur ; le jeu met celle de Lio.
const starter = (level: number): Mon => ({ species: 'bulbasaur', level, moves: [], starter: true });

interface Meeting { id: string; x: number; y: number; dir: string; sight: boolean; badges: number; when: unknown[]; team: Mon[]; money: number; lines: { intro: string; lose: string; after: string }; win?: unknown[] }
const MEETINGS: Meeting[] = [
  { id: 'rival-1', x: 364, y: 270, dir: 'left', sight: true, badges: 0, when: [], team: [starter(6)], money: 40,
    lines: { intro: '{joueur} ! Toi aussi, Hélia t’a confié un Pokémon ? Moi, j’ai pris celui qui bat le tien. C’est de bonne guerre ! Voyons ce que ça donne !', lose: 'Quoi ? Déjà ? Bon… On était à égalité, en vrai. La prochaine fois, je ne te laisserai pas d’avance.', after: 'Je pars faire le tour d’Atomia. Huit Badges, la Ligue, et peut-être même le titre. Ne traîne pas trop !' },
    win: [{ give: 'potion', count: 3 }, { say: 'Tiens, des Potions. Je ne veux pas gagner contre une équipe fatiguée la prochaine fois.' }] },
  { id: 'rival-2', x: 262, y: 184, dir: 'down', sight: true, badges: 2, when: [], team: [m('tranquill', 25), m('boldore', 25), starter(27)], money: 60,
    lines: { intro: 'Deux Badges, toi aussi ? Tu as vu les types en orange, au bord du lac ? La Team Atomic. Je préfère m’entraîner contre toi que contre eux. En garde !', lose: 'Tu progresses plus vite que moi… C’est vexant.', after: 'Si tu croises la Team Atomic, ne fais pas le héros tout seul. Enfin… pas trop.' } },
  { id: 'rival-3', x: 404, y: 159, dir: 'left', sight: true, badges: 4, when: [], team: [m('unfezant', 35), m('boldore', 35), m('krokorok', 36), starter(38)], money: 80,
    lines: { intro: 'Valence ! Les chercheurs disent que le Cratère de l’Atome s’agite. Avant d’aller voir, un petit combat ? Pour se chauffer.', lose: 'D’accord, d’accord. Tu es fort. Mais j’ai un plan pour la prochaine fois.', after: 'Mon plan, c’est de m’entraîner jour et nuit. C’est un bon plan.' },
    win: [{ give: 'ultraball', count: 3 }, { say: 'Prends ça. J’en ai acheté trop, et elles vont mieux avec ta tenue.' }] },
  { id: 'rival-4', x: 337, y: 142, dir: 'down', sight: true, badges: 6, when: [], team: [m('unfezant', 45), m('gigalith', 45), m('krookodile', 46), m('fraxure', 46), starter(48)], money: 100,
    lines: { intro: 'D’ici, on voit toute la région. Six Badges chacun… La Ligue n’est plus très loin. Montre-moi si tu es prêt !', lose: 'Encore toi devant. Tu sais quoi ? Ça me va. J’ai un rival à la hauteur.', after: 'On se retrouve devant la Ligue. Promis.' } },
  { id: 'rival-5', x: 532, y: 189, dir: 'left', sight: true, badges: 8, when: [], team: [m('unfezant', 57), m('gigalith', 57), m('krookodile', 58), m('chandelure', 58), m('haxorus', 59), starter(61)], money: 120,
    lines: { intro: 'Je t’avais dit que je serais là. Derrière cette porte, la Route Victoire, puis la Ligue. Un seul de nous deux passe en premier !', lose: 'C’est toi qui passes. Va jusqu’au bout, {joueur}. Et deviens Maître. Sinon, c’est moi qui le ferai !', after: 'Allez, file. La Ligue t’attend.' },
    win: [{ give: 'maxrevive', count: 2 }, { give: 'fullrestore', count: 3 }, { say: 'Garde ça pour la Ligue. Si tu perds là-haut, ce sera de ma faute.' }] },
  { id: 'rival-6', x: 322, y: 252, dir: 'down', sight: false, badges: 8, when: [{ flag: 'ligue.victoires' }], team: [m('unfezant', 67), m('gigalith', 67), m('krookodile', 68), m('chandelure', 68), m('haxorus', 69), starter(71)], money: 150,
    lines: { intro: 'Maître d’Atomia… Je l’ai appris à la télé, comme tout le monde ! Moi aussi j’ai continué. Un combat entre nous, comme au début ?', lose: 'Toujours un cran au-dessus. Tant mieux : ça me laisse une raison de continuer.', after: 'Hélia dit qu’il reste plein de Pokémon à découvrir. On fait la course pour le Pokédex ?' } },
];

const chars = read('content/characters.json'), trainers = read('content/trainers.json') as { id: string }[], map = read('content/maps/atomia.json'), VS = 'content/versus.json', vs = fs.readFileSync(VS, 'utf8'), last = '"Gardien du Sanctuaire"]';
if ('lio' in chars || trainers.some(t => t.id === 'rival-1')) fail('Lio existe déjà : le script a déjà tourné ?');

chars.lio = { name: 'Lio', look: LOOK };
for (const [i, r] of MEETINGS.entries()) {
  trainers.push({ id: r.id, name: 'Lio', class: 'Rival', char: 'lio', money: r.money, lines: r.lines, ...r.win ? { win: r.win } : {}, tiers: [{ badges: r.badges, team: r.team }] } as never);
  // Une rencontre apres l'autre ; il s'en va une fois battu.
  const when = { all: [...r.badges ? [{ badges: r.badges }] : [], ...i ? [{ flag: `battu.${MEETINGS[i - 1].id}` }] : [], ...r.when, { not: { flag: `battu.${r.id}` } }] };
  const at = map.npcs.find((n: { x: number; y: number }) => n.x === r.x && n.y === r.y);
  if (at) fail(`${r.id} : case ${r.x},${r.y} déjà prise par ${at.id}.`);
  map.npcs.push({ id: r.id, char: 'lio', dir: r.dir, trainer: r.id, ...r.sight ? { sight: { range: 4 } } : {}, when, x: r.x, y: r.y });
}
if (vs.split(last).length !== 2) fail(`${VS} : fin de la liste des classes introuvable.`);

write('content/characters.json', chars);
write('content/trainers.json', trainers);
write('content/maps/atomia.json', map);
fs.writeFileSync(VS, vs.replace(last, '"Gardien du Sanctuaire", "Rival"]'));
console.log(`Lio est en place : ${MEETINGS.length} rencontres.`);
