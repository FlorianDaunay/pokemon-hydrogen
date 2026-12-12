/** Ajoute a content/maps/atomia.json les personnages de people.ts qui n'y sont pas. Ne change rien d'autre : utilisable sur une carte editee. `node tools/atomia/add-people.ts` */
import fs from 'node:fs';
import { validateMap, type GameMap, type PropKind } from '../../src/world/map.ts';
import { PEOPLE } from './people.ts';
import { settle } from './settle.ts';

const FILE = 'content/maps/atomia.json', map = JSON.parse(fs.readFileSync(FILE, 'utf8')) as GameMap, kinds = JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>;
const before = map.npcs.length, errors = [...settle(map, kinds, PEOPLE), ...validateMap(map, kinds)];
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
fs.writeFileSync(FILE, JSON.stringify(map, null, 1) + '\n');
console.log(`${map.npcs.length - before} personnages ajoutés, ${map.npcs.length} en tout`);
