import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mon, Quest, Save, Trainer } from '../src/game/types.ts';
import { createMon, heal, maxHp, speciesNum } from '../src/game/mons.ts';
import { LEVEL_CURVE, teamFor } from '../src/game/trainers.ts';
import { advanceQuests, runScript } from '../src/game/quests.ts';
import { parseSave } from '../src/save/schema.ts';
import { Store } from '../src/save/store.ts';
import { outfitId, PROTAGONISTS, readOutfit } from '../src/world/outfit.ts';
import { isLocked, samePlayer, Trades, type TradeMsg } from '../src/net/trade.ts';
import { BattleEngine, pickChoice } from '../src/battle/engine.ts';

import atomia from '../content/maps/atomia.json';
import kindsJson from '../content/props.json';
import { DELTA, reachable, validateMap, World, type GameMap, type PropKind } from '../src/world/map.ts';

const kinds = kindsJson as unknown as Record<string, PropKind>;
const ot = { id: 'a', name: 'Flo' };
const save = (id: string, party: Mon[] = []): Save => ({
  version: 3, playerId: id, name: id, look: 'hero', colors: {}, createdAt: 1, updatedAt: 1, playSeconds: 0, pos: { map: 'atomia', x: 1, y: 1, dir: 'down' },
  dex: {}, home: { map: 'atomia', x: 1, y: 1, dir: 'down' }, party, box: [], bag: {}, money: 0, badges: [], flags: {}, quests: {}, trades: { pending: [], done: [] },
});
const mon = (species: string, level = 10) => createMon({ species, level }, ot);
const uids = (s: Save) => [...s.party, ...s.box].map(m => m.uid).sort();

describe('sauvegarde', () => {
  let n = 0, store: Store;
  beforeEach(async () => { store = await Store.open(`t${n++}`); });

  it('relit exactement ce qui a été écrit', async () => {
    const s = save('a', [mon('snivy')]);
    await store.write(s);
    expect((await store.load()).save).toEqual(s);
  });
  it('refuse un fichier invalide ou trop récent', () => {
    expect(() => parseSave({ hello: 1 })).toThrow();
    expect(() => parseSave({ ...save('a'), version: 99 })).toThrow(/récente/);
    expect(() => parseSave({ ...save('a'), party: [{ uid: 'x' }] })).toThrow(/équipe/);
  });
  it("n'écrit jamais une partie invalide", async () => {
    const s = save('a'); await store.write(s);
    await expect(store.write({ ...s, party: null as never })).rejects.toThrow(/équipe/);
    expect((await store.load()).save).toEqual(s);
  });
  it('reprend la copie la plus récente si la dernière est illisible, et garde le fichier abîmé', async () => {
    const day = 86_400_000, s = save('a'), name = `t${n - 1}`;
    await store.write(s, day); s.money = 50; await store.write(s, 2 * day); s.money = 90; await store.write(s, 3 * day);
    const db = await new Promise<IDBDatabase>(ok => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); });
    await new Promise<void>(ok => {
      const tx = db.transaction('saves', 'readwrite');
      for (const k of ['current', 'day-1970-01-04']) tx.objectStore('saves').put({ at: 3 * day, save: { version: 1 } }, k);
      tx.oncomplete = () => ok();
    });
    const r = await store.load();
    expect(r.save?.money).toBe(50);
    expect(r.errors.length).toBeGreaterThan(0);
    await store.write(r.save!, 3 * day + 2000);
    const keys = await new Promise<IDBValidKey[]>(ok => { const q = db.transaction('saves').objectStore('saves').getAllKeys(); q.onsuccess = () => ok(q.result); });
    expect(keys).toContain(`broken-${3 * day + 2000}`);
  });
  it('reprend la copie de sortie si elle est plus récente, sauf après un import', async () => {
    const mem = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } });
    const s = save('a');
    await store.write(s, 1000); s.money = 7; store.writeOnExit(s, 2000);
    expect((await store.load()).save?.money).toBe(7);
    s.money = 8; await store.write(s, 3000);
    expect((await store.load()).save?.money).toBe(8);
    store.writeOnExit(s, 4000); await store.replace(save('importée'), 5000);
    expect((await store.load()).save?.name).toBe('importée');
    vi.unstubAllGlobals();
  });
  it("garde l'ancienne partie lors d'un import", async () => {
    await store.write(save('ancien')); await store.replace(save('nouveau'));
    expect((await store.load()).save?.name).toBe('nouveau');
    expect((await store.backups()).map(b => b.save.name)).toContain('ancien');
  });
});

