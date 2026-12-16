/** Le contenu se tient : chaque quete se finit, chaque nom existe, et rien n'est hors d'atteinte. */
import { describe, expect, it } from 'vitest';
import itemsJson from '../content/items.json';
import questsJson from '../content/quests.json';
import trainersJson from '../content/trainers.json';
import { dex } from '../src/game/mons.ts';
import { doorOf, KINDS, MAPS } from '../src/game/places.ts';
import { newGame } from '../src/game/start.ts';
import { advanceQuests, check, MILESTONES, objective, runScript } from '../src/game/quests.ts';
import { FLAGS } from '../src/game/atomic.ts';
import { scriptFor } from '../src/game/trainers.ts';
import { CUPS } from '../src/game/cups.ts';
import { conclude, free, GUARDIANS, legend, RUNAWAYS } from '../src/game/legends.ts';
import type { Command, Condition, Quest, Save, Trainer } from '../src/game/types.ts';
import { DELTA, reachable, World } from '../src/world/map.ts';

const quests = questsJson as Quest[], trainers = trainersJson as Trainer[], npcs = Object.values(MAPS).flatMap(m => m.npcs), things = Object.values(MAPS).flatMap(m => m.props.flatMap(p => p.script ?? []));
const of = (id: string) => trainers.find(t => t.id === id)!;
const flat = (list: Command[]): Command[] => list.flatMap(c => [c, ...'if' in c ? [...flat(c.then), ...flat(c.else ?? [])] : 'ask' in c ? c.options.flatMap(o => flat(o.then)) : 'battle' in c ? flat(c.win ?? []) : []]);
const script = (n: typeof npcs[number]) => n.script ?? scriptFor(of(n.trainer!));
const conditions = (c: Condition): Condition[] => [c, ...'all' in c ? c.all.flatMap(conditions) : 'any' in c ? c.any.flatMap(conditions) : 'not' in c ? conditions(c.not) : []];

/** Un joueur qui parle a tout le monde, gagne tous ses combats et ne ferme jamais une porte. */
async function play(badges: number): Promise<{ save: Save; gifts: string[] }> {
  const save = { name: 'Flo', badges: Array(badges).fill('x'), flags: {}, quests: {}, bag: { antidote: 1 }, money: 0, party: [] } as unknown as Save, gifts: string[] = [];
  const map = MAPS.atomia, w = new World(map, KINDS), guards = new Set(map.npcs.filter(n => n.id.startsWith('garde-') && check(n.when!, save)).map(n => `${n.x},${n.y}`));
  const seen = reachable(w, map.spawns[0].x, map.spawns[0].y, (x, y) => guards.has(`${x},${y}`));
  const near = map.npcs.filter(n => Object.values(DELTA).some(([dx, dy]) => seen[(n.y + dy) * map.width + n.x + dx]));
  // Les maisons dont la porte s'atteint : leurs habitants, et les meubles qui font quelque chose.
  const homes = Object.values(MAPS).filter(m => { const d = m.house && doorOf(m.id); return d && (d.map === 'souterrain' ? badges >= 7 : seen[d.y * map.width + d.x]); });
  const people = [...near, ...badges >= 7 ? [...MAPS.souterrain.npcs, ...MAPS.fonds.npcs] : [], ...homes.flatMap(m => m.npcs)].map(n => ({ when: n.when, script: script(n) })).concat(homes.flatMap(m => m.props.flatMap(p => p.script && !KINDS[p.model].lift ? [{ when: undefined, script: p.script }] : [])))
    // Les decors de la region qui font avancer une quete, et les legendaires, des que tout est accessible.
    .concat(badges >= 7 ? ['atomia', 'souterrain', 'fonds'].flatMap(m => MAPS[m].props.flatMap(p => p.script ? [{ when: undefined, script: p.script }] : [])) : [])
    .concat(badges >= 7 ? [...GUARDIANS.map(g => ({ when: g.wake ? { all: [g.when!, g.wake] } : g.when, script: [{ legend: g.id }] })), ...RUNAWAYS.map(r => ({ when: r.when, script: [{ legend: r.id }] }))] : []);
  for (let before = '', turn = 0; before !== JSON.stringify(save); turn++) {
    if (turn > 60) throw new Error('un script change la partie sans fin');
    before = JSON.stringify(save);
    for (const n of people) {
      if (n.when && !check(n.when, save)) continue;
      await runScript(n.script, { save, say: async () => {}, heal() {}, shop: async () => {}, battle: async () => true, changed() { advanceQuests(quests, save); }, receive: s => { gifts.push(s); }, legend: async id => { if (!free(id, save)) return false; const foe = legend(id, save); conclude(id, 'caught', foe, save, 0); save.party = [...save.party ?? [], foe]; return true; }, ask: async (_, list) => Math.max(0, list.indexOf('Sept')), go: async () => {} });
      advanceQuests(quests, save);
    }
  }
  return { save, gifts };
}
/** Quetes de legendaires : il faut descendre sous terre ou sous l'eau, ou attendre la fin d'une autre. */
const DEEP = ['eclairs', 'freres', 'geants', 'forge', 'temps', 'chant', 'mers', 'nuits', 'coeur'];
/** L'infiltration de la Team Atomic demande des Pokemon a livrer : jouee a part, dans atomic.test.ts. */
const given = quests.filter(q => !q.auto && q.id !== 'infiltre').map(q => q.id);
const done = (s: Save) => quests.filter(q => (s.quests[q.id] ?? -1) >= q.steps.length).map(q => q.id).sort();

