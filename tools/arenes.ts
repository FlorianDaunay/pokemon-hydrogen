/**
 * Genere les arenes a mecanismes : content/maps/arene-<ville>.json. `node tools/arenes.ts [ville...]`.
 * Les regles sont dans src/world/puzzle.ts, les dessins dans src/world/tiles.ts. Chaque enigme est verifiee par npm test.
 */
import fs from 'node:fs';
import { saveMap } from './save-map.ts';
import type { Dir } from '../src/game/types.ts';
import { DELTA, validateMap, type Area, type GameMap, type Npc, type PropKind, type Spot } from '../src/world/map.ts';

interface Plan { id: string; town: string; arena: string; biome: string; rows: string[]; /** Case du sol par lettre, si ce n'est pas `.` ; b : petit obstacle. */ ground: Record<string, string>; wall?: string; npcs: Npc[]; more: (find: (c: string) => Spot[]) => Partial<GameMap> }
const one = (s: Spot): Area => ({ ...s, w: 1, h: 1 });

function build(p: Plan): void {
  const { rows } = p, width = rows[0].length, height = rows.length, each = (f: (c: string, x: number, y: number) => string) => rows.map((r, y) => [...r].map((c, x) => f(c, x, y)).join(''));
  const bad = rows.findIndex(r => r.length !== width);
  if (bad >= 0) throw new Error(`${p.id}, rangée ${bad} : ${rows[bad].length} cases au lieu de ${width}`);
  const find = (c: string): Spot[] => rows.flatMap((r, y) => [...r].flatMap((k, x) => k === c ? [{ x, y }] : []));
  const [door] = find('E'), solid = (x: number, y: number) => (rows[y]?.[x] ?? 'W') === 'W';
  // Devant la sortie, la paroi s'abaisse pour laisser voir le paillasson.
  const porch = (x: number, y: number) => !!p.wall && x === door.x && y === door.y + 1;
  const map: GameMap = {
    id: `arene-${p.id}`, name: `Arène ${p.town}`, width, height, arena: p.arena,
    terrain: each(c => p.ground[c] ?? '.'),
    // Paroi haute au fond des salles, basse devant, pour ne cacher personne.
    heights: each((c, x, y) => c !== 'W' || porch(x, y) ? '5' : !solid(x, y + 1) ? '7' : '6'),
    biomes: each((c, x, y) => c === 'W' && !porch(x, y) ? p.wall! : p.biome), cover: each((c, x, y) => c === 'b' ? 'b' : porch(x, y) ? '#' : '.'), areas: each(() => '.'), areaNames: {}, places: [], props: [],
    spawns: [{ id: 'entree', name: 'Entrée', description: '', ...door, dir: 'up' }], exits: [door], npcs: p.npcs, ...p.more(find),
  };
  const errors = validateMap(map, JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>).filter(e => !e.startsWith('PNJ'));
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  saveMap(map);
  console.log(`content/maps/${map.id}.json`);
}
const guide = (badge: string, x: number, y: number, dir: Npc['dir'], win: string, help: string[]): Npc => ({ id: 'guide', char: 'pl14', x, y, dir, script: [{ if: { badge }, then: [{ say: win }], else: help.map(say => ({ say })) }] });

/** Rails entre les plateformes des Monts Metalliques, numerotees de 0 a 11 : « 0>1b » va de 0 vers l'aimant bleu pose sur 1. */
const RAILS = '0>1r 0>3b 1>2r 4>1r 2>5b 3>4r 6>3r 4>5r 4>7r 8>5b 7>6r 6>9r 8>7r 7>10r 11>8r 10>9r 11>10r';
const rail = (s: string): NonNullable<GameMap['lanes']>[number] => {
  const [, a, b, c] = /^(\d+)>(\d+)([rb])$/.exec(s)!, from = +a, d = +b - from, dir: Dir = d === 1 ? 'right' : d === -1 ? 'left' : d > 0 ? 'down' : 'up', [dx, dy] = DELTA[dir];
  return { x: 4 + from % 3 * 6 + dx * 2, y: 11 + Math.floor(from / 3) * 6 + dy * 2, dir, length: 3, pole: c === 'r' ? 'rouge' : 'bleu' };
};

