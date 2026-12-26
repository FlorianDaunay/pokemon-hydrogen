import { describe, expect, it } from 'vitest';
import type { Ev } from '../src/battle/log.ts';
import { applyMedicine, BattleSession, ITEMS, type Action, type BattleMsg, type Setup } from '../src/battle/session.ts';
import encounters from '../content/encounters.json';
import shop from '../content/shop.json';
import trainers from '../content/trainers.json';
import { ballRate, evolution, evolve, expAt, expRatio, grown, levelUp, throwBall } from '../src/game/growth.ts';
import { createMon, dex, heal, levelMoves, maxHp } from '../src/game/mons.ts';
import type { Mon, Save } from '../src/game/types.ts';
import { isMon, parseSave } from '../src/save/schema.ts';

const ot = { id: 'a', name: 'Flo' };
/** Hasard reproductible. */
const rng = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
const mon = (species: string, level = 10, extra: Partial<Mon> = {}): Mon => ({ ...createMon({ species, level, nature: 'hardy' }, ot, rng(level)), ...extra });
const save = (party: Mon[]): Save => ({
  version: 3, playerId: 'a', name: 'Flo', look: 'hero', colors: {}, createdAt: 1, updatedAt: 1, playSeconds: 0, pos: { map: 'atomia', x: 1, y: 1, dir: 'down' }, home: { map: 'atomia', x: 1, y: 1, dir: 'down' },
  party, box: [], bag: {}, money: 1000, badges: [], flags: {}, quests: {}, trades: { pending: [], done: [] }, dex: {},
});
const texts = (evs: Ev[]) => evs.flatMap(e => e.t === 'text' ? [e.text] : []);
const all = dex.species.all().filter(s => s.num > 0 && s.num <= 649 && !s.forme && s.gen <= 5);
const natural = dex.moves.all().filter(m => m.gen <= 5 && m.num > 0 && !m.isNonstandard && !m.isZ && !m.isMax);
const holdable = dex.items.all().filter(i => i.gen <= 5 && i.num > 0 && !i.isNonstandard);
const randomTeam = (r: () => number, n: number, level: number, wild = false) => Array.from({ length: n }, () => {
  const s = all[Math.floor(r() * all.length)];
  return createMon({ species: s.id, level, item: r() < 0.6 ? holdable[Math.floor(r() * holdable.length)].id : undefined,
    moves: wild ? [] : [...new Set([0, 1, 2, 3].map(() => natural[Math.floor(r() * natural.length)].id))] }, ot, r);
});
/** Choix au hasard parmi ce que l'ecran proposerait. */
const anyChoice = (s: BattleSession, r: () => number): Action => {
  const v = s.view, out = v.switches, moves = v.moves.filter(m => !m.disabled && m.pp > 0);
  if (v.locked) return { move: v.moves[0].id };
  if (v.forced || (out.length && !v.trapped && r() < 0.12)) return { switch: out[Math.floor(r() * out.length)] };
  return { move: (moves[Math.floor(r() * moves.length)] ?? v.moves[0]).id };
};
const clean = (evs: Ev[], label: string) => { for (const t of texts(evs)) expect(/\{|\}|undefined|NaN|null|\bp[12]\b|  | de !/.test(t), `${label} : ${t}`).toBe(false); };

