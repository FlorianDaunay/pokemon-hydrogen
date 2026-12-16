/**
 * Genere les temples sous-marins : content/maps/donjon-<id>.json. `node tools/donjons.ts [id...]`.
 * On y entre par une porte des fonds marins (modeles temple-englouti et arche-abysses), une fois la quete du lieu faite.
 * Une salle pour apprendre la regle sans risque, une grande salle a enigmes avec ses tresors, puis le sanctuaire du legendaire
 * (content/legendes.json). Les regles sont celles des arenes (src/world/puzzle.ts) ; npm test verifie qu'on va au bout et qu'on ressort toujours.
 */
import fs from 'node:fs';
import { saveMap } from './save-map.ts';
import type { Dir } from '../src/game/types.ts';
import { validateMap, type Area, type GameMap, type Npc, type PropKind, type Spot, type Wind } from '../src/world/map.ts';

interface Plan {
  id: string; name: string; arena: string; biome: string; wall: string; rows: string[];
  /** Case du sol par lettre, si ce n'est pas `.`. */
  ground: Record<string, string>;
  /** Tresors, dans l'ordre des T du plan, de haut en bas. */
  loot: string[];
  /** Place du legendaire : le sanctuaire commence devant lui. */
  altar: Spot;
  npcs: Npc[];
  more: (find: (c: string) => Spot[]) => Partial<GameMap>;
}
const one = (s: Spot): Area => ({ ...s, w: 1, h: 1 });
const ARROWS: Record<string, Dir> = { '^': 'up', v: 'down', '<': 'left', '>': 'right' };

/** Courants traces par des fleches : une suite de fleches pareilles, dans leur sens, fait un courant. */
function currents(rows: string[]): Wind[] {
  const out: Wind[] = [], at = (x: number, y: number) => rows[y]?.[x];
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    const dir = ARROWS[c];
    if (!dir) return;
    const back: Record<Dir, [number, number]> = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] }, [bx, by] = back[dir];
    if (at(x + bx, y + by) === c) return;
    let length = 1;
    while (at(x - bx * length, y - by * length) === c) length++;
    out.push({ x, y, dir, length });
  }));
  return out;
}

function build(p: Plan): void {
  const { rows } = p, width = rows[0].length, height = rows.length, each = (f: (c: string, x: number, y: number) => string) => rows.map((r, y) => [...r].map((c, x) => f(c, x, y)).join(''));
  const bad = rows.findIndex(r => r.length !== width);
  if (bad >= 0) throw new Error(`${p.id}, rangée ${bad} : ${rows[bad].length} cases au lieu de ${width}`);
  const find = (c: string): Spot[] => rows.flatMap((r, y) => [...r].flatMap((k, x) => k === c ? [{ x, y }] : []));
  const [door] = find('E'), solid = (x: number, y: number) => (rows[y]?.[x] ?? 'W') === 'W', porch = (x: number, y: number) => x === door.x && y === door.y + 1;
  const loot = find('T');
  if (loot.length !== p.loot.length) throw new Error(`${p.id} : ${loot.length} trésors dans le plan, ${p.loot.length} dans la liste`);
  const id = `donjon-${p.id}`;
  const treasures: Npc[] = loot.map((s, i) => {
    const flag = `objet.${id}.${s.x}-${s.y}`;
    return { id: `objet-${s.x}-${s.y}`, char: 'pl85', ...s, dir: 'down', when: { not: { flag } }, script: [{ set: flag }, { find: p.loot[i] }] };
  });
  const map: GameMap = {
    id, name: p.name, width, height, arena: p.arena,
    terrain: each(c => p.ground[c] ?? (ARROWS[c] ? 'o' : '.')),
    heights: each((c, x, y) => c !== 'W' || porch(x, y) ? '5' : !solid(x, y + 1) ? '7' : '6'),
    biomes: each((c, x, y) => c === 'W' && !porch(x, y) ? p.wall : p.biome), cover: each((c, x, y) => c === 'b' ? 'b' : porch(x, y) ? '#' : '.'), areas: each(() => '.'), areaNames: {}, places: [], props: [],
    spawns: [{ id: 'entree', name: 'Entrée', description: '', ...door, dir: 'up' }, { id: 'sanctuaire', name: 'Sanctuaire', description: '', x: p.altar.x, y: p.altar.y + 2, dir: 'up' }],
    exits: [door], npcs: [...p.npcs, ...treasures], winds: currents(rows), ...p.more(find),
  };
  if (!map.winds!.length) delete map.winds;
  const errors = validateMap(map, JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>).filter(e => !e.startsWith('PNJ'));
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  saveMap(map);
  console.log(`content/maps/${map.id}.json`);
}