describe('emplacements et apparence', () => {
  it('garde trois parties séparées', async () => {
    const store = await Store.open('slots');
    for (const n of [1, 2, 3]) { store.slot = n; expect((await store.load()).save).toBeNull(); await store.write(save(`p${n}`)); }
    for (const n of [1, 2, 3]) { store.slot = n; expect((await store.load()).save?.name).toBe(`p${n}`); expect((await store.backups()).every(b => b.save.name === `p${n}`)).toBe(true); }
  });
  it('efface un emplacement sans perdre la partie, et sans toucher aux autres', async () => {
    const mem = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } });
    const store = await Store.open('erase'), s = save('b');
    await store.write(save('a')); store.slot = 2; await store.write(s, 1000); s.money = 7; store.writeOnExit(s, 2000);
    await store.erase(3000);
    expect(await store.load()).toEqual({ save: null, from: null, errors: [] });
    expect((await store.backups()).map(b => b.save.money)).toContain(7);
    store.slot = 1; expect((await store.load()).save?.name).toBe('a');
    store.slot = 2; await store.write(save('c'), 4000); expect((await store.load()).save?.name).toBe('c');
    vi.unstubAllGlobals();
  });
  it('reprend une partie de la version 2 avec la même apparence', () => {
    for (const look of ['hero', 'heroine']) { const { colors: _, ...old } = save('a'); expect(parseSave({ ...old, version: 2, look })).toEqual({ ...save('a'), look }); }
    expect(() => parseSave({ ...save('a'), look: 'inconnu' })).toThrow(/apparence/);
    expect(() => parseSave({ ...save('a'), colors: { tete: 'rouge' } })).toThrow(/apparence/);
  });
  it('transporte une tenue en un seul texte', () => {
    for (const [look, p] of Object.entries(PROTAGONISTS)) {
      const colors = Object.fromEntries(Object.keys(p.colors).map(k => [k, '#123456'])), id = outfitId(look, colors);
      expect(id.length).toBeLessThan(200);
      expect(readOutfit(id)).toEqual({ look, colors });
      expect(outfitId(look, Object.fromEntries(Object.entries(p.colors).map(([k, [, c]]) => [k, c])))).toBe(look);
    }
    expect(readOutfit('../x~tete:zzzzzz').look).toBe('pt-m');
  });
});

