/** Enregistre une map generee, sans jamais ecraser le travail fait a la main dans l'editeur. */
import fs from 'node:fs';
import type { GameMap } from '../src/world/map.ts';

export function saveMap(map: GameMap): void {
  const file = `content/maps/${map.id}.json`;
  if (fs.existsSync(file) && (JSON.parse(fs.readFileSync(file, 'utf8')) as GameMap).edited && !process.argv.includes('--force')) {
    console.error(`${file} a été modifiée dans l'éditeur : rien n'est écrit. Ajouter --force pour l'écraser.`);
    process.exit(1);
  }
  fs.writeFileSync(file, JSON.stringify(map, null, 1) + '\n');
}
