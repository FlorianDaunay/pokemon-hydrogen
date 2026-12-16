import { describe, expect, it } from 'vitest';
import characters from '../content/characters.json';
import trainers from '../content/trainers.json';
import versus from '../content/versus.json';
import { faults, type Character } from '../src/world/look.ts';
import { outfitLook, PROTAGONISTS } from '../src/world/outfit.ts';
import { portrait, PORTRAIT } from '../src/world/portrait.ts';

const opaque = (px: Uint8ClampedArray) => px.filter((_, i) => i % 4 === 3 && px[i] > 0).length;

describe('portraits de l’écran VS', () => {
  it('dessine chaque personnage du jeu', () => {
    for (const [id, c] of Object.entries(characters as Record<string, Character>)) {
      const px = portrait(c.look);
      expect(px.length, id).toBe(PORTRAIT * PORTRAIT * 4);
      expect(opaque(px), id).toBeGreaterThan(PORTRAIT * PORTRAIT * 0.3);
    }
  });
  it('dessine le joueur avec chaque apparence, aux couleurs choisies', () => {
    for (const id of Object.keys(PROTAGONISTS)) {
      const look = outfitLook(`${id}~peau:8a5636`);
      expect(faults(look), id).toEqual([]);
      expect(look.skin, id).toBe('#8a5636');
      expect(opaque(portrait(look)), id).toBeGreaterThan(PORTRAIT * PORTRAIT * 0.3);
    }
  });
  it('chaque grand dresseur de content/versus.json a un portrait, sauf ceux du pack', () => {
    const list = (Array.isArray(trainers) ? trainers : Object.values(trainers)) as { class: string; char: string }[];
    const big = list.filter(t => versus.classes.includes(t.class));
    expect(big.length).toBeGreaterThan(20);
    expect(big.filter(t => !(t.char in characters)).map(t => t.char)).toEqual(['ss137']);
  });
});
