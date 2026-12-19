/** Resumes envoyes a Florian : contenu, compteurs, envoi (reseau simule), lecture. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMon } from '../src/game/mons.ts';
import { category, players, ranking, short, titles } from '../src/game/board.ts';
import { aceOf, parseSummary, STAT, summary, tally, type Summary } from '../src/game/summary.ts';
import type { Save } from '../src/game/types.ts';
import { Board, fileOf, push, readAll, report, setTold, TOKEN_FILE, told, tokenFor } from '../src/net/stats.ts';
import { parseSave } from '../src/save/schema.ts';

const save = (): Save => ({
  version: 3, playerId: 'abc', name: 'Léo', look: 'hero', colors: {}, createdAt: 5, updatedAt: 1, playSeconds: 61.7, pos: { map: 'atomia', x: 12, y: 34, dir: 'down' }, home: { map: 'atomia', x: 1, y: 1, dir: 'down' },
  dex: { pikachu: 2, eevee: 1 }, party: [{ ...createMon({ species: 'pikachu', level: 10 }, { id: 'abc', name: 'Léo' }, () => 0.5), nickname: 'Secret' }], box: [], bag: {}, money: 300, badges: ['x'], flags: {}, quests: {}, trades: { pending: [], done: [] },
});
const take = (s = save(), now = 99) => summary(s, { id: 'abc@d1', place: 'Valence', pack: 5, now });
const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
const now = () => Promise.resolve();

describe('résumé', () => {
  it('contient exactement ce qui est annoncé, rien de plus', () => {
    const s = take();
    expect(s).toEqual({ v: 1, id: 'abc@d1', name: 'Léo', at: 99, createdAt: 5, playSeconds: 62, badges: 1, league: 0, dex: { seen: 2, caught: 1 }, quests: { started: 0, done: 0 },
      look: 'hero', colors: {}, party: [{ species: 'pikachu', level: 10, shiny: s.party[0].shiny }], ace: { species: 'pikachu', level: 10, shiny: s.party[0].shiny, power: s.ace!.power }, shinies: s.party[0].shiny ? 1 : 0, legendaries: 0, box: 0, money: 300, place: 'Valence', battles: { since: 0, won: 0, lost: 0, caught: 0, duelsWon: 0, duelsLost: 0 }, pack: 5 });
    expect(JSON.stringify(s)).not.toContain('Secret');
  });
  it('compte les combats et les captures sans changer le format de sauvegarde', () => {
    const s = save();
    for (const [duel, o] of [[false, 'win'], [false, 'win'], [false, 'loss'], [false, 'caught'], [false, 'fled'], [true, 'win'], [true, 'loss'], [true, 'cancelled'], [true, 'tie']] as const) tally(s, duel, o, 1000 + s.flags[STAT.won]);
    expect(take(s).battles).toMatchObject({ won: 2, lost: 1, caught: 1, duelsWon: 1, duelsLost: 1 });
    const back = save(); tally(back, false, 'win', 7); tally(back, false, 'win', 8);
    expect(take(parseSave(JSON.parse(JSON.stringify(back)))).battles).toMatchObject({ since: 7, won: 2 });
  });
  it('se relit, et refuse ce qui est abîmé', () => {
    expect(parseSummary(JSON.parse(JSON.stringify(take())))).toEqual(take());
    for (const bad of [null, [], {}, { ...take(), v: 2 }, { ...take(), badges: '<b>' }, { ...take(), money: -1 }, { ...take(), look: '../x' }, { ...take(), ace: { species: 'x' } }, { ...take(), party: [{ species: 'nimportequoi', level: 1 }] }, { ...take(), dex: null }]) expect(() => parseSummary(bad)).toThrow();
    expect(parseSummary({ ...take(), name: 'x'.repeat(500), extra: 1 })).not.toHaveProperty('extra');
  });
});

describe('envoi', () => {
  it('le jeton ne sert que sur le site publié', () => {
    const pack = { has: (p: string) => p === TOKEN_FILE, bytes: () => new TextEncoder().encode(' jeton\r\n') };
    expect(tokenFor(pack, 'floriandaunay.github.io')).toBe('jeton');
    for (const h of ['localhost', '127.0.0.1', 'floriandaunay.github.io.exemple.fr', '']) expect(tokenFor(pack, h)).toBeNull();
    expect(tokenFor({ ...pack, has: () => false }, 'floriandaunay.github.io')).toBeNull();
  });
  it('un nom de fichier sans danger', () => { expect(fileOf('../../a b@é/c')).toBe('joueurs/______a_b___c.json'); });
  it('crée le fichier, puis le remplace', async () => {
    const f = vi.fn().mockResolvedValueOnce(reply(404)).mockResolvedValueOnce(reply(201)).mockResolvedValueOnce(reply(200, { sha: 's1' })).mockResolvedValueOnce(reply(200));
    expect([await push('j', take(), f, now), await push('j', take(), f, now)]).toEqual(['ok', 'ok']);
    const sent = [1, 3].map(i => JSON.parse(f.mock.calls[i][1].body));
    expect(sent.map(x => x.sha)).toEqual([undefined, 's1']);
    expect(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(sent[0].content), c => c.charCodeAt(0))))).toEqual(take());
  });
  it('relit et réessaie si quelqu’un écrit en même temps, trois fois au plus', async () => {
    const f = vi.fn(async (_: unknown, i?: RequestInit) => i?.method === 'PUT' ? reply(f.mock.calls.length < 4 ? 409 : 200) : reply(200, { sha: 's' }));
    expect(await push('j', take(), f as unknown as typeof fetch, now)).toBe('ok');
    const always = vi.fn(async (_: unknown, i?: RequestInit) => i?.method === 'PUT' ? reply(409) : reply(200, { sha: 's' }));
    expect(await push('j', take(), always as unknown as typeof fetch, now)).toBe('plus-tard');
    expect(always).toHaveBeenCalledTimes(6);
  });
  it('s’arrête sur un jeton refusé, se tait hors ligne', async () => {
    expect(await push('j', take(), vi.fn(async () => reply(401)), now)).toBe('refuse');
    expect(await push('j', take(), vi.fn().mockResolvedValueOnce(reply(404)).mockResolvedValueOnce(reply(404)), now)).toBe('refuse');
    expect(await push('j', take(), vi.fn().mockRejectedValue(new TypeError('réseau')), now)).toBe('plus-tard');
  });

  describe('au fil du jeu', () => {
    const box = new Map<string, string>();
    beforeEach(() => { vi.useFakeTimers(); box.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) }); });
    afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
    const run = (send: () => Promise<'ok' | 'refuse' | 'plus-tard'>) => { const s = save(), f = vi.fn(send); return { s, f, stop: report('j', () => take(s, Date.now()), f) }; };
    const min = (n: number) => vi.advanceTimersByTimeAsync(n * 60_000);

    it('tout le monde participe, message lu ou non', async () => {
      const { f, stop } = run(async () => 'ok');
      expect(told()).toBe(false); await min(3); expect(f).toHaveBeenCalledTimes(1); stop();
      setTold(); expect(told()).toBe(true);
    });
    it('envoie ce qui change, sinon une fois par heure', async () => {
      const { s, f, stop } = run(async () => 'ok');
      await min(3); expect(f).toHaveBeenCalledTimes(1);
      s.playSeconds += 600; await min(20); expect(f).toHaveBeenCalledTimes(1);
      s.money++; await min(10); expect(f).toHaveBeenCalledTimes(2);
      await min(61); expect(f).toHaveBeenCalledTimes(3);
      stop(); s.money++; await min(60); expect(f).toHaveBeenCalledTimes(3);
    });
    it('aucune panne n’arrête l’envoi : refus espacés, réseau, erreur imprévue', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const a = run(async () => 'refuse'), b = run(async () => 'plus-tard'), c = run(async () => { throw new Error('imprévu'); });
      await min(60); expect(a.f).toHaveBeenCalledTimes(1); expect(b.f.mock.calls.length).toBeGreaterThan(3); expect(c.f.mock.calls.length).toBeGreaterThan(3);
      await min(10); expect(a.f).toHaveBeenCalledTimes(2); for (const x of [a, b, c]) x.stop();
      vi.restoreAllMocks();
    });
  });
});

describe('classement', () => {
  const p = (id: string, more: Partial<Summary> = {}): Summary => ({ ...take(), id, name: id, ...more }), ids = (l: { s: Summary }[]) => l.map(r => r.s.id), prog = category('progression');
  it('l’Ace est le plus fort en statistiques réelles, pas forcément le plus haut niveau', () => {
    const m = (species: string, level: number) => createMon({ species, level }, { id: 'a', name: 'A' });
    expect(aceOf([m('magikarp', 60), m('garchomp', 58), m('pidgey', 59)])).toMatchObject({ species: 'garchomp', level: 58 });
    expect(aceOf([])).toBeNull();
  });
  it('les trois premiers et moi, ou le quatrième si j’y suis déjà', () => {
    const list = ranking([1, 2, 3, 4, 5, 6].map(n => p(`j${n}`, { badges: 8 - n })), prog);
    expect([ids(short(list, 'j6')), ids(short(list, 'j2')), ids(short(list, 'j4')), ids(short(list.slice(0, 2), 'j1'))]).toEqual([['j1', 'j2', 'j3', 'j6'], ['j1', 'j2', 'j3', 'j4'], ['j1', 'j2', 'j3', 'j4'], ['j1', 'j2']]);
    expect(short(list, 'j6').map(r => r.rank)).toEqual([1, 2, 3, 6]);
  });
  it('Badges, puis Ligue, puis Pokédex, puis le plus rapide', () => {
    const l = [p('a', { badges: 8, playSeconds: 9 }), p('b', { badges: 8, league: 1 }), p('c', { badges: 8, playSeconds: 5 }), p('d', { badges: 7, dex: { seen: 600, caught: 600 } }), p('e', { badges: 8, dex: { seen: 9, caught: 9 } })];
    expect(ids(ranking(l, prog))).toEqual(['b', 'e', 'c', 'a', 'd']);
  });
  it('une ligne par partie, la mienne toujours à jour', () => {
    const l = players([p('x@1', { at: 1 }), p('x@2', { at: 5 }), p('moi@1', { badges: 0 })], p('moi@9', { badges: 3 }));
    expect(l.map(s => [s.id, s.badges])).toEqual([['x@2', 1], ['moi@9', 3]]);
  });
  it('un titre par catégorie, jamais pour un zéro ni tout seul', () => {
    const t = titles([p('a', { shinies: 0 }), p('b', { shinies: 0, quests: { started: 3, done: 3 } })]);
    expect([...t.values()].flat().map(c => c.id)).not.toContain('chromatiques');
    expect(t.get('b')!.map(c => c.id)).toContain('quetes');
    expect(titles([p('a')]).size).toBe(0);
  });
});

describe('lecture', () => {
  it('ne relit que ce qui a changé', async () => {
    const f = vi.fn(async (u: unknown) => String(u).endsWith('/joueurs') ? reply(200, [{ name: 'a.json', type: 'file', sha: 's1' }]) : file(JSON.stringify(take()))), known = new Map();
    for (let i = 0; i < 3; i++) expect((await readAll('j', f as unknown as typeof fetch, known)).list).toHaveLength(1);
    expect(f).toHaveBeenCalledTimes(4);
  });
  const file = (text: string) => reply(200, { content: btoa(Array.from(new TextEncoder().encode(text), b => String.fromCharCode(b)).join('')).replace(/(.{60})/g, '$1\n') });
  it('lit les bons fichiers et compte les abîmés', async () => {
    const f = vi.fn(async (u: unknown) => { const p = String(u); return p.endsWith('/joueurs') ? reply(200, ['a.json', 'b.json', 'c.json', 'lisez.md'].map(name => ({ name, sha: name, type: 'file' }))) : file(p.endsWith('a.json') ? JSON.stringify(take()) : p.endsWith('b.json') ? '{' : '{"v":1}'); });
    expect(await readAll('j', f as unknown as typeof fetch)).toEqual({ list: [take()], broken: 2 });
  });
  it('garde la dernière liste connue pendant une panne, sans jamais lever d’erreur', async () => {
    let mode = 'ok';
    vi.stubGlobal('fetch', vi.fn(async (u: unknown) => {
      const p = String(u);
      if (mode === 'hors-ligne') throw new TypeError('réseau');
      if (mode === 'page') return new Response('<html>', { status: 200 });
      if (p.endsWith('/joueurs')) return reply(200, ['a.json', 'b.json'].map(name => ({ name, sha: name + mode, type: 'file' })));
      return mode === 'moitie' && p.endsWith('b.json') ? reply(500) : file(JSON.stringify({ ...take(), id: p.slice(-6, -5) }));
    }));
    const b = new Board('j'), ids = () => b.list.map(s => s.id).sort();
    for (const [m, error] of [['ok', false], ['hors-ligne', true], ['page', true], ['moitie', false]] as const) { mode = m; await b.refresh(); expect([m, ids(), b.error]).toEqual([m, ['a', 'b'], error]); }
    vi.unstubAllGlobals();
  });
  it('distingue le dossier vide du mauvais jeton', async () => {
    expect(await readAll('j', vi.fn().mockResolvedValueOnce(reply(404)).mockResolvedValueOnce(reply(200, [])))).toEqual({ list: [], broken: 0 });
    await expect(readAll('j', vi.fn(async () => reply(404)))).rejects.toThrow(/ne voit pas/);
    await expect(readAll('j', vi.fn(async () => reply(401)))).rejects.toThrow(/refusé/);
  });
});
