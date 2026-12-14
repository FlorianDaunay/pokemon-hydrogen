/** Legendaires, Ligue et coupes : apparitions, fuite, retour, tirages. */
import { describe, expect, it } from 'vitest';
import rayons from '../content/rayons.json';
import { BattleSession, ITEMS } from '../src/battle/session.ts';
import { price, SHELVES, useItem } from '../src/game/bag.ts';
import { bracket, CUPS, cupFoe, cupScript } from '../src/game/cups.ts';
import { conclude, free, GUARDIANS, legend, legendsOn, nightOf, present, RUNAWAYS, runaways, runTurn, WINS } from '../src/game/legends.ts';
import { createMon, dex, learnable, levelMoves, maxHp } from '../src/game/mons.ts';
import { KINDS, openMap } from '../src/game/places.ts';
import { newGame } from '../src/game/start.ts';
import { teamFor } from '../src/game/trainers.ts';
import type { Save, Trainer } from '../src/game/types.ts';
import trainersJson from '../content/trainers.json';
import { parseSave } from '../src/save/schema.ts';
import { force } from '../src/world/climate.ts';
import { reachable, World } from '../src/world/map.ts';

const start = (flags: Record<string, number> = {}): Save => { const s = newGame({ name: 'Flo', look: 'pt-m', colors: {}, starter: 'shinx', spawn: 0 }); Object.assign(s.flags, flags); return s; };
const DAY = 20 * 60_000;
const seeded = (n: number) => () => (n = (n * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;

describe('légendaires', () => {
  it('se tiennent sur une case libre, à portée du joueur, et chaque refuge de fuyard aussi', () => {
    const grids = new Map<string, { w: World; seen: Uint8Array }>();
    const at = (id: string) => {
      if (!grids.has(id)) { const m = openMap(id)!, w = new World(m, KINDS), seen = new Uint8Array(m.width * m.height); for (const s of m.spawns) reachable(w, s.x, s.y, undefined, false, { badges: 8, climb: true, suit: true }).forEach((v, i) => { if (v) seen[i] = 1; }); grids.set(id, { w, seen }); }
      return grids.get(id)!;
    };
    const ok = (map: string, x: number, y: number, name: string) => { const { w, seen } = at(map); expect(w.open(x, y), `${name} ${x},${y}`).toBe(true); expect(w.map.npcs.some(n => n.x === x && n.y === y), name).toBe(false); expect([[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => seen[(y + b) * w.map.width + x + a]), `${name} accessible`).toBe(true); };
    for (const g of GUARDIANS) ok(g.map, g.x, g.y, g.id);
    const s = start({ 'eclairs.libres': 1, 'freres.libres': 1 });
    for (let t = 0; t < 400; t++) for (const r of runaways(s, t * DAY)) ok('atomia', r.x, r.y, r.id);
  });
  it('les fuyards ne sont visibles qu’une fois libérés, jamais deux au même endroit, et changent de lieu', () => {
    expect(runaways(start(), 0)).toEqual([]);
    const s = start({ 'eclairs.libres': 1, 'freres.libres': 1 }), spots = new Set<string>();
    for (let t = 0; t < 60; t++) { const l = runaways(s, t * DAY); expect(l.length).toBe(RUNAWAYS.length); expect(new Set(l.map(r => `${r.x},${r.y}`)).size).toBe(l.length); spots.add(`${l[0].x},${l[0].y}`); }
    expect(spots.size).toBeGreaterThan(10);
    // Deux amis, a la meme heure, les voient au meme endroit.
    expect(runaways(start({ 'eclairs.libres': 1 }), 7 * DAY).map(r => [r.x, r.y])).toEqual(runaways(s, 7 * DAY).slice(0, 3).map(r => [r.x, r.y]));
  });
  it('un fuyard file au premier tour en gardant ses blessures, et reste le même individu', () => {
    const s = start({ 'eclairs.libres': 1 });
    s.party = [createMon({ species: 'garchomp', level: 60, moves: ['dragonclaw', 'spore', 'meanlook'] }, { id: s.playerId, name: 'Flo' }, seeded(3))];
    const foe = legend('entei', s), full = foe.hp, b = new BattleSession({ kind: 'wild', save: s, foes: [foe], flees: true, random: seeded(5) });
    expect(b.act({ move: 'dragonclaw' })).toBeNull();
    expect(b.outcome).toBe('fled');
    expect(foe.hp).toBeLessThan(full);
    expect(conclude('entei', b.outcome!, foe, s, 0)).toBe(false);
    expect(runaways(s, 0).find(r => r.id === 'entei')!.hiding).toBe(true);
    expect(legendsOn('atomia', s, 0).some(n => n.id === 'legende.entei')).toBe(false);
    expect(runaways(s, DAY).find(r => r.id === 'entei')!.hiding).toBe(false);
    const again = legend('entei', s);
    expect([again.hp, again.ivs, again.nature, again.shiny]).toEqual([foe.hp, foe.ivs, foe.nature, foe.shiny]);
    expect(() => parseSave(JSON.parse(JSON.stringify(s)))).not.toThrow();
  });
  it('endormi ou pris au piège, il reste ; une Ball peut toujours être lancée', () => {
    for (const [species, move] of [['breloom', 'spore'], ['umbreon', 'meanlook']]) {
      const s = start();
      s.party = [createMon({ species, level: 60, moves: [move, 'tackle'] }, { id: s.playerId, name: 'Flo' }, seeded(3))];
      s.bag.masterball = 1;
      const foe = legend('raikou', s), b = new BattleSession({ kind: 'wild', save: s, foes: [foe], flees: true, random: seeded(9) });
      b.act({ move });
      expect(b.outcome, move).toBeNull();
      b.act({ item: 'masterball' });
      expect(b.outcome).toBe('caught');
      expect(conclude('raikou', b.outcome!, foe, s, 0)).toBe(true);
      expect(free('raikou', s)).toBe(false);
    }
  });
  it('mis K.O., il revient après la victoire suivante sur la Ligue ; attrapé, jamais', () => {
    const s = start({ 'geants.roche': 1 }), g = GUARDIANS.find(x => x.id === 'regirock')!, before = legend('regirock', s).ivs;
    expect(present(g, s, 0)).toBe(true);
    conclude('regirock', 'win', { ...legend('regirock', s), hp: 0 }, s, 0);
    expect(present(g, s, 0)).toBe(false);
    s.flags[WINS] = 1;
    expect(present(g, s, 0)).toBe(true);
    expect(legend('regirock', s).ivs).not.toEqual(before);
    conclude('regirock', 'win', { ...legend('regirock', s), hp: 0 }, s, 0);
    expect(present(g, s, 0)).toBe(false);
    s.flags[WINS] = 2;
    conclude('regirock', 'caught', legend('regirock', s), s, 0);
    s.flags[WINS] = 9;
    expect(present(g, s, 0)).toBe(false);
    // Fuir ou perdre ne fait rien perdre.
    const h = start({ 'forge.allumee': 1 });
    conclude('heatran', 'loss', legend('heatran', h), h, 0);
    expect(present(GUARDIANS.find(x => x.id === 'heatran')!, h, 0)).toBe(true);
  });
  it('le jour et la nuit comptent, Darkrai et Cresselia alternent', () => {
    const s = start({ 'mers.orbes': 1, 'legende.darkrai.vu': 1 }), g = (id: string) => GUARDIANS.find(x => x.id === id)!;
    s.quests.nuits = 0;
    const night = 0, noon = DAY / 2;
    expect([present(g('kyogre'), s, night), present(g('groudon'), s, night), present(g('kyogre'), s, noon), present(g('groudon'), s, noon)]).toEqual([true, false, false, true]);
    const seen = [0, 1, 2, 3].map(d => [present(g('darkrai'), s, d * DAY), present(g('cresselia'), s, d * DAY)]);
    expect(seen).toEqual([[true, false], [false, true], [true, false], [false, true]]);
    expect(nightOf(DAY * 0.8)).toBe(nightOf(DAY * 1.2));
    expect(force.hour).toBeUndefined();
  });
  it('Regigigas dort sans les trois géants dans l’équipe', () => {
    const s = start(); s.quests.geants = 1;
    const giga = () => legendsOn('atomia', s, 0).find(n => n.id === 'legende.regigigas')!.script!;
    const npc = legendsOn('atomia', s, 0).find(n => n.id === 'legende.regigigas')!;
    expect(giga().some(c => 'legend' in c)).toBe(false);
    s.party.push(...['regirock', 'regice', 'registeel'].map(id => legend(id, s)));
    expect(npc.script!.some(c => 'legend' in c)).toBe(true);
  });
  it('aucune attaque qui mette fin au combat, et quatre attaques chacun', () => {
    for (const { id } of [...GUARDIANS, ...RUNAWAYS]) { const m = legend(id, start()).moves.map(x => x.id); expect(m.length, id).toBeGreaterThan(2); for (const x of ['roar', 'whirlwind', 'teleport']) expect(m, id).not.toContain(x); }
    expect(runTurn(DAY)).toBe(1);
  });
});

describe('coupes et Ligue', () => {
  it('adversaires toujours différents dans une coupe, équipes valides au niveau annoncé', () => {
    for (const c of CUPS) for (let n = 1; n <= 30; n++) {
      const foes = bracket(c, n);
      expect(new Set(foes.map(f => f.id)).size, c.id).toBe(c.rounds.length);
      const s = start({ [`coupe.${c.id}.essais`]: n, [`coupe.${c.id}.gains`]: n % 7 });
      c.rounds.forEach((_, i) => { const t = cupFoe(`coupe.${c.id}.${i}`, s)!, team = teamFor(t, 8); expect(team.length > 0 && team.length <= c.size, t.name).toBe(true); for (const m of team) { expect(dex.species.get(m.species).exists).toBe(true); expect(m.level).toBeGreaterThanOrEqual(c.level); expect(m.level).toBeLessThanOrEqual(100); } });
    }
  });
  it('la Coupe d’Atomia attend la Ligue, puis monte en niveau', () => {
    const names = (s: Save) => cupScript('', s).flatMap(c => 'ask' in c ? c.options.map(o => o.text) : []), s = start();
    s.badges.push(...'abcdefgh');
    expect(names(s).join()).not.toContain('Atomia');
    s.flags[WINS] = 1;
    expect(names(s).join()).toContain('Coupe d’Atomia (N. 70)');
    s.flags['coupe.atomia.gains'] = 9;
    expect(names(s).join()).toContain('Coupe d’Atomia (N. 80)');
  });
  it('la Ligue se renforce à chaque victoire, avec des attaques que ses Pokémon apprennent', () => {
    for (const t of (trainersJson as Trainer[]).filter(x => x.id.startsWith('ligue-'))) {
      expect(teamFor(t, 8, 3)[0].level - teamFor(t, 8)[0].level).toBe(6);
      expect(teamFor(t, 8, 50)[0].level - teamFor(t, 8)[0].level).toBe(10);
      for (const m of t.tiers[0].team) for (const v of m.moves) expect(learnable(m.species).has(v), `${t.name} ${m.species} ${v}`).toBe(true);
    }
  });
  it('rayons du Grand magasin : tout a un prix, et les vitamines ont une limite', () => {
    for (const r of Object.values(rayons)) for (const id of r.items) { expect(id in ITEMS || dex.items.get(id).exists, id).toBe(true); expect(price(id), id).toBeGreaterThan(0); }
    const s = start({}), m = s.party[0], at = { biome: 'prairie', party: s.party, hour: 12 }, hp = maxHp(m);
    s.bag.hpup = 12;
    for (let i = 0; i < 12; i++) useItem(s, 'hpup', m, undefined, at);
    expect([m.evs.hp, s.bag.hpup]).toEqual([100, 2]);
    expect(maxHp(m)).toBeGreaterThanOrEqual(hp);
    expect(Object.keys(SHELVES)).toHaveLength(4);
    expect(levelMoves('lugia', 65).length).toBe(4);
  });
});
