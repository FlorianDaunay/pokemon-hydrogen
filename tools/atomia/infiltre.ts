/** Infiltrer la Team Atomic (tache 036) : `node tools/atomia/infiltre.ts`. Deja lance, une seule fois. */
import fs from 'node:fs';
import { Carver } from './carve.ts';
import type { Command, Condition, Trainer } from '../../src/game/types.ts';

const a = new Carver('atomia');
if (a.map.npcs.some(n => n.id === 'atomic-masque')) throw new Error('Script deja lance');
const say = (...t: string[]): Command[] => t.map(x => ({ say: x }));
const when = (c: Condition, then: Command[], other: Command[] = []): Command => ({ if: c, then, else: other });
const has = (flag: string, min = 1): Condition => ({ flag, min });
const not = (c: Condition): Condition => ({ not: c });

// --- Le Masque : recrutement, comptoir, missions ---
const finale: Command[] = [
  ...say('Tu as gagné ta place. Alors je te dois la vérité.', 'Je m’appelle Silas. J’étais ingénieur à Isotopia, la nuit où tout s’est éteint.',
    'Le réacteur d’Irida coûte une fortune. C’est la Crique qui le paie : capteurs volés, Pokémon revendus. Elle croit que l’argent vient de donateurs.',
    'Elle veut que plus personne n’ait froid. Moi, je veux qu’elle y arrive. Peu importe comment.'),
  when(has('atomic.releve', 2), [
    ...say('Et toi... Le relevé que tu m’as rapporté était faux. Je l’ai su au premier chiffre.', 'Tu n’as jamais été des nôtres. Montre-moi au moins que tu te bats comme nous.'),
    { battle: 'atomic-masque', win: say('...Bon. Tu as gagné. Et maintenant ?') },
  ]),
  { ask: 'Que fais-tu du réseau de la Crique ?', options: [
    { text: 'Le garder', then: [...say('Lieutenant {joueur}. Ça sonne bien, non ?', 'Les commandes te paieront moitié plus. Et pas un mot à Irida.'), { set: 'atomic.rang', value: 3 }, { set: 'atomic.fin', value: 1 }] },
    { text: 'Livrer Silas à la police', then: [...say('Je m’en doutais. Les vrais, on les reconnaît à ce qu’ils regardent. Toi, tu regardais les caisses.', 'Je ne fuirai pas. Dis-leur que les Pokémon sont à l’entrepôt de Métropole. Tous. Ils rentreront chez eux.'),
      { set: 'atomic.rang', value: 3 }, { set: 'atomic.fin', value: 2 }, ...say('La police démantèle le réseau de la Crique. Elle te verse une prime.'), { money: 15000 }] },
  ] },
];
const mission: Command = when(has('atomic.fin'), say('Le réseau tourne tout seul, grâce à toi. Profite.'), [
  when(has('atomic.rang', 2), [when(not(has('atomic.points', 60)), say('Lieutenant ? Il te faut 60 points de confiance. Tu en as {points}.'), finale)], [
    when(has('atomic.rang'), [
      when(not(has('atomic.points', 30)), say('Capitaine ? Il te faut 30 points de confiance. Tu en as {points}.'), [
        when(has('battu.atomic-vesna'), [...say('Vesna a perdu. Le poste est à toi, Capitaine {joueur}.', 'Un Capitaine touche un quart de plus sur chaque revente.'), { set: 'atomic.rang', value: 2 }], [
          when(has('atomic.mission', 2), say('Vesna t’attend derrière les tentes. Un seul poste de Capitaine, deux candidats.'),
            [...say('Un poste de Capitaine se libère. Vesna le veut aussi. Elle est derrière les tentes.', 'Chez nous, on ne vote pas. On se bat.'), { set: 'atomic.mission', value: 2 }]),
        ]),
      ]),
    ], [
      when(not(has('atomic.points', 10)), say('Une mission ? Gagne d’abord ma confiance : 10 points. Tu en as {points}.'), [
        when(has('atomic.releve'), [...say('Le relevé ! Voyons voir...', 'Parfait. Bienvenue chez les Sbires, {joueur}. Le marché noir t’est ouvert.'), { set: 'atomic.rang', value: 1 }], [
          when(has('atomic.mission'), say('Le relevé du Cratère. Au laboratoire d’Atome-Sud. J’attends.'),
            [...say('La professeure d’Atome-Sud a gardé un relevé du Cratère. La boss le veut.', 'Rapporte-le-moi. Discrètement. Elle t’aime bien, profites-en.'), { set: 'atomic.mission' }]),
        ]),
      ]),
    ]),
  ]),
]);
const masque: Command[] = [when(has('atomic.recrue'), [
  ...say('{rang} {joueur}. Confiance : {points} points.'),
  { ask: 'Qu’est-ce qui t’amène ?', options: [
    { text: 'Les commandes du jour', then: [{ order: true }] },
    { text: 'Revendre un Pokémon', then: [{ sell: true }] },
    { text: 'Le marché noir', then: [when(has('atomic.rang'), [{ shop: 'atomic' }], say('Le marché noir, c’est pour les Sbires. Toi, tu es une Recrue.'))] },
    { text: 'Une mission', then: [mission] },
    { text: 'Rien', then: say('Pas un mot à la police.') },
  ] },
], [when(has('reaction.fin'), [
  ...say('Toi. Tu as tenu tête à une lieutenante au Lac Central. Ça se remarque.', 'La Team Atomic paie bien ceux qui savent dresser. Des commandes, de la revente. Rien de sale. Enfin, rien de très sale.'),
  { ask: 'Tu rejoins la Team Atomic ?', options: [
    { text: 'Accepter, pour les espionner', then: [...say('Bienvenue, Recrue. Ici, on m’appelle le Masque.', 'Reviens quand tu veux : commandes du jour, revente. La confiance se gagne en points, et les missions avec.'), { set: 'atomic.recrue' }, { quest: 'infiltre' }] },
    { text: 'Refuser', then: say('Personne ne refuse deux fois. Réfléchis.') },
  ] },
], say('Circule. Ici, il n’y a que des caisses de poisson.'))])];