describe('échange', () => {
  it('reconnaît le partenaire d’un échange en attente, avant comme après les identifiants par navigateur', () => {
    expect(samePlayer('abc', 'abc@poste1')).toBe(true);
    expect(samePlayer('abc@poste1', 'abc@poste1')).toBe(true);
    expect(samePlayer('abc@poste1', 'abc@poste2')).toBe(false);
    expect(samePlayer('abc', 'abcd@poste1')).toBe(false);
  });

  /** Deux joueurs relies par un fil que l'on peut couper apres n messages. */
  function pair(cutAfter = Infinity) {
    const A = save('A', [mon('snivy')]), B = save('B', [mon('tepig')]);
    const all = [...uids(A), ...uids(B)].sort();
    const wire: { to: string; from: string; msg: TradeMsg }[] = [];
    let sent = 0, limit = cutAfter;
    const disk: Record<string, Save> = {};
    const make = (me: Save): Trades => new Trades(me, {
      send: (to, msg) => { if (sent++ < limit) wire.push({ to, from: me.playerId, msg: structuredClone(msg) }); },
      persist: async () => { disk[me.playerId] = structuredClone(me); }, changed: () => {},
    });
    const t: Record<string, Trades> = { A: make(A), B: make(B) }, s: Record<string, Save> = { A, B };
    const pump = async () => { while (wire.length) { const w = wire.shift()!; await t[w.to].receive(w.from, w.msg); } };
    const restart = () => { wire.length = 0; limit = Infinity; for (const k of ['A', 'B']) { if (disk[k]) s[k] = parseSave(disk[k]); t[k] = make(s[k]); } };
    const trade = async () => {
      t.A.open('x', 'B', 'B'); t.B.open('x', 'A', 'A');
      t.A.offer(s.A.party[0]); t.B.offer(s.B.party[0]); await pump();
      await t.A.accept(); await pump(); await t.B.accept(); await pump();
    };
    return { t, s, pump, restart, trade, all };
  }

  it('échange les deux Pokémon', async () => {
    const p = pair(); await p.trade();
    expect(p.s.A.party[0].species).toBe('tepig'); expect(p.s.B.party[0].species).toBe('snivy');
    expect(p.s.A.trades.pending).toEqual([]); expect(p.t.A.session?.state).toBe('done');
  });
  it('ne perd ni ne double rien, quel que soit le moment de la coupure', async () => {
    for (let cut = 0; cut <= 8; cut++) {
      const p = pair(cut); await p.trade(); p.restart();
      p.t.A.peerJoined('B'); p.t.B.peerJoined('A'); await p.pump();
      expect([...uids(p.s.A), ...uids(p.s.B)].sort(), `coupure après ${cut} messages`).toEqual(p.all);
      expect(p.s.A.trades.pending.length + p.s.B.trades.pending.length).toBe(0);
    }
  });
  it('changer une offre annule les acceptations', async () => {
    const p = pair(); p.s.B.party.push(mon('oshawott'));
    p.t.A.open('x', 'B', 'B'); p.t.B.open('x', 'A', 'A');
    p.t.A.offer(p.s.A.party[0]); p.t.B.offer(p.s.B.party[0]); await p.pump();
    await p.t.A.accept(); p.t.B.offer(p.s.B.party[1]); await p.pump();
    expect(p.t.A.session?.iAccept).toBe(false); expect(p.s.A.trades.pending).toEqual([]);
  });
  it('verrouille un Pokémon dont l’échange est en attente', async () => {
    const p = pair(5); await p.trade();
    const waiting = [p.s.A, p.s.B].filter(s => s.trades.pending.length);
    for (const s of waiting) expect(isLocked(s, s.trades.pending[0].give)).toBe(true);
  });
});

describe('combat 5G', () => {
  const run = (seed: number) => {
    const team = (names: string[]) => names.map(s => { const m = createMon({ species: s, level: 20, nature: 'hardy', gender: 'M' }, ot, () => 0.5); return m; });
    const a = team(['snivy', 'pikachu']), b = team(['tepig', 'oshawott']);
    const e = new BattleEngine({ p1: { name: 'A', team: a }, p2: { name: 'B', team: b } }, [seed, 2, 3, 4]);
    const log: string[] = [];
    for (let i = 0; i < 300 && !e.over; i++) {
      for (const [id, tm] of [['p1', a], ['p2', b]] as const) if (!e.view(id).waiting) expect(e.choose(id, pickChoice(e, id, tm))).toBe(true);
      log.push(...e.drainLog('p1'));
    }
    e.writeBack('p1'); e.writeBack('p2');
    return { e, a, b, log };
  };
  it('va au bout, désigne un vainqueur et reporte les PV', () => {
    const { e, a, b } = run(7);
    expect(e.over).toBe(true);
    const [win, lose] = e.winner === 'p1' ? [a, b] : [b, a];
    expect(lose.every(m => m.hp === 0)).toBe(true);
    expect(win.some(m => m.hp > 0)).toBe(true);
    expect(win.some(m => m.moves.some(x => x.pp < createMon({ species: m.species, level: 20, moves: [x.id] }, ot).moves[0].pp))).toBe(true);
  });
  it('est identique chez les deux joueurs avec la même graine', () => { expect(run(9).log).toEqual(run(9).log); });
  it('tient compte des PV et PP de départ', () => {
    const a = mon('snivy', 20), b = mon('tepig', 20); a.hp = 5; a.moves[0].pp = 3;
    const v = new BattleEngine({ p1: { name: 'A', team: [a] }, p2: { name: 'B', team: [b] } }, [1, 2, 3, 4]).view('p1');
    expect(v.hp).toBe(5); expect(v.moves[0].pp).toBe(3); expect(v.maxHp).toBe(maxHp(a));
  });
  it('soigne et connaît les numéros nationaux', () => {
    const m = mon('genesect', 50); m.hp = 1; heal(m);
    expect(m.hp).toBe(maxHp(m)); expect(speciesNum('genesect')).toBe(649);
  });
});

