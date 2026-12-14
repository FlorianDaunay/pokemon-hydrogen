import { describe, expect, it } from 'vitest';
import { createMon, dex } from '../src/game/mons.ts';
import { POOL, proposals, QUESTIONS } from '../src/game/starters.ts';

const combos = QUESTIONS.reduce<string[][]>((all, q) => all.flatMap(a => Object.keys(q.answers).map(k => [...a, k])), [[]]);
describe('premier Pokémon', () => {
  it('propose trois types différents, quelles que soient les réponses', () => {
    for (const c of combos) {
      const [first, ...rest] = proposals(c);
      expect(new Set(first.map(s => dex.species.get(s).types[0])).size, c.join()).toBe(3);
      expect([...first, ...rest.flat()].sort()).toEqual(POOL.map(p => p.species).sort());
    }
  });
  it('rend chaque espèce du vivier accessible dès la première page', () => {
    const seen = new Set(combos.flatMap(c => proposals(c)[0]));
    expect(POOL.map(p => p.species).filter(s => !seen.has(s))).toEqual([]);
  });
  it('ne propose que des débutants équilibrés : sans pré-évolution, évolutifs, avec une attaque dès le niveau 5', () => {
    const known = new Set(QUESTIONS.flatMap(q => Object.keys(q.answers)));
    for (const { species, tags } of POOL) {
      const s = dex.species.get(species), m = createMon({ species, level: 5 }, { id: 'a', name: 'a' });
      expect(s.exists && !s.prevo && s.evos.length > 0, species).toBe(true);
      expect(s.bst, species).toBeLessThanOrEqual(330);
      expect(m.moves.some(x => dex.moves.get(x.id).category !== 'Status' || x.id === 'nightshade'), species).toBe(true);
      expect(tags.length === 3 && tags.every(t => known.has(t)), species).toBe(true);
    }
  });
});