describe('combats au hasard', () => {
  it('300 combats sauvages et de dresseurs vont au bout, avec des textes complets', () => {
    for (let i = 0; i < 300; i++) {
      const r = rng(i * 77 + 1), s = save(randomTeam(r, 1 + i % 6, 40)), wild = i % 3 === 0;
      s.bag = { potion: 3, fullrestore: 2, revive: 2, xattack: 2, direhit: 1, maxelixir: 1, pokeball: 5 };
      const b = new BattleSession({ kind: wild ? 'wild' : 'trainer', save: s, foes: randomTeam(r, wild ? 1 : 1 + i % 4, 35 + i % 10), foeName: wild ? undefined : 'Rival', money: 20, random: r });
      const evs: Ev[] = [];
      for (let t = 0; t < 1500 && !b.outcome; t++) {
        for (const e of b.events.splice(0)) { evs.push(e); if (e.t === 'learn') b.learned(e.uid, e.move, r() < 0.5 ? 0 : null); }
        expect(b.asking, `combat ${i} bloqué`).toBe(true);
        const ids = Object.keys(s.bag), id = ids[Math.floor(r() * ids.length)], target = s.party[Math.floor(r() * s.party.length)];
        if (!b.view.forced && id && r() < 0.15 && b.act({ item: id, target: target.uid, move: target.moves[0].id }) === null) continue;
        const error = b.act(anyChoice(b, r));
        // Un refus est normal (attaque bloquee en secret) mais il doit rester une issue.
        if (error) b.act({ move: b.view.moves.find(m => !m.disabled)?.id ?? b.view.moves[0]?.id });
      }
      evs.push(...b.events);
      expect(b.outcome, `combat ${i}`).toBeTruthy();
      expect(b.outcome).not.toBe('cancelled');
      expect(evs.at(-1)?.t).toBe('end');
      clean(evs, `combat ${i}`);
      for (const m of [...s.party, ...s.box]) { expect(isMon(m)).toBe(true); expect(m.hp).toBeGreaterThanOrEqual(0); expect(m.hp).toBeLessThanOrEqual(maxHp(m)); expect(new Set(m.moves.map(x => x.id)).size).toBe(m.moves.length); }
      expect(parseSave(structuredClone(s))).toEqual(s);
    }
  }, 120_000);

  it('100 duels restent identiques chez les deux joueurs', () => {
    for (let i = 0; i < 100; i++) {
      const r = rng(i * 31 + 5), A = randomTeam(r, 1 + i % 6, 50), B = randomTeam(r, 1 + (i * 5) % 6, 50), seed: Setup['seed'] = [i, 2, 3, 4];
      const before = JSON.stringify([A, B]), wire: [BattleSession, BattleMsg][] = [];
      const make = (me: 'p1' | 'p2', mine: Mon[], foes: Mon[], other: () => BattleSession) => new BattleSession({ kind: 'player', save: save([]), foes: structuredClone(foes), foeName: 'Autre', seed, duel: { id: 'd', me, team: structuredClone(mine), send: m => wire.push([other(), structuredClone(m)]) } });
      const a: BattleSession = make('p1', A, B, () => b), b: BattleSession = make('p2', B, A, () => a);
      for (let t = 0; t < 4000 && !(a.outcome && b.outcome); t++) {
        const s = r() < 0.5 ? a : b;
        if (r() < 0.5 && wire.length) { const [to, m] = wire.shift()!; to.receive(m); }
        else if (s.asking) { if (s.act(anyChoice(s, r))) s.act({ move: s.view.moves.find(m => !m.disabled)?.id ?? s.view.moves[0]?.id }); }
        else if (wire.length) { const [to, m] = wire.shift()!; to.receive(m); }
      }
      expect([a.outcome, b.outcome], `duel ${i}`).toContainEqual(expect.stringMatching(/win|loss|tie/));
      expect(a.outcome === 'tie' ? 'tie' : a.outcome === 'win' ? 'loss' : 'win', `duel ${i}`).toBe(b.outcome);
      expect(JSON.stringify([A, B])).toBe(before);
      clean([...a.events, ...b.events], `duel ${i}`);
    }
  }, 120_000);
});

describe('duel sur un mauvais réseau', () => {
  it('va au bout malgré des messages perdus et dans le désordre', () => {
    for (let i = 0; i < 60; i++) {
      const r = rng(i * 13 + 3), A = randomTeam(r, 1 + i % 3, 50), B = randomTeam(r, 1 + i % 4, 50), wire: [BattleSession, BattleMsg][] = [];
      const make = (me: 'p1' | 'p2', mine: Mon[], foes: Mon[], other: () => BattleSession) => new BattleSession({ kind: 'player', save: save([]), foes: structuredClone(foes), foeName: 'Autre', seed: [i, 9, 9, 9], duel: { id: 'd', me, team: structuredClone(mine), send: m => { if (r() > 0.25) wire.push([other(), structuredClone(m)]); } } });
      const a: BattleSession = make('p1', A, B, () => b), b: BattleSession = make('p2', B, A, () => a);
      for (let t = 0; t < 20000 && !(a.outcome && b.outcome); t++) {
        if (wire.length && r() < 0.6) { const [[to, m]] = wire.splice(Math.floor(r() * Math.min(3, wire.length)), 1); to.receive(m); continue; }
        const s = r() < 0.5 ? a : b;
        if (s.asking) { if (s.act(anyChoice(s, r))) s.act({ move: s.view.moves.find(m => !m.disabled)?.id ?? s.view.moves[0]?.id }); } else if (r() < 0.2) s.nudge();
      }
      expect([a.outcome, b.outcome].sort().join(), `duel ${i}`).toMatch(/^(loss,win|tie,tie)$/);
    }
  }, 120_000);
});

