/** Personnages dessines par le jeu : ceux de content/characters.json, et quelques objets qui se comportent comme des personnages. */
import characters from '../../content/characters.json';
import type { Pack } from './assets.ts';
import { FRAMES, render, type Character, type Look } from './look.ts';
import { drawn, TILES } from './tiles.ts';

/** Planche d'un personnage, en adresse utilisable partout. */
export function portrait(look: Partial<Look>, seated = false): string {
  const c = document.createElement('canvas');
  c.width = 32 * FRAMES; c.height = 32;
  c.getContext('2d')!.putImageData(new ImageData(render(look, seated), c.width, 32), 0, 0);
  return c.toDataURL();
}
/** Planche du personnage, et sa version assise sur une monture (`id@assis`). */
export const dress = (pack: Pack, id: string, c: Character): void => {
  pack.put(id, { name: c.name, w: 32, h: 32, frames: FRAMES }, () => portrait(c.look));
  pack.put(seated(id), { name: c.name, w: 32, h: 32, frames: FRAMES }, () => portrait(c.look, true));
};
export const seated = (id: string): string => `${id}@assis`;
/** Allure d'un personnage dessine par le jeu, ou undefined pour ceux du pack. */
export const lookOf = (id: string): Partial<Look> | undefined => (characters as Record<string, Character>)[id]?.look;

/** Objets dresses qui disparaissent quand une condition est remplie : portes du quartier general. */
export const THINGS: Record<string, string> = { porte: 'porte-blindee', grille: 'grille-ligue' };

export function cast(pack: Pack): void {
  for (const [id, c] of Object.entries(characters as Record<string, Character>)) dress(pack, id, c);
  for (const [id, tile] of Object.entries(THINGS)) pack.put(id, { name: id, w: TILES[tile].w, h: TILES[tile].h, frames: 1 }, () => drawn(tile)!.toDataURL());
}
