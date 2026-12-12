/**
 * Genere content/maps/centre.json et boutique.json depuis Platine : `node tools/interiors.ts`.
 * Les murs et les meubles gardent leurs collisions d'origine ; le modele de la piece est dans le pack (interieur/<nom>).
 */
import fs from 'node:fs';
import { saveMap } from './save-map.ts';
import { validateMap, type GameMap, type PropKind } from '../src/world/map.ts';
import { openRoms } from './rom/nds.ts';
import { readLand } from './rom/model.ts';

const pt = openRoms('roms').get('platinum');
if (!pt) throw new Error('ROM Platine introuvable dans roms/');
const lands = pt.narc('fielddata/land_data/land_data.narc');
const kinds = JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>;

type Room = Pick<GameMap, 'id' | 'name' | 'width' | 'height' | 'npcs' | 'wake'> & { land: number };
const ROOMS: Room[] = [
  { id: 'centre', name: 'Centre Pokémon', land: 191, width: 17, height: 13,
    wake: { npc: 'infirmiere', x: 8, y: 6, dir: 'up', script: [{ say: 'Ah, {joueur}, te revoilà sur pied ! Je viens tout juste de finir de soigner tes Pokémon : ils sont en pleine forme.' }, { say: 'C’est bon, vous pouvez repartir. Mais fais bien attention à vous !' }] },
    npcs: [
    { id: 'infirmiere', char: 'pl24', x: 8, y: 4, dir: 'down', script: [{ say: 'Bienvenue au Centre Pokémon ! Je m’occupe de ton équipe...' }, { heal: true }, { say: 'Voilà, tes Pokémon sont en pleine forme. En cas de coup dur, tu te réveilleras ici. À bientôt, {joueur} !' }] },
    { id: 'visiteur', char: 'pl14', x: 4, y: 7, dir: 'right', script: [{ say: 'Un Pokémon K.O. ne peut pas se battre. Vérifie ton équipe avant d’entrer dans une Arène !' }] },
  ] },
  { id: 'boutique', name: 'Boutique Pokémon', land: 190, width: 12, height: 12, npcs: [
    { id: 'vendeur', char: 'pl22', x: 2, y: 5, dir: 'down', script: [{ say: 'Bonjour {joueur} ! Que puis-je faire pour toi ?' }, { shop: true }] },
    { id: 'cliente', char: 'pl11', x: 6, y: 8, dir: 'left', script: [{ say: 'Le choix s’agrandit à chaque Badge que tu gagnes.' }] },
  ] },
];

for (const { land, ...r } of ROOMS) {
  const { permissions, buildings } = readLand(lands[land]), row = (c: string) => Array<string>(r.height).fill(c.repeat(r.width));
  const solid = Array.from({ length: r.height }, (_, y) => Array.from({ length: r.width }, (_, x) => {
    const p = permissions[y * 32 + x];
    // Escaliers vers les salles de Platine que nous n'avons pas (0x6a) : bloques.
    return p & 0x8000 || (p & 255) === 0x6a ? '#' : '.';
  }).join(''));
  // Platine marque la case de sortie (0x65).
  const exit = permissions.findIndex((p, i) => p === 0x65 && i % 32 < r.width && i < r.height * 32), door = { x: exit % 32, y: Math.floor(exit / 32) };
  if (exit < 0) throw new Error(`${r.id} : pas de sortie`);
  const { npcs, ...base } = r;
  const map: GameMap = {
    ...base, exits: [door], npcs, terrain: row('.'), heights: row('0'), biomes: row('g'), cover: solid, areas: row('.'), areaNames: {}, places: [], props: [], arena: 'interieur', room: r.id,
    furniture: buildings.map(b => [b.model, ...b.pos.map(v => Math.round(v * 100) / 100)] as [number, number, number, number]),
    spawns: [{ id: 'entree', name: 'Entrée', description: '', x: door.x, y: door.y, dir: 'up' }],
  };
  // Derriere un comptoir, un vendeur est inaccessible a pied : c'est voulu.
  const errors = validateMap(map, kinds).filter(e => !/infirmiere|vendeur/.test(e));
  if (errors.length) { console.error(r.id, errors.join('\n')); process.exitCode = 1; }
  saveMap(map);
  console.log(`content/maps/${r.id}.json`);
}