const spot = (x: number, y: number) => { const p = a.nearest(x, y, (u, v) => a.reached(u, v), 8); if (!p) throw new Error(`pas de place vers ${x},${y}`); return p; };
const [mx, my] = spot(438, 293);
a.npc({ id: 'atomic-masque', char: 'atomic-capitaine-h', x: mx, y: my, dir: 'down', when: not(has('atomic.fin', 2)), script: masque });
const [vx, vy] = spot(446, 292);
a.npc({ id: 'atomic-vesna', char: 'atomic-sbire-f', x: vx, y: vy, dir: 'left', trainer: 'atomic-vesna', when: has('atomic.mission', 2) });

// --- La professeure : le releve ---
const prof = a.map.npcs.find(n => n.id === 'professeure')!;
prof.script = [when({ all: [has('atomic.mission'), not(has('atomic.releve'))] }, [
  ...say('Tu as l’air nerveux, {joueur}. Tu cherches quelque chose ?'),
  { ask: 'Le relevé du Cratère est posé sur son bureau.', options: [
    { text: 'Tout lui avouer', then: [...say('La Team Atomic t’a recruté ? Alors joue le jeu jusqu’au bout.', 'Prends ce relevé-ci. Les chiffres sont faux, mais crédibles. Et reviens me raconter ce que tu vois là-bas.'), { set: 'atomic.releve', value: 2 }] },
    { text: 'Le prendre en douce', then: [...say('Tu glisses le relevé dans ton sac pendant qu’elle a le dos tourné.'), { set: 'atomic.releve' }] },
  ] },
], [when({ all: [has('atomic.releve'), not(has('atomic.releve', 2)), not(has('atomic.prof'))] }, [...say('Bizarre, il me manque un relevé du Cratère. Je deviens distraite.'), { set: 'atomic.prof' }], prof.script!)])];

a.save('La Team Atomic recrute à la Crique.');
if (process.argv.includes('--essai')) process.exit(0);

