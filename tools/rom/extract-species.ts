/** Extrait de Blanche les nombres absents du simulateur (capture, experience, EV, objets tenus) vers content/species.json. */
import fs from 'node:fs';
import { openRoms } from './nds.ts';

const white = openRoms('roms').get('white');
if (!white) throw new Error('ROM Pokemon Blanche introuvable dans roms/');
const rows = white.narc('a/0/1/6').slice(0, 650).map(b => {
  const ev = b.readUInt16LE(10);
  return [b[8], b.readUInt16LE(0x22), b[0x15], b[0x14],
    // Ordre de la ROM : PV, Attaque, Defense, Vitesse, Att. Spe, Def. Spe.
    [0, 2, 4, 6, 8, 10].map(s => (ev >> s) & 3).join(''), b.readUInt16LE(12), b.readUInt16LE(14), b.readUInt16LE(16)];
});
rows[0] = [0, 0, 0, 0, '000000', 0, 0, 0];
fs.writeFileSync('content/species.json', `[\n${rows.map(r => JSON.stringify(r)).join(',\n')}\n]\n`);
console.log('content/species.json', rows.length);