describe('duel entre joueurs', () => {
  it('ne touche jamais aux équipes : objets tenus consommés rendus, PV et PP intacts, sac refusé', () => {
    const A = [mon('machamp', 50, { item: 'focussash', moves: [{ id: 'closecombat', pp: 8 }] }), mon('snorlax', 50, { item: 'sitrusberry', moves: [{ id: 'bodyslam', pp: 24 }] })];
    const B = [mon('blissey', 50, { item: 'focussash', moves: [{ id: 'seismictoss', pp: 32 }] }), mon('chansey', 50, { item: 'leftovers', moves: [{ id: 'seismictoss', pp: 32 }] })];
    const before = structuredClone([A, B]), wire: [BattleSession, BattleMsg][] = [], s = save(A);
    s.bag = { potion: 5 };
    // Pire cas : la session recoit les objets de la sauvegarde eux-memes, sans copie.
    const make = (me: 'p1' | 'p2', mine: Mon[], foes: Mon[], other: () => BattleSession) => new BattleSession({ kind: 'player', save: me === 'p1' ? s : save(B), foes, foeName: 'Autre', seed: [5, 6, 7, 8], duel: { id: 'd', me, team: mine, send: m => wire.push([other(), structuredClone(m)]) } });
    const a: BattleSession = make('p1', A, B, () => b), b: BattleSession = make('p2', B, A, () => a);
    expect(a.act({ item: 'potion', target: A[0].uid })).toBe('Impossible pendant un duel.');
    for (let t = 0; t < 2000 && !(a.outcome && b.outcome); t++) {
      if (wire.length) { const [to, m] = wire.shift()!; to.receive(m); continue; }
      for (const x of [a, b]) if (x.asking) { const v = x.view; x.act(v.forced ? { switch: v.switches[0] } : { move: (v.moves.find(m => !m.disabled && m.pp > 0) ?? v.moves[0]).id }); }
    }
    expect([a.outcome, b.outcome].sort().join()).toMatch(/^(loss,win|tie,tie)$/);
    expect([A, B]).toEqual(before);
    expect(s.bag).toEqual({ potion: 5 });
  });
});