describe('contenu', () => {
  it('une nouvelle partie commence par « Premiers pas », dont chaque étape se franchit en jouant', () => {
    const s = newGame({ name: 'Flo', look: 'pt-m', colors: {}, starter: 'shinx', spawn: 0 }), seen: (string | null)[] = [], next = () => { advanceQuests(quests, s); seen.push(objective(quests, s)); };
    next();
    s.flags['veilleuse.prairies'] = 1; next();
    s.party.push(s.party[0]); next();
    s.flags['battu.route1-tom'] = 1; next();
    s.quests.reaction = 0; next();
    s.badges.push('alluvial'); next();
    expect(seen.slice(0, 5).every(Boolean) && new Set(seen).size).toBe(6);
    expect([seen[5], s.quests['premiers-pas']]).toEqual([null, 5]);
  });
  it('toutes les quêtes commencées sans badge se finissent sans badge', async () => {
    const { save } = await play(0);
    expect(done(save)).toEqual(Object.keys(save.quests).filter(q => q !== 'infiltre').sort());
    expect(done(save)).toEqual(['cahier', 'camp', 'colis', 'fossile', 'magasin', 'peluche', 'reaction', 'remede', 'reperage', 'reportage']);
    expect(save.bag.antidote).toBeUndefined();
  });
  it('avec 4 badges, toutes les quêtes se finissent et les Pokémon offerts ne le sont qu’une fois', async () => {
    const { save, gifts } = await play(4);
    expect(done(save)).toEqual(given.filter(id => ![...DEEP, 'noyau', 'ligue', 'mega'].includes(id)).sort());
    expect(gifts.sort()).toEqual(['archen', 'eevee']);
  });
  it('avec 7 badges, le quartier général s’ouvre et l’histoire se finit', async () => {
    const { save, gifts } = await play(7);
    expect(done(save)).toEqual(given.filter(id => id !== 'ligue').sort());
    expect(gifts.sort()).toEqual(['archen', 'eevee', 'larvesta']);
    expect(save.bag.masterball).toBe(1);
  });
  it('avec 8 badges, la Ligue se gagne et toutes les quêtes sont finies', async () => {
    const { save } = await play(8);
    expect(done(save)).toEqual([...given].sort());
    expect(save.flags['ligue.victoires']).toBeGreaterThan(0);
  });
  it('chaque drapeau attendu est posé quelque part', () => {
    const cups = CUPS.flatMap(c => [...c.first, ...c.again]), all = [...npcs.flatMap(n => flat(script(n))), ...flat(things), ...flat(cups), ...trainers.flatMap(t => flat(t.win ?? []))], set = new Set(['serie.rival', ...Object.values(FLAGS), ...[...GUARDIANS, ...RUNAWAYS].map(l => `legende.${l.id}.vu`), ...Object.keys(MILESTONES), ...all.flatMap(c => 'set' in c ? [c.set] : 'add' in c ? [c.add] : 'battle' in c ? [`battu.${c.battle}`] : [])]);
    const wanted = [...quests.flatMap(q => q.steps.map(s => s.done)), ...npcs.flatMap(n => n.when ? [n.when] : []), ...CUPS.map(c => c.needs), ...[...GUARDIANS, ...RUNAWAYS].flatMap(g => [g.when, 'wake' in g ? g.wake : undefined].flatMap(x => x ? [x] : [])), ...all.flatMap(c => 'if' in c ? [c.if] : [])].flatMap(conditions);
    for (const c of wanted) if ('flag' in c) expect(set.has(c.flag), c.flag).toBe(true); else if ('quest' in c) expect(quests.some(q => q.id === c.quest), c.quest).toBe(true);
    for (const c of all) {
      const item = 'give' in c ? c.give : 'take' in c ? c.take : 'find' in c ? c.find : null;
      if (item) expect(item in itemsJson || dex.items.get(item).exists, item).toBe(true);
      if ('mon' in c) expect(dex.species.get(c.mon).exists, c.mon).toBe(true);
      if ('battle' in c) expect(of(c.battle), c.battle).toBeTruthy();
      if ('go' in c) expect(MAPS[c.go]?.house, c.go).toBeTruthy();
      if ('quest' in c) expect(quests.some(q => q.id === c.quest), c.quest).toBe(true);
    }
  });
  it('identifiants uniques, équipes valides et niveaux croissants', () => {
    for (const m of Object.values(MAPS)) expect(new Set(m.npcs.map(n => n.id)).size, m.id).toBe(m.npcs.length);
    expect(new Set(trainers.map(t => t.id)).size).toBe(trainers.length);
    for (const t of trainers) {
      let last = 0;
      for (const k of t.tiers) {
        expect(k.team.length > 0 && k.team.length <= 6, t.id).toBe(true);
        for (const m of k.team) { const s = dex.species.get(m.species); expect(s.exists && s.num <= 649 && m.level <= 100, `${t.id} ${m.species}`).toBe(true); }
        const top = Math.max(...k.team.map(m => m.level));
        expect(top, t.id).toBeGreaterThan(last);
        last = top;
      }
    }
  });
});
