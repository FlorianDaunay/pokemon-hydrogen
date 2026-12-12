/**
 * Genere content/maps/arene-cristallin.json : arene Vol et Roche. `node tools/arene-cristallin.ts`.
 * Dessin : o ciel, . roche, : marbre, # muret, = planche (les rochers n'y passent pas), O rocher a pousser. Les enigmes sont verifiees par npm test.
 */
import fs from 'node:fs';
import { saveMap } from './save-map.ts';
import { validateMap, type GameMap, type PropKind } from '../src/world/map.ts';

const PLAN = [
  'ooooooooooooooooooooooo', //  0
  'oooooo:::::::::::oooooo', //  1  champion
  'oooooo:::::::::::oooooo', //  2
  'oooooo:::::::::::oooooo', //  3
  'oooooo:::::::::::oooooo', //  4
  'oooooo:::::::::::oooooo', //  5
  'oooooo:::::::::::::oooo', //  6  depart du vent de retour
  'oooooo:::::::::::oooooo', //  7
  'ooooooooooooooooooooooo', //  8
  'ooooooooooooooooooooooo', //  9
  'ooooooooooooooooooooooo', // 10
  'oooo#####:::#####oooooo', // 11  la bourrasque barre la sortie
  'oooo:::::::::::::oooooo', // 12
  'oooo::::::::::::=oooooo', // 13  planche : jamais enferme la ou le vent depose
  'oooo:::::::::::::=ooooo', // 14  planche : embarquement du retour
  'oooo::::O:::O::::oooooo', // 15
  'oooo:::::::::::::oooooo', // 16
  'oooo:::ooooooo:::oooooo', // 17  arrivees du vent
  'ooooooooooooooooooooooo', // 18
  'ooooooooooooooooooooooo', // 19
  'ooooooooooooooooooooooo', // 20
  'ooooooooooooooooooooooo', // 21
  'ooooooooooooooooooooooo', // 22
  'ooooooooooooooooooooooo', // 23
  'oooo.....ooo.....oooooo', // 24  departs du vent
  'oooo.....ooo.....oooooo', // 25
  'oooo.....ooo.....oooooo', // 26  dresseurs
  'oooo.....ooo.....oooooo', // 27
  'oooo.....ooo.O...oooooo', // 28
  'oooo.....ooo.....oooooo', // 29
  'ooooooooooooooooooooooo', // 30  vide a combler
  'oooo##.#######.##oooooo', // 31
  'oooo.............oooooo', // 32
  'oooo........#....oooooo', // 33
  'oooo....#.O......=.oooo', // 34  planche : arrivee du retour
  'oooo.............oooooo', // 35
  'oooo.............oooooo', // 36
  'oooo.............oooooo', // 37
  'oooooooooo.oooooooooooo', // 38  sortie
  'ooooooooooooooooooooooo', // 39
  'ooooooooooooooooooooooo', // 40
];
const height = PLAN.length, width = PLAN[0].length, each = (f: (c: string) => string) => PLAN.map(r => [...r].map(f).join(''));
const boulders = PLAN.flatMap((r, y) => [...r].flatMap((c, x) => c === 'O' ? [{ x, y }] : []));
const map: GameMap = {
  id: 'arene-cristallin', name: 'Arène du Plateau Cristallin', width, height, arena: 'arene-vol-roche',
  terrain: each(c => 'o='.includes(c) ? c : '.'), heights: each(() => '5'), cover: each(c => c === '#' ? 'b' : '.'),
  biomes: PLAN.map((r, y) => [...r].map(() => y < 20 ? 's' : 'o').join('')), areas: each(() => '.'), areaNames: {}, places: [], props: [],
  spawns: [{ id: 'entree', name: 'Entrée', description: '', x: 10, y: 38, dir: 'up' }], exits: [{ x: 10, y: 38 }], boulders,
  winds: [
    { x: 5, y: 23, dir: 'up', length: 6 }, { x: 15, y: 23, dir: 'up', length: 6 },
    { x: 4, y: 12, dir: 'right', length: 12 }, { x: 10, y: 10, dir: 'up', length: 3 },
    { x: 18, y: 7, dir: 'down', length: 27 },
  ],
  npcs: [
    { id: 'guide', char: 'pl14', x: 12, y: 36, dir: 'left', script: [
      { if: { badge: 'cristallin' }, then: [{ say: 'Tu as dompté la roche et le vent. Bravo, {joueur} !' }], else: [
        { say: 'Ici, les Pokémon sont de type Vol ou Roche. Parfois les deux !' },
        { say: 'Un rocher poussé dans le vide le comble. Sur le passage du vent, il le coupe. Et devant un Dresseur, il te cache.' },
        { say: 'Tu as coincé un rocher ? Ressors et reviens : tout reprend sa place. Les Dresseurs, eux, ne te défient que s’ils te voient.' },
      ] },
    ] },
    { id: 'theo', char: 'pl19', x: 8, y: 26, dir: 'left', trainer: 'cristallin-theo', sight: { range: 4, turns: ['left', 'down'] } },
    { id: 'lise', char: 'pl48', x: 16, y: 26, dir: 'left', trainer: 'cristallin-lise', sight: { range: 4 } },
    { id: 'marius', char: 'pl9', x: 4, y: 14, dir: 'right', trainer: 'cristallin-marius', sight: { range: 6 } },
    { id: 'elia', char: 'pl12', x: 13, y: 6, dir: 'left', trainer: 'cristallin-elia', sight: { range: 3 } },
    { id: 'champion', char: 'template', x: 11, y: 2, dir: 'down', trainer: 'cristallin' },
  ],
};
const errors = validateMap(map, JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>).filter(e => !e.startsWith('PNJ'));
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
saveMap(map);
console.log('content/maps/arene-cristallin.json');