describe('règles', () => {
  it('une attaque apprise en montant de niveau se choisit dans le même combat, l’oubliée non', () => {
    const me = mon('charmander', 9, { moves: ['scratch', 'growl', 'leer', 'tailwhip'].map(id => ({ id, pp: 30 })) });
    me.exp = expAt('charmander', 10) - 1;
    const learnt = levelUp({ ...structuredClone(me) })[0];
    expect(learnt).toBeTruthy();
    const s = save([me]), b = new BattleSession({ kind: 'trainer', save: s, foes: [mon('magikarp', 2, { moves: [{ id: 'splash', pp: 40 }] }), mon('magikarp', 2, { moves: [{ id: 'splash', pp: 40 }] })], foeName: 'Pêcheur', money: 10, random: rng(3) });
    let asked = false;
    for (let t = 0; t < 30 && !asked; t++) {
      for (const e of b.events.splice(0)) if (e.t === 'learn') { b.learned(e.uid, e.move, 0); asked = true; }
      if (!asked) b.act(b.view.forced ? { switch: b.view.switches[0] } : { move: 'scratch' });
    }
    expect(asked).toBe(true);
    expect(b.view.moves.map(m => m.id)).toEqual([learnt, 'growl', 'leer', 'tailwhip']);
    expect(b.act({ move: 'scratch' })).not.toBeNull();
    expect(b.act({ move: learnt })).toBeNull();
  });
  const splash = [{ id: 'splash', pp: 40 }];
  const wild = (party: Mon[], foe: Mon, bag = {}, random = rng(3)) => { const s = save(party); s.bag = bag; return { s, b: new BattleSession({ kind: 'wild', save: s, foes: [foe], random }) }; };
  it('capture : la Ball est consommée, le Pokémon rejoint l’équipe ou la boîte', () => {
    const { s, b } = wild([mon('snivy', 20)], mon('starly', 3), { masterball: 1 });
    expect(b.act({ item: 'masterball' })).toBeNull();
    expect(b.outcome).toBe('caught');
    expect(s.bag).toEqual({});
    expect(s.party[1]).toMatchObject({ species: 'starly', ball: 'masterball', ot });
    expect(s.dex.starly).toBe(2);
    const full = wild(Array.from({ length: 6 }, () => mon('snivy')), mon('starly', 3), { masterball: 1 });
    full.b.act({ item: 'masterball' });
    expect(full.s.box).toHaveLength(1);
  });
  it('une Ball ratée laisse l’adversaire jouer', () => {
    const { s, b } = wild([mon('snivy', 50)], mon('metagross', 50), { pokeball: 1 }, () => 0.99);
    b.events.length = 0;
    expect(b.act({ item: 'pokeball' })).toBeNull();
    expect(b.outcome).toBeNull();
    expect(b.events.some(e => e.t === 'attack' && e.who === 'foe')).toBe(true);
    expect(b.events.some(e => e.t === 'attack' && e.who === 'me')).toBe(false);
    expect(s.party[0].hp).toBeLessThan(maxHp(s.party[0]));
  });
  it('taux de capture proches des formules officielles', () => {
    const r = rng(9), foe = mon('starly', 5), rare = mon('metagross', 50), n = 4000;
    const rate = (m: Mon, hp: number, ball: number) => Array.from({ length: n }, () => throwBall(m, hp, maxHp(m), ball, 0, r).caught).filter(Boolean).length / n;
    expect(rate(foe, 1, 1)).toBeGreaterThan(0.95);
    expect(rate(rare, maxHp(rare), 1)).toBeLessThan(0.02);
    expect(rate({ ...rare, status: 'slp' }, 1, 2)).toBeGreaterThan(rate(rare, 1, 2));
    expect(ballRate('quickball', 1, foe, { turn: 1, hour: 12, caught: false })).toBe(5);
    expect(ballRate('duskball', 1, foe, { turn: 1, hour: 23, caught: false })).toBe(3.5);
  });
  it('expérience, EV et niveaux, avec partage entre participants', () => {
    const lead = mon('snivy', 10), other = mon('tepig', 10), s = save([lead, other]);
    const b = new BattleSession({ kind: 'trainer', save: s, foes: [mon('blissey', 30, { hp: 1, moves: splash.map(x => ({ ...x })) })], foeName: 'X', money: 10, random: rng(1) });
    b.act({ switch: other.uid });
    b.act({ move: other.moves[0].id });
    for (let i = 0; i < 20 && !b.outcome; i++) b.act({ move: other.moves[0].id });
    expect(b.outcome).toBe('win');
    expect(lead.level).toBeGreaterThan(10);
    expect(other.level).toBe(lead.level);
    expect(lead.evs.hp).toBe(3);
    expect(s.money).toBe(1300);
    expect(b.leveled.has(lead.uid)).toBe(true);
    expect(expRatio(lead)).toBeGreaterThanOrEqual(0);
    expect(expAt('snivy', 100)).toBe(1_059_860); expect(expAt('blissey', 100)).toBe(800_000); expect(expAt('magikarp', 100)).toBe(1_250_000); expect(expAt('zangoose', 100)).toBe(600_000); expect(expAt('seviper', 100)).toBe(1_640_000);
  });
  it('Zorua sous Illusion gagne lui-même son expérience', () => {
    const zorua = mon('zorua', 20, { ability: 'illusion', moves: [{ id: 'tackle', pp: 35 }] }), copied = mon('snivy', 10), s = save([zorua, copied]);
    const b = new BattleSession({ kind: 'trainer', save: s, foes: [mon('blissey', 30, { hp: 1, moves: splash.map(x => ({ ...x })) })], foeName: 'X', money: 10, random: rng(1) });
    const before = { zorua: zorua.exp, copied: copied.exp };
    for (let i = 0; i < 20 && !b.outcome; i++) b.act({ move: 'tackle' });
    expect(b.outcome).toBe('win');
    expect(zorua.exp).toBeGreaterThan(before.zorua);
    expect(copied.exp).toBe(before.copied);
  });
  it('un Zorua adverse K.O. par le poison sous Illusion rapporte sa propre expérience', () => {
    const lead = mon('snivy', 10, { moves: splash.map(x => ({ ...x })) }), s = save([lead]);
    const zorua = mon('zorua', 5, { ability: 'illusion', hp: 1, status: 'psn', moves: splash.map(x => ({ ...x })) }), big = mon('blissey', 90, { moves: splash.map(x => ({ ...x })) });
    const b = new BattleSession({ kind: 'trainer', save: s, foes: [zorua, big], foeName: 'X', money: 10, random: rng(1) });
    const before = lead.exp;
    // Le poison met Zorua K.O. a la fin du premier tour ; Leveinard entre ensuite.
    for (let i = 0; i < 2; i++) b.act({ move: 'splash' });
    // Leveinard niveau 90 donnerait des milliers de points ; Zorua niveau 5, quelques dizaines.
    expect(lead.exp - before).toBeGreaterThan(0);
    expect(lead.exp - before).toBeLessThan(200);
  });
  it('un Pokémon endormi avant le combat finit par se réveiller', () => {
    const { s, b } = wild([mon('snorlax', 60, { status: 'slp' })], mon('magikarp', 5, { moves: splash.map(x => ({ ...x })) }));
    for (let i = 0; i < 8 && !b.outcome; i++) b.act({ move: b.view.moves[0].id });
    expect(s.party[0].status).toBe('');
  });
  it('compte les Pokémon déjà K.O. avant le combat', () => {
    // Deux K.O. au depart, un seul en forme : sa defaite termine le combat, sans remplacement demande.
    for (const order of [[0, 0, 1], [1, 0, 0], [0, 1, 0]]) {
      const party = order.map(alive => mon('magikarp', 5, { moves: splash.map(x => ({ ...x })), ...alive ? {} : { hp: 0 } }));
      const { b } = wild(party, mon('garchomp', 60, { moves: [{ id: 'dragonclaw', pp: 15 }] }));
      expect(b.view.switches).toEqual([]);
      for (let i = 0; i < 5 && !b.outcome; i++) b.act({ move: 'splash' });
      expect(b.outcome).toBe('loss');
      // Le simulateur ecrit « 0 fnt », sans les PV max.
      const last = b.events.filter(e => e.t === 'hp' && e.who === 'me').at(-1);
      expect(last).toMatchObject({ hp: 0, max: maxHp(party[0]) });
    }
  });
  it('Rappel ramène un Pokémon K.O. en plein combat', () => {
    const down = mon('tepig', 20, { hp: 0 }), { b } = wild([down, mon('snivy', 40)], mon('magikarp', 5, { moves: splash.map(x => ({ ...x })) }), { revive: 1 });
    expect(b.view.active.species).toBe('snivy');
    expect(b.view.switches).toEqual([]);
    expect(b.act({ item: 'revive', target: down.uid })).toBeNull();
    expect(b.view.switches).toEqual([down.uid]);
    expect(b.act({ switch: down.uid })).toBeNull();
    expect(b.view.active.species).toBe('tepig');
  });
  it('fuite, argent perdu et refus d’un objet inutile', () => {
    const { b } = wild([mon('ninjask', 50)], mon('magikarp', 5), { potion: 1 });
    expect(b.act({ item: 'potion', target: b.team[0].uid })).toMatch(/aucun effet/);
    b.act({ run: true });
    expect(b.outcome).toBe('fled');
    const lost = wild([mon('magikarp', 5, { hp: 1, moves: splash.map(x => ({ ...x })) })], mon('metagross', 60));
    for (let i = 0; i < 10 && !lost.b.outcome; i++) lost.b.act({ move: 'splash' });
    expect(lost.b.outcome).toBe('loss');
    expect(lost.s.money).toBe(1000 - 5 * 8);
  });
  it('évolutions : niveau, pierre, bonheur, échange, lieu, sexe', () => {
    const at = { biome: 'prairie', party: [], hour: 12 }, night = { ...at, hour: 23 };
    expect(evolution(mon('snivy', 17), { on: 'level' }, at)).toBe('servine');
    expect(evolution(mon('snivy', 17, { item: 'everstone' }), { on: 'level' }, at)).toBeNull();
    expect(evolution(mon('eevee', 10), { on: 'item', item: 'firestone' }, at)).toBe('flareon');
    expect(evolution(mon('eevee', 10, { friendship: 255 }), { on: 'level' }, at)).toBe('espeon');
    expect(evolution(mon('eevee', 10, { friendship: 255 }), { on: 'level' }, night)).toBe('umbreon');
    expect(evolution(mon('eevee', 10), { on: 'level' }, { ...at, biome: 'neige' })).toBe('glaceon');
    expect(evolution(mon('haunter', 30), { on: 'trade' }, at)).toBe('gengar');
    expect(evolution(mon('onix', 30), { on: 'trade' }, at)).toBeNull();
    expect(evolution(mon('onix', 30, { item: 'metalcoat' }), { on: 'trade' }, at)).toBe('steelix');
    expect(evolution(mon('kirlia', 30, { gender: 'F' }), { on: 'item', item: 'dawnstone' }, at)).toBeNull();
    expect(evolution(mon('kirlia', 30, { gender: 'M' }), { on: 'item', item: 'dawnstone' }, at)).toBe('gallade');
    const n = mon('nincada', 20), r = evolve(n, 'ninjask', { on: 'level' }, true);
    expect([n.species, r.extra?.species, r.extra?.hp]).toEqual(['ninjask', 'shedinja', 1]);
  });
  it('monte de niveau jusqu’à 100 sans dérailler', () => {
    const m = mon('gible', 1);
    while (m.level < 100) levelUp(m);
    expect(m.hp).toBe(maxHp(m)); expect(m.exp).toBe(expAt('gible', 100));
  });
  it('soins', () => {
    const m = mon('snivy', 50, { hp: 1, status: 'psn' });
    expect(applyMedicine('burnheal', m)).toBeNull();
    expect(applyMedicine('antidote', m)).toMatch(/guéri/);
    applyMedicine('potion', m); expect(m.hp).toBe(21);
    m.moves[0].pp = 0; applyMedicine('ether', m, m.moves[0].id); expect(m.moves[0].pp).toBe(10);
    heal(m); expect(applyMedicine('fullrestore', m)).toBeNull();
  });
});

