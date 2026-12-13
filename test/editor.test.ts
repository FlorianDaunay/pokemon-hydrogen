import { describe, expect, it } from 'vitest';
import characters from '../content/characters.json';
import { MapDoc } from '../src/editor/mapdoc.ts';
import { KINDS, MAPS } from '../src/game/places.ts';
import { faults, PLAIN, shuffle, type Character } from '../src/world/look.ts';
import { validateMap, type GameMap } from '../src/world/map.ts';

const small = (): GameMap => ({
  id: 't', name: 'Test', width: 8, height: 6, terrain: Array(6).fill('........'), heights: Array(6).fill('00000000'), biomes: Array(6).fill('gggggggg'), cover: Array(6).fill('........'), areas: Array(6).fill('........'),
  areaNames: { '.': 'Test' }, places: [], props: [], npcs: [], spawns: [{ id: 's', name: 's', description: '', x: 0, y: 0, dir: 'down' }],
});

describe('éditeur de carte', () => {
  it('ne change rien à une carte ouverte puis enregistrée', () => {
    for (const m of Object.values(MAPS)) expect(new MapDoc(m).toMap()).toEqual(m);
  });
  it('annule et rétablit chaque geste d’un coup, objets compris', () => {
    const d = new MapDoc(small()), states = [d.toMap()];
    d.edit(() => { for (let x = 0; x < 8; x++) d.paint('terrain', x, 2, ','); });
    states.push(d.toMap());
    d.edit(() => { d.paint('cover', 3, 3, 'A'); d.things.places.push({ name: 'Ici', x: 1, y: 1, kind: 'place' }); });
    states.push(d.toMap());
    d.edit(() => d.raise(5, 5, 1));
    states.push(d.toMap());
    expect(new Set(states.map(s => JSON.stringify(s))).size).toBe(4);
    for (const i of [2, 1, 0]) { expect(d.undo()).toBe(true); expect(d.toMap()).toEqual(states[i]); }
    expect(d.undo()).toBe(false);
    for (const i of [1, 2, 3]) { expect(d.redo()).toBe(true); expect(d.toMap()).toEqual(states[i]); }
    expect(d.redo()).toBe(false);
  });
  it('un geste sans effet ne compte pas', () => {
    const d = new MapDoc(small());
    expect(d.edit(() => d.paint('terrain', 0, 0, '.'))).toBe(false);
    expect(d.canUndo || d.dirty).toBe(false);
  });
  it('cale les arbres sur deux cases, les efface de partout et les retire sous un chemin', () => {
    const d = new MapDoc(small());
    d.edit(() => { d.paint('cover', 3, 3, 'A'); });
    expect(d.get('cover', 2, 2)).toBe('A');
    d.edit(() => d.paint('terrain', 3, 2, ','));
    expect(d.get('cover', 2, 2)).toBe('.');
    d.edit(() => { d.paint('cover', 4, 4, 'R'); d.paint('cover', 5, 5, '.'); });
    expect(d.coverAt(4, 4)).toBeNull();
    d.edit(() => d.paint('cover', 7, 5, 'B'));
    expect(validateMap(d.toMap(), KINDS)).toEqual([]);
  });
  it('colle un décor, même à cheval sur le bord', () => {
    const d = new MapDoc(small());
    d.edit(() => { d.paint('terrain', 0, 0, 't'); d.paint('heights', 1, 0, '2'); d.paint('cover', 0, 2, 'A'); });
    const c = d.copy(0, 0, 1, 3);
    d.edit(() => d.paste(c, 4, 0));
    expect([d.get('terrain', 4, 0), d.get('heights', 5, 0), d.get('cover', 4, 2)]).toEqual(['t', '2', 'A']);
    d.edit(() => d.paste(c, 7, 3));
    expect([d.get('terrain', 7, 3), d.get('cover', 7, 5)]).toEqual(['t', '.']);
    expect(d.toMap().terrain.every(r => r.length === 8)).toBe(true);
  });
  it('remplit une zone, sauf si elle est immense', () => {
    const d = new MapDoc(small());
    d.edit(() => { for (let y = 0; y < 6; y++) d.paint('terrain', 3, y, '~'); });
    expect(d.region('terrain', 0, 0)).toHaveLength(18);
    expect(d.region('terrain', 0, 0, 10)).toEqual([]);
  });
});

describe('personnages dessinés', () => {
  it('n’utilise que des choix et des couleurs qui existent', () => {
    for (const [id, c] of Object.entries(characters as Record<string, Character>)) expect(faults(c.look), id).toEqual([]);
  });
  it('tire au sort des tenues valides sans toucher aux choix gardés', () => {
    for (let i = 0; i < 200; i++) {
      const l = shuffle({ ...PLAIN, hair: 'crete', top1: '#123456' }, new Set(['hair', 'top1']));
      expect(faults(l)).toEqual([]);
      expect([l.hair, l.top1]).toEqual(['crete', '#123456']);
    }
  });
});
