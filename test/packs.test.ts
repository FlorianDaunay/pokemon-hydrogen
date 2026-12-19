/** Numeros de version du pack et niveaux de compatibilite. */
import { describe, expect, it } from 'vitest';
import { CURRENT, guess, levelOf, MINIMUM, missing, VERSIONS } from '../src/world/packs.ts';

describe('versions du pack', () => {
  it('des numéros qui se suivent, un minimum qui existe', () => {
    expect(VERSIONS.map(v => v.version)).toEqual(VERSIONS.map((_, i) => i + 1));
    expect(MINIMUM).toBeGreaterThanOrEqual(1); expect(MINIMUM).toBeLessThanOrEqual(CURRENT);
  });
  it('un pack sans numéro est reconnu à son contenu, sans sauter de version', () => {
    const with_ = (...l: string[]) => guess(p => l.includes(p)), [, b, c, d] = VERSIONS.map(v => v.proof!);
    expect([with_(), with_(b), with_(b, c), with_(b, c, d), with_(b, d)]).toEqual([1, 2, 3, 4, 2]);
  });
  it('niveaux : ancien, jouable avec ses manques, complet, plus récent que le jeu', () => {
    expect([MINIMUM - 1, MINIMUM, CURRENT, CURRENT + 1].map(levelOf)).toEqual(['ancien', MINIMUM < CURRENT ? 'jouable' : 'complet', 'complet', 'recent']);
    expect(missing(CURRENT)).toEqual([]);
    expect(missing(3)[0]).toBe('les cris et les bruitages');
  });
});