describe('contenu', () => {
  it('espèces, objets et dresseurs existent', () => {
    const groups = [encounters, encounters.surf, encounters.peche];
    for (const [biome, e] of groups.flatMap(g => [...Object.entries(g.biomes), ...Object.entries(g.places as typeof g.biomes)])) for (const { species: id } of e.mons) {
      const s = dex.species.get(id);
      expect(s.exists && s.num <= 649 && levelMoves(id, e.levels[0]).length > 0, `${biome} ${id}`).toBe(true);
      expect(dex.species.get(grown(id, 60)).exists).toBe(true);
    }
    for (const [a, b] of Object.entries(ITEMS)) for (const [c, d] of Object.entries(ITEMS)) if (a !== c) expect(b.num, `${a} ${c}`).not.toBe(d.num);
    for (const t of shop) for (const id of t.items) expect(id in ITEMS || dex.items.get(id).exists, id).toBe(true);
    for (const t of trainers) for (const k of t.tiers) for (const m of k.team) expect(dex.species.get(m.species).exists, m.species).toBe(true);
  });
  it('migre une sauvegarde v1 sans rien perdre', () => {
    const { dex: _d, home: _h, ...old } = save([mon('snivy', 12)]), raw = structuredClone(old) as Record<string, any>;
    raw.version = 1; raw.party[0].exp = 1728; delete raw.party[0].friendship; raw.box = [structuredClone(raw.party[0])];
    const s = parseSave(raw);
    expect(s).toMatchObject({ version: 3, dex: { snivy: 2 }, home: s.pos, money: 1000 });
    expect([s.party[0].exp, s.party[0].friendship, s.party[0].uid, s.box.length]).toEqual([expAt('snivy', 12), 70, raw.party[0].uid, 1]);
  });
});