describe('progression', () => {
  const trainer: Trainer = { id: 't', name: 'T', class: 'Champion', char: 'pl105', money: 0, tiers: [
    { badges: 4, team: [{ species: 'lucario', level: 38, moves: [] }, { species: 'machamp', level: 39, moves: [] }] },
    { badges: 0, team: [{ species: 'riolu', level: 14, moves: [] }] }] };
  it('change la composition selon les badges et ajuste les niveaux entre paliers', () => {
    expect(teamFor(trainer, 0)).toMatchObject([{ species: 'riolu', level: 14 }]);
    expect(teamFor(trainer, 2)[0].level).toBe(14 + LEVEL_CURVE[2] - LEVEL_CURVE[0]);
    expect(teamFor(trainer, 4).map(m => m.species)).toEqual(['lucario', 'machamp']);
  });
  it('franchit les étapes déjà remplies et exécute un script', async () => {
    const s = save('a');
    const q: Quest = { id: 'q', title: 'Q', steps: [{ text: '1', done: { flag: 'x' } }, { text: '2', done: { item: 'potion' } }, { text: '3', done: { badges: 1 } }] };
    const said: string[] = [];
    await runScript([{ quest: 'q' }, { say: 'Salut {joueur}' }, { give: 'potion' }, { battle: 'b', win: [{ set: 'x' }] }], {
      save: s, say: async t => { said.push(t); }, heal() {}, shop: async () => {}, battle: async () => true, changed() {} });
    expect(said).toEqual(['Salut a']);
    advanceQuests([q], s);
    expect(s.quests.q).toBe(2);
  });
});

describe('région d’Atomia', () => {
  const map = atomia as unknown as GameMap, w = new World(map, kinds), spot = (name: string) => map.places.find(p => p.name === name)!;
  const gyms = (badges: number) => {
    const guards = new Set(map.npcs.filter(n => n.when && 'not' in n.when && 'badges' in n.when.not && badges < n.when.not.badges).map(n => `${n.x},${n.y}`));
    return map.spawns.map(s => {
      const seen = reachable(w, s.x, s.y, (x, y) => guards.has(`${x},${y}`));
      return map.places.filter(p => p.kind === 'gym' && seen[p.y * map.width + p.x]).length;
    });
  };
  it('est valide', () => { expect(validateMap(map, kinds)).toEqual([]); });
  it('ouvre 4 arènes au départ et les 8 avec 4 badges, depuis chaque point de départ', () => {
    expect(gyms(0)).toEqual([4, 4]);
    expect(gyms(4)).toEqual([8, 8]);
  });
  it('laisse sauter un rebord d’un niveau dans tous les sens, jamais le remonter ni sauter plus haut', () => {
    const row = (c: string) => c.repeat(3), mini: GameMap = { ...map, width: 3, height: 4, terrain: Array(4).fill(row('.')), biomes: Array(4).fill(row('g')), cover: Array(4).fill(row('.')), areas: Array(4).fill(row('.')), heights: [row('4'), '211', row('1'), row('1')], props: [], npcs: [], spawns: [], places: [] };
    const m = new World(mini, kinds);
    expect([m.move(0, 1, 'down'), m.move(0, 1, 'right'), m.move(0, 2, 'up'), m.move(1, 1, 'left'), m.move(0, 0, 'down'), m.move(1, 2, 'down')]).toEqual(['jump', 'jump', null, null, null, 'walk']);
  });
  it('bloque la mer et les falaises', () => {
    const p = spot('Bourg Hydrogène');
    expect(w.open(0, 0)).toBe(false);
    for (const dir of Object.keys(DELTA) as (keyof typeof DELTA)[]) expect(w.move(p.x, p.y, dir)).toBe('walk');
  });
});