const PLANS: Plan[] = [
  // Station de pompage envahie par une eau toxique. ~ eau, F nenuphar (maree haute), S banc de sel (maree basse), V vanne, % vase, b fut.
  // Une seule vanne a la fois decide de tous les passages : il faut arriver sur chaque quai avec la bonne maree.
  {
    id: 'salins', town: 'des Marais Salins', arena: 'arene-poison-eau', biome: 'P', ground: { '~': '~', F: '~', S: '~' },
    rows: [
      '~~~~~~~~~~~~~~~~~~~~~~~', //  0
      '~~~~~~~~~~~~~~~~~~~~~~~', //  1
      '~~~~~~~b.....b~~~~~~~~~', //  2  Champion
      '~~~~~~~.......~~~~~~~~~', //  3
      '~~~~~~~.......~~~~~~~~~', //  4
      '~~~~~~~.......~~~~~~~~~', //  5
      '~~~~~~~b.....b~~~~~~~~~', //  6
      '~~~~~~~~~SS~~~~~~~~~~~~', //  7
      '~~~~~~~~~SS~~~~~~~~~~~~', //  8
      '~~~~~~~~~SS~~~~~~~~~~~~', //  9
      '~~~~V.......~~b.....~~~', // 10  quai haut, deuxieme quai
      '~~~~.......bFF......~~~', // 11
      '~~~~........FF......~~~', // 12
      '~~~~........~~b.....~~~', // 13
      '~~~~%~~~~~~~~~~~~FF~~~~', // 14  vase : raccourci qui coute des PV
      '~~~~%~~~~~~~~~~~~FF~~~~', // 15
      '~~~~%~~~~~~~~~~~~FF~~~~', // 16
      '~~~~%~~b......SS.....~~', // 17  quai du milieu, quai de l'est
      '~~~~%~~.......SS.....~~', // 18
      '~~~~%~~.......~~.....~~', // 19
      '~~~~%~~......b~~b...V~~', // 20
      '~~~~%~~~~SS~~~~~~~~~~~~', // 21
      '~~~~%~~~~SS~~~~~~~~~~~~', // 22
      '~~~~%~~~~SS~~~~~~~~~~~~', // 23
      '~~~~............~~~~~~~', // 24  entree
      '~~~~..........V.~~~~~~~', // 25
      '~~~~b...........FFF...~', // 26  impasse a maree haute
      '~~~~............FFF...~', // 27
      '~~~~............~~~..b~', // 28
      '~~~~~~~~~~E~~~~~~~~~~~~', // 29
      '~~~~~~~~~~~~~~~~~~~~~~~', // 30
      '~~~~~~~~~~~~~~~~~~~~~~~', // 31
    ],
    npcs: [
      guide('salins', 12, 27, 'left', 'Même la marée t’obéit, {joueur}. Bravo !', [
        'Ici, les Pokémon sont de type Poison ou Eau. Et cette eau-là, personne n’y nage !',
        'Les vannes font tout bouger d’un coup. Eau haute : les nénuphars affleurent. Eau basse : les bancs de sel se découvrent.',
        'Trop pressé ? La vase violette se traverse à pied… mais elle ronge ton équipe à chaque pas.',
      ]),
      { id: 'corail', char: 'pl45', x: 21, y: 26, dir: 'left', trainer: 'salins-corail' },
      { id: 'brume', char: 'ss171', x: 7, y: 18, dir: 'right', trainer: 'salins-brice', sight: { range: 5, turns: ['right', 'down'] } },
      { id: 'iode', char: 'bl79', x: 16, y: 19, dir: 'right', trainer: 'salins-iris', sight: { range: 3 } },
      { id: 'nemo', char: 'pl44', x: 19, y: 10, dir: 'left', trainer: 'salins-ondin', sight: { range: 4 } },
      { id: 'champion', char: 'template', x: 10, y: 3, dir: 'down', trainer: 'salins' },
    ],
    more: find => ({ tide: { levers: find('V'), rafts: find('F').map(one), banks: find('S').map(one) }, toxic: find('%').map(one) }),
  },
  // Serre creusee dans les alluvions. W paroi, b jarre, 1 2 3 parterres, A B C coulees de sable que les racines retiennent.
  {
    id: 'alluvial', town: 'de Port Alluvial', arena: 'arene-sol-plante', biome: 'Y', wall: 'U', ground: {},
    rows: [
      'WWWWWWWWWWWWWWWWWWWWWW', //  0
      'WWWWWWWWWWWWWWWWWWWWWW', //  1
      'WWWWWWWWWWWb.......bWW', //  2  Champion
      'WWWWWWWWWWW.........WW', //  3
      'WWWWWWWWWWW.........WW', //  4
      'WWWWWWWWWWW.........WW', //  5
      'WWWWWWWWWWW.........WW', //  6
      'WWWWWWWWWWWWWWCCWWWWWW', //  7
      'WWWWWWWWWWWWWWCCWWWWWW', //  8
      'WWWWWWWWWWWWWWCCWWWWWW', //  9
      'WW........WW........WW', // 10
      'WW........WW.33b3b3.WW', // 11
      'WW.222b2..BB.333333.WW', // 12
      'WW.22222..BB.333333.WW', // 13
      'WW.22b22..WW.33b333.WW', // 14
      'WW.22222..WW.333333.WW', // 15
      'WWb......bWWb.......WW', // 16
      'WW........WW........WW', // 17
      'WWWWAAWWWWWWWWWWWWWWWW', // 18
      'WWWWAAWWWWWWWWWWWWWWWW', // 19
      'WWWWAAWWWWWWWWWWWWWWWW', // 20
      'WWb...............bWWW', // 21  entree
      'WW.................WWW', // 22
      'WW.......111.......WWW', // 23
      'WW.......1b1.......WWW', // 24
      'WW.......111.......WWW', // 25
      'WWb...............bWWW', // 26
      'WW.................WWW', // 27
      'WWWWWWWWWWEWWWWWWWWWWW', // 28
      'WWWWWWWWWWWWWWWWWWWWWW', // 29
      'WWWWWWWWWWWWWWWWWWWWWW', // 30
    ],
    npcs: [
      guide('alluvial', 12, 26, 'left', 'Tout refleurit sur ton passage, {joueur}. Bravo !', [
        'Ici, les Pokémon sont de type Sol ou Plante. L’un nourrit l’autre !',
        'La terre labourée fleurit sous tes pas. Passe une fois, et une seule, sur chaque case d’un parterre : ses racines retiendront le sable qui coule.',
        'On ne marche pas sur les fleurs ! Si tu sors du parterre avant la fin, ou si tu t’y enfermes, elles fanent et tu recommences.',
      ]),
      { id: 'basile', char: 'pl39', x: 18, y: 22, dir: 'left', trainer: 'alluvial-basile', sight: { range: 5 } },
      { id: 'garance', char: 'pl40', x: 2, y: 11, dir: 'right', trainer: 'alluvial-garance', sight: { range: 6, turns: ['right', 'down'] } },
      { id: 'silas', char: 'pl38', x: 19, y: 17, dir: 'left', trainer: 'alluvial-silas', sight: { range: 6 } },
      { id: 'champion', char: 'template', x: 15, y: 3, dir: 'down', trainer: 'alluvial' },
    ],
    more: find => ({
      beds: ['1', '2', '3'].map(id => ({ id, cells: find(id) })),
      winds: [
        { x: 4, y: 18, dir: 'down', length: 3, until: '1', sand: true }, { x: 5, y: 18, dir: 'down', length: 3, until: '1', sand: true },
        { x: 11, y: 12, dir: 'left', length: 2, until: '2', sand: true }, { x: 11, y: 13, dir: 'left', length: 2, until: '2', sand: true },
        { x: 14, y: 7, dir: 'down', length: 3, until: '3', sand: true }, { x: 15, y: 7, dir: 'down', length: 3, until: '3', sand: true },
      ],
    }),
  },
  // Manoir sans lumiere. o vide, b miroir, M et N dalles du joueur et de son reflet, G grille, L chandelier.
  {
    id: 'gorges', town: 'des Gorges Anciennes', arena: 'arene-spectre-tenebres', biome: 'O', ground: { o: 'o' },
    rows: [
      'ooooooooooooooooooooooo', //  0
      'ooooooooooooooooooooooo', //  1
      'oooooooL.......Looooooo', //  2  Champion
      'ooooooo.........ooooooo', //  3
      'ooooooo.........ooooooo', //  4
      'ooooooo.........ooooooo', //  5
      'oooooooL.........oooooo', //  6
      'ooooooooooooooo..oooooo', //  7
      'ooooooooooooooo..oooooo', //  8
      'ooooooob.N....o..oooooo', //  9  reflet inverse de haut en bas
      'ooooooo.......o..oooooo', // 10
      'ooooooo......bo..oooooo', // 11
      'ooooooo.bb....o..oooooo', // 12
      'ooooooooooooooo..oooooo', // 13
      'ooooooobb.....o..oooooo', // 14
      'ooooooo.......G..oooooo', // 15
      'ooooooobM.....o..oooooo', // 16
      'ooooooo..b....ooooooooo', // 17
      'oooooooooo.oooooooooooo', // 18
      'ooooo...........ooooooo', // 19  galerie
      'oooooL..........Loooooo', // 20
      'ooooooooGoooooooooooooo', // 21
      'ooooooo...o.N.ooooooooo', // 22  reflet inverse de gauche a droite
      'ooooooo.M.o...ooooooooo', // 23
      'ooooooo...ob..ooooooooo', // 24
      'ooooooo.b.o...ooooooooo', // 25
      'ooooooo...ob..ooooooooo', // 26
      'oooooooo.oooooooooooooo', // 27
      'ooooo.............ooooo', // 28  entree
      'ooooo.............ooooo', // 29
      'ooooo.............ooooo', // 30
      'oooooL...........Looooo', // 31
      'oooooooooooEooooooooooo', // 32
      'ooooooooooooooooooooooo', // 33
      'ooooooooooooooooooooooo', // 34
    ],
    npcs: [
      guide('gorges', 13, 30, 'left', 'Ton reflet a l’air fier de toi, {joueur}. Bravo !', [
        'Ici, les Pokémon sont de type Spectre ou Ténèbres. Garde ta lanterne près de toi.',
        'Au-delà du vide, ton reflet t’attend. Il refait tous tes pas, mais à l’envers. Un miroir le bloque ? Toi, tu continues d’avancer.',
        'La grille se lève quand tu es sur la lune pendant que ton reflet est sur l’œil. Pour tout reprendre, sors de la salle et reviens.',
      ]),
      { id: 'vesper', char: 'ss171', x: 5, y: 30, dir: 'right', trainer: 'gorges-vesper', sight: { range: 5 } },
      { id: 'edwige', char: 'ss83', x: 12, y: 20, dir: 'left', trainer: 'gorges-edwige', sight: { range: 5, turns: ['left', 'up'] } },
      { id: 'morgane', char: 'ss180', x: 16, y: 8, dir: 'down', trainer: 'gorges-morgane', sight: { range: 4, turns: ['left', 'down'] } },
      { id: 'champion', char: 'template', x: 11, y: 3, dir: 'down', trainer: 'gorges' },
    ],
    more: find => {
      const [up, down] = find('G'), [itsUp, itsDown] = find('N'), [mineUp, mineDown] = find('M'), lights = find('L');
      return {
        twins: [
          { id: 'rez', zone: { x: 7, y: 22, w: 3, h: 5 }, x: 12, y: 26, flip: 'x', mine: mineDown, its: itsDown },
          { id: 'etage', zone: { x: 7, y: 14, w: 7, h: 4 }, x: 10, y: 9, flip: 'y', mine: mineUp, its: itsUp },
        ],
        gates: [{ ...down, id: 'rez' }, { ...up, id: 'etage' }], decor: lights.map(l => ({ ...l, tile: 'cierge', solid: true })),
        lamps: [...lights.map(l => ({ ...l, r: 62 })), { x: 10, y: 24, r: 84 }, { x: 10, y: 13, r: 104 }],
      };
    },
  },
  // Dojo. s cloison de papier (trois pas d'elan), B mur de briques (cinq pas), e empreintes au sol, b mannequin.
  {
    id: 'calcaires', town: 'des Collines Calcaires', arena: 'arene-normal-combat', biome: '2', wall: '1', ground: {},
    rows: [
      'WWWWWWWWWWWWWWWWW', //  0
      'WWWWWWWWWWWWWWWWW', //  1
      'WWWb.........bWWW', //  2  Champion
      'WWW...........WWW', //  3
      'WWW...........WWW', //  4
      'WWW...........WWW', //  5
      'WWWb.........bWWW', //  6
      'WWWWWWWWWWWWBWWWW', //  7
      'WWW.....b.....WWW', //  8  grande salle
      'WWW.....s.s...WWW', //  9
      'WWW...s..s.bs.WWW', // 10
      'WWW..s.....s..WWW', // 11
      'WWW.b.b.bsb...WWW', // 12
      'WWWb..bb...b..WWW', // 13
      'WWW........b..WWW', // 14
      'WWW...b...s...WWW', // 15
      'WWWWWWWW.WWWWWWWW', // 16
      'WWW...........WWW', // 17  galerie
      'WWW...........WWW', // 18
      'WWW...........WWW', // 19
      'WWWWWWWWWWWBWWWWW', // 20
      'WWW..b...sbs..WWW', // 21  salle des cloisons
      'WWW.b....b....WWW', // 22
      'WWW.....s.b...WWW', // 23
      'WWW....b......WWW', // 24
      'WWWbs.b.s..sb.WWW', // 25
      'WWWs.......s..WWW', // 26
      'WWW......b...sWWW', // 27
      'WWW.........bbWWW', // 28
      'WWWWWWWW.WWWWWWWW', // 29
      'WWW...........WWW', // 30  antichambre
      'WWW...........WWW', // 31
      'WWWWsWWWWWWWWWWWW', // 32
      'WWWWeWWWWWWWWWWWW', // 33  couloir d'elan : la regle, sans risque
      'WWWWeWWWWWWWWWWWW', // 34
      'WWWWeWWWWWWWWWWWW', // 35
      'WWWWeWWWWWWWWWWWW', // 36
      'WW............bWW', // 37  entree
      'WW.............WW', // 38
      'WW.............WW', // 39
      'WW.............WW', // 40
      'WWb...........bWW', // 41
      'WWWWWWWWEWWWWWWWW', // 42
      'WWWWWWWWWWWWWWWWW', // 43
      'WWWWWWWWWWWWWWWWW', // 44
    ],
    npcs: [
      guide('calcaires', 6, 38, 'left', 'Même les murs s’écartent devant toi, {joueur}. Bravo !', [
        'Ici, les Pokémon sont de type Normal ou Combat. Et les portes, on ne les ouvre pas : on les enfonce !',
        'Trois pas en ligne droite, et tu traverses une cloison de papier. Suis les empreintes, à gauche, pour essayer.',
        'Contre un mur de briques, il faut cinq pas d’élan. Tourner ou s’arrêter contre un mannequin, et tout est à refaire.',
      ]),
      { id: 'marcel', char: 'bl30', x: 14, y: 39, dir: 'left', trainer: 'calcaires-marcel', sight: { range: 4 } },
      { id: 'judith', char: 'bl36', x: 13, y: 31, dir: 'left', trainer: 'calcaires-judith', sight: { range: 4 } },
      { id: 'anton', char: 'ss140', x: 3, y: 18, dir: 'right', trainer: 'calcaires-anton', sight: { range: 5, turns: ['right', 'up'] } },
      { id: 'champion', char: 'template', x: 8, y: 3, dir: 'down', trainer: 'calcaires' },
    ],
    more: find => ({ screens: [...find('s').map(s => ({ ...s, run: 3 })), ...find('B').map(s => ({ ...s, run: 5 }))], decor: find('e').map(s => ({ ...s, tile: 'empreinte' })) }),
  },
  // Centrale batie sur la lave. g generateur, / et \ bobines, k foyer, 1 2 3 grilles ; un foyer allume ouvre la grille de sa salle.
  {
    id: 'alcalins', town: 'des Sources d’Alkali', arena: 'arene-feu-electrik', biome: '4', wall: '3', ground: { l: 'l' },
    rows: [
      'WWWWWWWWWWWWWWWWW', //  0
      'WWWWWWWWWWWWWWWWW', //  1
      'WWWb.........bWWW', //  2  Champion
      'WWW...........WWW', //  3
      'WWW...........WWW', //  4
      'WWW...........WWW', //  5
      'WWWb.........bWWW', //  6
      'WWWWW3WWWWWWWWWWW', //  7
      'WWW.l..l......WWW', //  8  quatre bobines
      'WWW.......l.b.WWW', //  9
      'WWW...bl./...kWWW', // 10
      'WWW..b../....bWWW', // 11
      'WWWg...\\......WWW', // 12
      'WWW..l.l......WWW', // 13
      'WWW..l........WWW', // 14
      'WWW..../.\\...lWWW', // 15
      'WWWWWWWW.WWWWWWWW', // 16
      'WWW...........WWW', // 17  galerie
      'WWW...........WWW', // 18
      'WWW...........WWW', // 19
      'WWWWWWWWWWWW2WWWW', // 20
      'WWWb.b.....b..WWW', // 21  cinq bobines
      'WWW........\\.kWWW', // 22
      'WWWg.......\\..WWW', // 23
      'WWWl.....l....WWW', // 24
      'WWWl.......\\..WWW', // 25
      'WWW./...ll...lWWW', // 26
      'WWW.....\\.b...WWW', // 27
      'WWW..ll.......WWW', // 28
      'WWWWWWWW.WWWWWWWW', // 29
      'WWW...........WWW', // 30  antichambre
      'WWW...........WWW', // 31
      'WWWWWWWWWWWWW1WWW', // 32
      'WWWllllk......WWW', // 33  une seule bobine : la regle, sans risque
      'WWWllll.......WWW', // 34
      'WWWg...\\......WWW', // 35
      'WWW...........WWW', // 36
      'WWWb.........bWWW', // 37
      'WWWWWWWW.WWWWWWWW', // 38
      'WWb...........bWW', // 39  entree
      'WW.............WW', // 40
      'WW.............WW', // 41
      'WW.............WW', // 42
      'WWb...........bWW', // 43
      'WWWWWWWWEWWWWWWWW', // 44
      'WWWWWWWWWWWWWWWWW', // 45
      'WWWWWWWWWWWWWWWWW', // 46
    ],
    npcs: [
      guide('alcalins', 6, 40, 'right', 'Quel courant entre nous, {joueur} ! Bravo !', [
        'Ici, les Pokémon sont de type Feu ou Électrik. Ça chauffe, et ça saute !',
        'Tourne une bobine, et l’arc électrique change de route. Conduis-le jusqu’au foyer : le feu prend, et la grille s’ouvre.',
        'L’arc te barre aussi le passage. Une fois le foyer allumé, il le reste : tu peux tourner les bobines pour te frayer un chemin.',
      ]),
      { id: 'enzo', char: 'bl43', x: 14, y: 42, dir: 'left', trainer: 'alcalins-enzo', sight: { range: 4 } },
      { id: 'ambre', char: 'bl79', x: 3, y: 30, dir: 'right', trainer: 'alcalins-ambre', sight: { range: 4 } },
      { id: 'firmin', char: 'pl38', x: 3, y: 18, dir: 'right', trainer: 'alcalins-firmin', sight: { range: 4, turns: ['right', 'down'] } },
      { id: 'champion', char: 'template', x: 8, y: 3, dir: 'down', trainer: 'alcalins' },
    ],
    more: find => {
      const sinks = find('k'), tilt = (c: '/' | '\\') => find(c).map(s => ({ ...s, tilt: c }));
      return { arcs: find('g').map(s => ({ ...s, dir: 'right' })), coils: [...tilt('/'), ...tilt('\\')], sinks: ['3', '2', '1'].map((id, i) => ({ ...sinks[i], id })), gates: ['1', '2', '3'].map(id => ({ ...find(id)[0], id })) };
    },
  },
  // Plateformes au-dessus de l'ether. X Y Z K portails, par paires ; les rails sont decrits dans RAILS.
  {
    id: 'metallique', town: 'des Monts Métalliques', arena: 'arene-acier-psy', biome: '5', ground: { o: 'o' },
    rows: [
      'ooooooooooooooooooooo', //  0
      'ooooooooooooooooooooo', //  1
      'ooooob.........booooo', //  2  Champion
      'ooooo...........ooooo', //  3
      'ooooo...........ooooo', //  4
      'ooooo...........ooooo', //  5
      'ooooob.........booooo', //  6
      'oooooooooo.oooooooooo', //  7
      'oooooooooo.oooooooooo', //  8
      'oooooooooo.oooooooooo', //  9
      'oooX..ooo...ooo..Xooo', // 10  plateformes 0 1 2
      'ooo...ooo...ooo...ooo', // 11
      'ooob..ooo...ooo..booo', // 12
      'ooooooooooooooooooooo', // 13
      'ooooooooooooooooooooo', // 14
      'ooooooooooooooooooooo', // 15
      'ooob..ooo...ooo..booo', // 16  3 4 5
      'ooo...ooo...ooo...ooo', // 17
      'ooo...ooob..ooo...ooo', // 18
      'ooooooooooooooooooooo', // 19
      'ooooooooooooooooooooo', // 20
      'ooooooooooooooooooooo', // 21
      'ooob..ooo...ooo..booo', // 22  6 7 8
      'ooo...ooo...ooo...ooo', // 23
      'oooY..ooo...ooo..Zooo', // 24
      'ooooooooooooooooooooo', // 25
      'ooooooooooooooooooooo', // 26
      'ooooooooooooooooooooo', // 27
      'oooY..ooo...ooo..Zooo', // 28  9 10 11
      'ooo...ooo...ooo...ooo', // 29
      'ooob..ooo...ooo..booo', // 30
      'ooooooooooooooooooooo', // 31
      'ooooooooooooooooooooo', // 32
      'ooooooooooooooooooooo', // 33
      'oooooob.......boooooo', // 34  un rail, un portail : la regle, sans risque
      'oooooo.K.....K.oooooo', // 35
      'oooooo.........oooooo', // 36
      'oooooob.......boooooo', // 37
      'ooooooooooooooooooooo', // 38
      'ooooooooooooooooooooo', // 39
      'ooooooooooooooooooooo', // 40
      'oooob...........boooo', // 41  entree
      'oooo.............oooo', // 42
      'oooo.............oooo', // 43
      'oooo.............oooo', // 44
      'oooob...........boooo', // 45
      'ooooooooooEoooooooooo', // 46
      'ooooooooooooooooooooo', // 47
      'ooooooooooooooooooooo', // 48
    ],
    npcs: [
      guide('metallique', 7, 43, 'right', 'Irrésistible, {joueur}. Littéralement ! Bravo !', [
        'Ici, les Pokémon sont de type Acier ou Psy. Et toi, en entrant, tu es devenu un aimant. Un aimant rouge !',
        'Les couleurs contraires s’attirent : rouge, tu files vers les aimants bleus. Les mêmes se repoussent : un aimant rouge te renvoie au loin.',
        'Chaque portail te mène à son jumeau, et te fait changer de couleur. Regarde les filets de lumière sur les rails : ils vont là où tu irais.',
      ]),
      { id: 'alma', char: 'ss83', x: 16, y: 42, dir: 'left', trainer: 'metallique-alma', sight: { range: 4 } },
      { id: 'boris', char: 'pl38', x: 11, y: 18, dir: 'left', trainer: 'metallique-boris', sight: { range: 2, turns: ['left', 'up'] } },
      { id: 'orion', char: 'bl35', x: 6, y: 36, dir: 'right', trainer: 'metallique-orion', sight: { range: 3 } },
      { id: 'champion', char: 'template', x: 10, y: 3, dir: 'down', trainer: 'metallique' },
    ],
    more: find => ({ lanes: [{ x: 10, y: 40, dir: 'up', length: 3, pole: 'bleu' }, { x: 10, y: 33, dir: 'up', length: 3, pole: 'rouge' }, ...RAILS.split(' ').map(rail)], portals: ['X', 'Y', 'Z', 'K'].map(c => find(c) as [Spot, Spot]) }),
  },
  // Iles de glace dans le ciel polaire. i glace, D dragon de pierre ; partout ailleurs, la neige arrete les glissades.
  {
    id: 'aurore', town: 'des Cimes d’Aurore', arena: 'arene-glace-dragon', biome: '7', ground: { o: 'o' },
    rows: [
      'ooooooooooooooooooo', //  0
      'ooooooooooooooooooo', //  1
      'oooob.........boooo', //  2  Champion
      'oooo...........oooo', //  3
      'oooo...........oooo', //  4
      'oooo...........oooo', //  5
      'oooob.........boooo', //  6
      'oooooooo.oooooooooo', //  7
      'oooooooo.oooooooooo', //  8
      'ooooiibiiiiiiiDoooo', //  9  seconde patinoire
      'ooooiiiiiiiiiiioooo', // 10
      'ooooiiibiiiibiioooo', // 11
      'ooooiiiiiiiiiiioooo', // 12
      'oooobiiiiiiiiiioooo', // 13
      'oooobiiiiiiiiiioooo', // 14
      'ooooiiiDiiibiiboooo', // 15
      'ooooiiiiiiiiiiioooo', // 16
      'ooooiiiiiiiiibioooo', // 17
      'ooooooooo.ooooooooo', // 18
      'ooooooooo.ooooooooo', // 19
      'ooooo.........ooooo', // 20  ile du milieu
      'ooooo.........ooooo', // 21
      'ooooo.........ooooo', // 22
      'ooooooooooooo.ooooo', // 23
      'ooooooooooooo.ooooo', // 24
      'ooooiiiiiiiiiiioooo', // 25  premiere patinoire
      'oooobiiiiiibiiioooo', // 26
      'ooooiiiibiiiiiioooo', // 27
      'ooooDiiiDiiiiiioooo', // 28
      'ooooiibiiiiiiiioooo', // 29
      'ooooiiiiiibiiiioooo', // 30
      'ooooiibiiiiiiiioooo', // 31
      'ooooiiiiiiiiibioooo', // 32
      'ooooibiiiiiiiiioooo', // 33
      'ooooooooo.ooooooooo', // 34
      'ooooooooo.ooooooooo', // 35
      'ooooo.........ooooo', // 36  ile
      'ooooo.........ooooo', // 37
      'ooooo.........ooooo', // 38
      'ooooooooooo.ooooooo', // 39
      'ooooooooooo.ooooooo', // 40
      'ooooooiiiiiiioooooo', // 41  un seul dragon : la regle, sans risque
      'ooooooiiiiiiioooooo', // 42
      'ooooooiiiiiiioooooo', // 43
      'ooooooiiiiiiioooooo', // 44
      'ooooooiiiiiDioooooo', // 45
      'ooooooooo.ooooooooo', // 46
      'ooooooooo.ooooooooo', // 47
      'oooob.........boooo', // 48  entree
      'oooo...........oooo', // 49
      'oooo...........oooo', // 50
      'oooo...........oooo', // 51
      'oooob.........boooo', // 52
      'oooooooooEooooooooo', // 53
      'ooooooooooooooooooo', // 54
      'ooooooooooooooooooo', // 55
    ],
    npcs: [
      guide('aurore', 6, 50, 'right', 'Quelle glisse, {joueur} ! Les dragons en restent de marbre. Bravo !', [
        'Ici, les Pokémon sont de type Glace ou Dragon. Couvre-toi bien !',
        'Sur la glace, tu glisses jusqu’au premier obstacle. Mais là où souffle un dragon de pierre, elle fond : tu t’y arrêtes.',
        'Touche un dragon pour le faire regarder ailleurs. Son souffle porte à cinq cases.',
      ]),
      { id: 'astrid', char: 'pl31', x: 13, y: 50, dir: 'left', trainer: 'aurore-astrid', sight: { range: 3 } },
      { id: 'soren', char: 'pl30', x: 5, y: 37, dir: 'right', trainer: 'aurore-soren', sight: { range: 3 } },
      { id: 'freya', char: 'bl36', x: 5, y: 21, dir: 'right', trainer: 'aurore-freya', sight: { range: 5, turns: ['right', 'up'] } },
      { id: 'champion', char: 'template', x: 9, y: 3, dir: 'down', trainer: 'aurore' },
    ],
    more: find => {
      const turns: Dir[][] = [['left', 'down'], ['left', 'right'], ['left', 'right'], ['up', 'right'], ['left', 'up']];
      return { ice: [{ x: 4, y: 9, w: 11, h: 9 }, { x: 4, y: 25, w: 11, h: 9 }, { x: 6, y: 41, w: 7, h: 5 }], dragons: find('D').map((s, i) => ({ ...s, dirs: turns[i] })) };
    },
  },
];
const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
for (const p of PLANS) if (!only.length || only.includes(p.id)) build(p);