// --- Contenu hors de la carte ---
const team = (badges: number, ...list: [string, number][]) => ({ badges, team: list.map(([species, level]) => ({ species, level, moves: [] })) });
const trainers = JSON.parse(fs.readFileSync('content/trainers.json', 'utf8')) as Trainer[];
trainers.push({
  id: 'atomic-vesna', name: 'Vesna', class: 'Sbire Atomic', char: 'atomic-sbire-f', money: 50,
  lines: { intro: 'Capitaine, c’est moi. Ça fait deux ans que je porte des caisses pour ce poste.', lose: 'Deux ans... Et toi, tu arrives, et tu gagnes.', after: 'Prends-le, ton poste. Mais méfie-toi du Masque : il ne fait confiance à personne. Surtout pas à ceux qui gagnent.' },
  tiers: [team(0, ['poochyena', 14], ['koffing', 15], ['zubat', 15]), team(2, ['mightyena', 22], ['koffing', 22], ['golbat', 23]), team(4, ['mightyena', 32], ['weezing', 32], ['golbat', 33], ['sneasel', 33]),
    team(6, ['mightyena', 44], ['weezing', 44], ['crobat', 45], ['weavile', 46]), team(8, ['mightyena', 54], ['weezing', 54], ['crobat', 55], ['weavile', 56], ['honchkrow', 56])],
} as Trainer, {
  id: 'atomic-masque', name: 'Silas', class: 'Le Masque', char: 'atomic-capitaine-h', money: 100,
  lines: { intro: 'Montre-moi qui tu es vraiment.', lose: 'Isotopia aussi, on croyait qu’elle tiendrait.', after: 'Décide, maintenant. Moi, j’ai fini de décider pour les autres.' },
  tiers: [team(0, ['houndour', 20], ['murkrow', 20], ['sableye', 21]), team(4, ['houndoom', 38], ['honchkrow', 38], ['sableye', 38], ['drapion', 40]),
    team(6, ['houndoom', 48], ['honchkrow', 48], ['sableye', 48], ['drapion', 49], ['bisharp', 50]), team(8, ['houndoom', 58], ['honchkrow', 58], ['sableye', 58], ['drapion', 59], ['bisharp', 60], ['absol', 60])],
} as Trainer);
fs.writeFileSync('content/trainers.json', JSON.stringify(trainers, null, 1) + '\n');

const quest = `  {
    "id": "infiltre",
    "title": "Dans la gueule du loup",
    "steps": [
      {"text":"Gagner la confiance du Masque, à la Crique des Contrebandiers : livrer ses commandes du jour ou lui revendre des Pokémon (10 points).","hint":"Gagne 10 points de confiance auprès du Masque","done":{"flag":"atomic.points","min":10}},
      {"text":"Mission du Masque : rapporter le relevé du Cratère de la professeure d’Atome-Sud. Le voler, ou tout lui avouer.","done":{"flag":"atomic.rang"}},
      {"text":"Atteindre 30 points, puis battre Vesna pour le poste de Capitaine.","done":{"flag":"atomic.rang","min":2}},
      {"text":"Atteindre 60 points : le Masque veut te parler seul à seul.","done":{"flag":"atomic.points","min":60}},
      {"text":"Décider du sort du réseau de la Crique.","done":{"flag":"atomic.fin"}}
    ]
  }
]`;
const qs = fs.readFileSync('content/quests.json', 'utf8');
fs.writeFileSync('content/quests.json', qs.replace(/\n  }\n\]\s*$/, `\n  },\n${quest}\n`));

const shelves = fs.readFileSync('content/rayons.json', 'utf8');
fs.writeFileSync('content/rayons.json', shelves.replace(/\n}\s*$/, `,\n  "atomic": {"name":"Marché noir de la Crique","items":["rarecandy","luckyegg","amuletcoin","choiceband","choicespecs","choicescarf","leftovers","focussash","assaultvest","lifeorb"]}\n}\n`));

// Irida reconnait la recrue du Masque.
const qg = fs.readFileSync('content/interieurs/qg.json', 'utf8'), meet = '{"say":"Dix ans que je n’avais pas vu quelqu’un arriver ici sans y être obligé."}';
if (qg.split(meet).length !== 2) throw new Error('Irida introuvable');
fs.writeFileSync('content/interieurs/qg.json', qg.replace(meet, `{"if":{"flag":"atomic.recrue"},"then":[{"say":"Je connais ton visage. Une recrue du Masque, à ce qu’on m’a dit. Il croit que je ne sais pas d’où vient son argent."}]},${meet}`));
console.log(`Masque en ${mx},${my}, Vesna en ${vx},${vy}.`);
