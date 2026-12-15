/** Cable Link : une evolution par echange sans partenaire, objet tenu compris. */
import { describe, expect, it } from 'vitest';
import { useItem } from '../src/game/bag.ts';
import { evolve } from '../src/game/growth.ts';
import { createMon } from '../src/game/mons.ts';
import type { Mon, Save } from '../src/game/types.ts';

const who = { id: 'a', name: 'A' };
const mon = (species: string, item?: string): Mon => ({ ...createMon({ species, level: 30 }, who), ...(item ? { item } : {}) });
const plug = (m: Mon, party: Mon[] = [m]) => {
  const s = { bag: { linkcable: 1 }, flags: {}, party } as unknown as Save;
  const r = useItem(s, 'linkcable', m, undefined, { biome: 'prairie', party, hour: 12 });
  return { r, left: s.bag.linkcable };
};

describe('Câble Link', () => {
  it('fait évoluer ceux qui évoluent par échange, sans s’user', () => {
    const k = mon('kadabra'), { r, left } = plug(k);
    expect(r.prompts).toEqual([{ t: 'evolve', uid: k.uid, to: 'alakazam', when: { on: 'trade' } }]);
    expect(left).toBe(1);
  });
  it('demande l’objet tenu quand il en faut un, et le consomme', () => {
    expect(plug(mon('porygon')).r.prompts).toBeUndefined();
    const p = mon('porygon', 'upgrade'), { r } = plug(p);
    expect(r.prompts?.[0]).toMatchObject({ to: 'porygon2' });
    evolve(p, 'porygon2', { on: 'trade' }, true);
    expect([p.species, p.item]).toEqual(['porygon2', undefined]);
    expect(plug(mon('onix', 'metalcoat')).r.prompts?.[0]).toMatchObject({ to: 'steelix' });
    expect(plug(mon('clamperl', 'deepseascale')).r.prompts?.[0]).toMatchObject({ to: 'gorebyss' });
    expect(plug(mon('electabuzz', 'electirizer')).r.prompts?.[0]).toMatchObject({ to: 'electivire' });
  });
  it('ne touche ni aux autres, ni à qui tient une Pierre Stase', () => {
    expect(plug(mon('pikachu')).r.prompts).toBeUndefined();
    expect(plug(mon('haunter', 'everstone')).r.prompts).toBeUndefined();
  });
  it('Carabing évolue si un Escargaume est dans l’équipe', () => {
    const k = mon('karrablast');
    expect(plug(k).r.prompts).toBeUndefined();
    expect(plug(k, [k, mon('shelmet')]).r.prompts?.[0]).toMatchObject({ to: 'escavalier' });
  });
});
