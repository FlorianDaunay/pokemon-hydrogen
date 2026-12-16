import { describe, expect, it } from 'vitest';
import { createMon } from '../src/game/mons.ts';
import { newGame } from '../src/game/start.ts';
import { moveMon, sortBox } from '../src/game/storage.ts';
import type { Mon, Save } from '../src/game/types.ts';

const ot = { id: 'moi', name: 'Flo' };
const mon = (species: string, level: number): Mon => createMon({ species, level }, ot);
const start = (): Save => newGame({ name: 'Flo', look: 'pt-m', colors: {}, starter: 'shinx', spawn: 0 });
const names = (l: Mon[]) => l.map(m => m.species);

describe('rangement entre équipe et boîte', () => {
  it('réordonne l’équipe et la boîte', () => {
    const s = start(), [a] = s.party, b = mon('rattata', 5), c = mon('zubat', 5);
    s.party.push(b, c);
    expect(moveMon(s, c.uid, { side: 'party', index: 0 })).toBeNull();
    expect(names(s.party)).toEqual(['zubat', 'shinx', 'rattata']);
    expect(moveMon(s, c.uid, { side: 'party', index: 3 })).toBeNull();
    expect(names(s.party)).toEqual(['shinx', 'rattata', 'zubat']);
    s.box.push(mon('geodude', 5), mon('onix', 5));
    expect(moveMon(s, s.box[1].uid, { side: 'box', index: 0 })).toBeNull();
    expect(names(s.box)).toEqual(['onix', 'geodude']);
    void a;
  });
  it('envoie dans la boîte, en sort, et échange deux Pokémon', () => {
    const s = start(), b = mon('rattata', 5), d = mon('geodude', 5);
    s.party.push(b); s.box.push(d);
    expect(moveMon(s, b.uid, { side: 'box', index: 99 })).toBeNull();
    expect(names(s.box)).toEqual(['geodude', 'rattata']);
    expect(moveMon(s, d.uid, { side: 'party', index: 0 })).toBeNull();
    expect(names(s.party)).toEqual(['geodude']);
    expect(names(s.box)).toEqual(['shinx', 'rattata']);
  });
  it('équipe pleine : seulement en échangeant', () => {
    const s = start(), d = mon('geodude', 5);
    for (let i = 0; i < 5; i++) s.party.push(mon('rattata', 5));
    s.box.push(d);
    expect(moveMon(s, d.uid, { side: 'party', index: 6 })).toMatch(/pleine/);
    expect(s.box).toEqual([d]);
    expect(moveMon(s, d.uid, { side: 'party', index: 2 })).toBeNull();
    expect(s.party[2]).toBe(d);
    expect(s.party).toHaveLength(6);
  });
  it('garde toujours un Pokémon en forme dans l’équipe', () => {
    const s = start(), [a] = s.party, b = mon('rattata', 5), d = mon('geodude', 5);
    s.party.push(b); b.hp = 0; s.box.push(d); d.hp = 0;
    expect(moveMon(s, a.uid, { side: 'box', index: 0 })).toMatch(/en forme/);
    expect(moveMon(s, a.uid, { side: 'box', index: 0 })).toMatch(/en forme/);
    expect(moveMon(s, b.uid, { side: 'box', index: 99 })).toBeNull();
    expect(moveMon(s, a.uid, { side: 'box', index: 99 })).toMatch(/en forme/);
    expect(names(s.party)).toEqual(['shinx']);
  });
  it('ne déplace pas un Pokémon promis dans un échange', () => {
    const s = start(), b = mon('rattata', 5), d = mon('geodude', 5);
    s.party.push(b); s.box.push(d);
    s.trades.pending.push({ id: 't', partner: 'p', partnerName: 'P', give: b.uid, receive: d, at: 0 });
    expect(moveMon(s, b.uid, { side: 'box', index: 0 })).toMatch(/promis/);
    expect(moveMon(s, d.uid, { side: 'party', index: 1 })).toMatch(/promis/);
    expect(moveMon(s, b.uid, { side: 'party', index: 0 })).toBeNull();
  });
  it('trie la boîte', () => {
    const s = start();
    s.box.push(mon('onix', 5), mon('rattata', 30), mon('geodude', 12));
    sortBox(s, 'dex', m => m.species);
    expect(names(s.box)).toEqual(['rattata', 'geodude', 'onix']);
    sortBox(s, 'level', m => m.species);
    expect(names(s.box)).toEqual(['rattata', 'geodude', 'onix']);
    sortBox(s, 'name', m => m.species);
    expect(names(s.box)).toEqual(['geodude', 'onix', 'rattata']);
  });
});
