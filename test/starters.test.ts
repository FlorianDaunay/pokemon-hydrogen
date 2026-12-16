import { describe, expect, it } from 'vitest';
import { createMon, dex } from '../src/game/mons.ts';
import { newGame } from '../src/game/start.ts';
import { POOL, proposals, QUESTIONS, starterMoves } from '../src/game/starters.ts';

const combos = QUESTIONS.reduce<number[][]>((all, q) => all.flatMap(a => q.answers.map((_, k) => [...a, k])), [[]]);
const STARTERS = ['bulbasaur', 'charmander', 'squirtle', 'chikorita', 'cyndaquil', 'totodile', 'treecko', 'torchic', 'mudkip', 'turtwig', 'chimchar', 'piplup', 'snivy', 'tepig', 'oshawott', 'pikachu', 'eevee'];
/** Derniere forme d'une lignee. */
const last = (id: string): string[] => { const s = dex.species.get(id), next = s.evos.filter(e => dex.species.get(e).num <= 649); return next.length ? next.flatMap(last) : [s.id]; };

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
  it('aucune réponse ne nomme un type ou un élément', () => {
    const words = /(^|[^a-zà-ÿ])(feu|flamme|eau|mer|plante|herbe|forêt|électri\w*|glace|neige|fantôme|combat|vent|roche|soleil|pluie|nuit)([^a-zà-ÿ]|$)/i;
    for (const q of QUESTIONS) for (const a of q.answers) expect(a.text, q.id).not.toMatch(words);
  });
  it('tous les starters, Pikachu et Évoli, aucun dragon ni pseudo-légendaire', () => {
    const pool = POOL.map(p => p.species);
    expect(STARTERS.filter(s => !pool.includes(s))).toEqual([]);
    for (const species of pool) {
      const s = dex.species.get(species);
      expect(s.types, species).not.toContain('Dragon');
      expect(Math.max(...last(species).map(e => dex.species.get(e).bst)), species).toBeLessThan(600);
    }
  });
  it('ne propose que des débutants : évolutifs, sans pré-évolution sauf Pikachu, Rondoudou et Mélofée (choisis sans leur bébé), avec une attaque dès le niveau 5', () => {
    const known = new Set(QUESTIONS.flatMap(q => q.answers.flatMap(a => a.traits)));
    for (const { species, traits } of POOL) {
      const s = dex.species.get(species), m = createMon({ species, level: 5, moves: starterMoves(species) }, { id: 'a', name: 'a' });
      expect(s.exists && (!s.prevo || ['pikachu', 'jigglypuff', 'clefairy'].includes(species)) && s.evos.length > 0, species).toBe(true);
      expect(s.bst, species).toBeLessThanOrEqual(400);
      expect(m.moves.some(x => dex.moves.get(x.id).category !== 'Status'), species).toBe(true);
      expect(traits.length === 3 && traits.every(t => known.has(t)), species).toBe(true);
    }
  });
  it('donne au premier Pokémon son surnom et ses attaques imposées', () => {
    const s = newGame({ name: 'Flo', look: 'pt-m', colors: {}, starter: 'ralts', spawn: 0, nickname: '  Os  ' });
    expect(s.party[0].nickname).toBe('Os');
    expect(s.party[0].moves.map(m => m.id)).toContain('confusion');
    expect(newGame({ name: 'Flo', look: 'pt-m', colors: {}, starter: 'eevee', spawn: 0, nickname: ' ' }).party[0].nickname).toBeUndefined();
  });
});