const PLANS: Plan[] = [
  // Temple de la Cite Engloutie : une bulle d'air sous le dome, au-dessus de la fosse ou dort Lugia. Son souffle y tourne encore.
  // o fosse, ^ v < > courants (on ne les remonte pas), C colonne, b vasque, T tresor.
  {
    id: 'englouti', name: 'Temple de la Cité Engloutie', arena: 'temple-argent', biome: '9', wall: '8', ground: { o: 'o' }, altar: { x: 10, y: 3 },
    rows: [
      'WWWWWWWWWWWWWWWWWWWWW', //  0
      'WWWWWWWWWWWWWWWWWWWWW', //  1
      'WWWWWC.........CWWWWW', //  2  sanctuaire : Lugia
      'WWWWW...........WWWWW', //  3
      'WWWWW...........WWWWW', //  4
      'WWWWW...........WWWWW', //  5
      'WWWWWC.........CWWWWW', //  6
      'WWWWWWWWWW.WWWWWWWWWW', //  7
      'WWWWWWWWW...WWWWWWWWW', //  8  palier du nord
      'WWT...>>>...>>>....WW', //  9
      'WW....oooovoooo....WW', // 10
      'WW....oooovoooo....WW', // 11
      'WW....>>>>voooo...TWW', // 12
      'WWo^oooooovoooooovoWW', // 13
      'WW...ooo.....oo....WW', // 14  ilot du milieu
      'WW...<<<.....>>....WW', // 15
      'WW...ooo.....oo....WW', // 16
      'WW...oooo^ovooo....WW', // 17
      'WW...oooo^ovooo....WW', // 18
      'WWT..oooo^ovooo....WW', // 19
      'WWovooooo^ovooooovoWW', // 20
      'WWovooooo^ovooooovoWW', // 21
      'WW.................WW', // 22  quai d'arrivee
      'WW.................WW', // 23
      'WWWWWooo^ooovoooWWWWW', // 24  un courant pour monter, un pour redescendre : la regle, sans risque
      'WWWWWooo^ooovoooWWWWW', // 25
      'WWWWWooo^ooovoooWWWWW', // 26
      'WWb...............bWW', // 27  entree
      'WW.................WW', // 28
      'WW.................WW', // 29
      'WW.................WW', // 30
      'WWb...............bWW', // 31
      'WWWWWWWWWWEWWWWWWWWWW', // 32
      'WWWWWWWWWWWWWWWWWWWWW', // 33
      'WWWWWWWWWWWWWWWWWWWWW', // 34
    ],
    loot: ['rarecandy', 'cometshard', 'bigpearl'],
    npcs: [
      { id: 'archeologue', char: 'archeologue-plongee', x: 4, y: 29, dir: 'right', script: [
        { say: 'Une bulle d’air, sous le dôme ! Le temple respire encore, {joueur}.' },
        { say: 'Ce souffle qui tourne au-dessus de la fosse, c’est celui du gardien. Avance dans un courant : il te portera de l’autre côté.' },
        { say: 'Mais un courant ne va que dans un sens. Pour revenir, il faut en trouver un autre.' },
      ] },
    ],
    more: find => ({ decor: find('C').map(s => ({ ...s, tile: 'colonne-nacre', solid: true })) }),
  },
  // Temple des Abysses : une salle noyee dans le noir, ou l'eau monte et descend au son des conques.
  // ~ eau, F dalle flottante (eau haute), S marches noyees (eau basse), V conque, L cristal qui eclaire, T tresor.
  {
    id: 'abysses', name: 'Temple des Abysses', arena: 'temple-abysses', biome: '!', wall: '0', ground: { '~': '~', F: '~', S: '~' }, altar: { x: 11, y: 3 },
    rows: [
      'WWWWWWWWWWWWWWWWWWWWWWW', //  0
      'WWWWWWWWWWWWWWWWWWWWWWW', //  1
      'WWWWWWL.........LWWWWWW', //  2  sanctuaire : Kyogre, la nuit
      'WWWWWW...........WWWWWW', //  3
      'WWWWWW...........WWWWWW', //  4
      'WWWWWW...........WWWWWW', //  5
      'WWWWWWL.........LWWWWWW', //  6
      'WWWWWWWWWWW.WWWWWWWWWWW', //  7
      'WWT..~~~~V....~~~~~~~WW', //  8  parvis
      'WW...FFFF.....~~~~~~~WW', //  9
      'WW...~~~~.....~~~~~~~WW', // 10
      'WW~~~~~~~.....SS...V~WW', // 11  conque de l'est
      'WW.....~~.....SS....~WW', // 12
      'WWT....~~~~~~~~~....~WW', // 13
      'WW~SS~~~~~~~~~~~....~WW', // 14
      'WW~.....~~~~~~~~~FF~~WW', // 15
      'WW~.....~~~~~~~~~FF~~WW', // 16
      'WW~.....FFFFFFFF....~WW', // 17
      'WW~.....FFFFFFFF....~WW', // 18
      'WW~....V~~~~~~~~....~WW', // 19  conque de l'ouest
      'WW~~SS~~~~~~~~~~~~~~~WW', // 20
      'WW~~SS~~~~~~~~~~~~~~~WW', // 21
      'WW~................V~WW', // 22  quai
      'WW~.................~WW', // 23
      'WW~.................~WW', // 24
      'WW~~~~~~~~~SS~~~~~~~~WW', // 25  une conque, des marches : la regle, sans risque
      'WW~~~~~~~~~SS~~~~~~~~WW', // 26
      'WW~~~~~~~~~SS~~~~~~~~WW', // 27
      'WWWL.....V.........LWWW', // 28  entree
      'WWW.................WWW', // 29
      'WWW.................WWW', // 30
      'WWW.................WWW', // 31
      'WWWb...............bWWW', // 32
      'WWWWWWWWWWWEWWWWWWWWWWW', // 33
      'WWWWWWWWWWWWWWWWWWWWWWW', // 34
      'WWWWWWWWWWWWWWWWWWWWWWW', // 35
    ],
    loot: ['starpiece', 'maxrevive'],
    npcs: [
      { id: 'plongeur', char: 'plongeur-abysses', x: 15, y: 30, dir: 'left', script: [
        { say: 'Chut... Tu entends ? L’eau respire, ici.' },
        { say: 'Souffle dans une conque, et toute l’eau du temple monte, ou descend. Eau basse : les vieilles marches sortent de l’eau. Eau haute : les dalles se remettent à flotter.' },
        { say: 'Une conque sonne pour toute la salle. Pense à la marée qu’il te faudra en arrivant de l’autre côté.' },
        { say: 'Et le gardien, au fond... Il ne se montre qu’à la nuit, quand l’Orbe Bleu se met à geler.' },
      ] },
    ],
    more: find => {
      const lights = find('L');
      return {
        tide: { levers: find('V'), rafts: find('F').map(one), banks: find('S').map(one), look: 'temple' },
        decor: [...lights.map(l => ({ ...l, tile: 'cristal-abysses', solid: true })), ...GLYPHS.map(([x, y]) => ({ x, y, tile: 'glyphe-abysses' }))],
        lamps: [...lights.map(l => ({ ...l, r: 70 })), ...GLYPHS.map(([x, y, r]) => ({ x, y, r }))],
      };
    },
  },
];
/** Signes lumineux graves au sol du Temple des Abysses : la seule lumiere des ilots. */
const GLYPHS: [number, number, number][] = [[11, 10, 90], [3, 9, 60], [4, 12, 60], [17, 13, 80], [18, 18, 70], [5, 17, 80], [11, 23, 100], [6, 30, 70], [14, 31, 70], [11, 4, 110]];

const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
for (const p of PLANS) if (!only.length || only.includes(p.id)) build(p);
