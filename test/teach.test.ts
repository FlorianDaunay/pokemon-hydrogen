/** CT, Maitre des capacites et Ressouvenir. */
import { describe, expect, it } from 'vitest';
import itemsJson from '../content/items.json';
import rayons from '../content/rayons.json';
import trainers from '../content/trainers.json';
import { buy, pocket, sell, useItem } from '../src/game/bag.ts';
import { createMon, dex, machines, remindable } from '../src/game/mons.ts';
import { MAPS } from '../src/game/places.ts';
import { check, runScript, type ScriptHost } from '../src/game/quests.ts';
import { newGame } from '../src/game/start.ts';
import { TUTORS, tutorOffer } from '../src/game/teach.ts';
import type { Command, Mon, Save } from '../src/game/types.ts';

const items = itemsJson as Record<string, { num: number; teach?: string; price: number }>;
const cts = Object.keys(items).filter(id => /^ct\d\d$/.test(id));
const ot = { id: 'x', name: 'Flo' };
const mon = (species: string, level: number, moves?: string[]): Mon => createMon({ species, level, moves }, ot);
const start = (): Save => newGame({ name: 'Flo', look: 'pt-m', colors: {}, starter: 'shinx', spawn: 0 });
const npcs = Object.values(MAPS).flatMap(m => m.npcs);
const npc = (id: string) => npcs.find(n => n.id === id)!;
const flat = (cs: Command[]): Command[] => cs.flatMap(c => [c, ...'if' in c ? flat([...c.then, ...c.else ?? []]) : 'ask' in c ? flat(c.options.flatMap(o => o.then)) : 'battle' in c ? flat(c.win ?? []) : []]);

/** Parle a un PNJ ; chaque reponse est un debut de texte de l'option voulue. */
async function talk(s: Save, id: string, answers: string[]): Promise<string[]> {
  const said: string[] = [], n = npc(id);
  const host: ScriptHost = {
    save: s, say: async t => { said.push(t); }, heal() {}, shop: async () => {}, battle: async () => true, changed() {},
    ask: async (q, list) => { const want = answers.shift(), i = list.findIndex(l => want !== undefined && l.startsWith(want)); if (i < 0) throw new Error(`« ${want} » absent de : ${q} ${list.join(' | ')}`); said.push(q); return i; },
  };
  if (n.when && !check(n.when, s)) throw new Error(`${id} absent`);
  await runScript(n.script ?? [], host);
  expect(answers, `réponses non utilisées chez ${id}`).toEqual([]);
  return said;
}

describe('CT', () => {
  it('les 92 CT, avec les numéros d’objet du pack, chacune trouvable une seule fois', () => {
    expect(cts.length).toBe(92);
    for (const [i, id] of cts.entries()) {
      expect(items[id].num, id).toBe(328 + i);
      expect(dex.moves.get(items[id].teach!).exists, id).toBe(true);
    }
    const shelves = Object.values(rayons as Record<string, { items: string[] }>).flatMap(r => r.items);
    const placed = [...shelves, ...[...npcs.flatMap(n => flat(n.script ?? [])), ...trainers.flatMap(t => flat((t.win ?? []) as Command[]))].flatMap(c => 'find' in c ? [c.find] : 'give' in c ? [c.give] : [])].filter(id => cts.includes(id));
    expect(placed.sort()).toEqual(cts);
    for (const id of cts) expect(items[id].price > 0, id).toBe(shelves.includes(id));
  });
  it('rangées à part, apprises selon la compatibilité des machines, jamais usées', () => {
    expect(pocket('ct24')).toBe('ct');
    expect(pocket('cs03')).toBe('ct');
    const s = start(), pika = mon('pikachu', 20, ['thundershock', 'growl']);
    s.party = [pika];
    s.bag.ct24 = 1; s.bag.ct35 = 1;
    const at = { biome: 'prairie', party: s.party, hour: 12 };
    expect(machines('pichu').has('thunderbolt')).toBe(true);
    expect(useItem(s, 'ct35', pika, undefined, at).text).toMatch(/ne peut pas apprendre/);
    expect(useItem(s, 'ct24', pika, undefined, at).prompts).toEqual([{ t: 'learn', uid: pika.uid, move: 'thunderbolt' }]);
    expect(s.bag.ct24).toBe(1);
    // Les attaques d'oeuf ou de maitre ne passent pas par une CT : Volt Tackle n'est pas dans les machines de Pikachu.
    expect(machines('pikachu').has('volttackle')).toBe(false);
  });
  it('une seule par sac, ni rachetée ni revendue', () => {
    const s = start();
    s.money = 50_000;
    expect(buy(s, 'ct10', 1)).toMatch(/Merci/);
    expect(buy(s, 'ct10', 1)).toMatch(/déjà/);
    expect(buy(s, 'ct06', 10)).toMatch(/déjà|ne s’use pas/);
    expect(s.bag.ct10).toBe(1);
    sell(s, 'ct10', 1);
    expect(s.bag.ct10).toBe(1);
  });
  it('jamais en plusieurs exemplaires, ni au sol ni en cadeau', async () => {
    const all = npcs.flatMap(n => flat(n.script ?? [])).filter(c => 'find' in c && items[c.find]?.teach || 'give' in c && items[c.give]?.teach) as { count?: number }[];
    expect(all.filter(c => (c.count ?? 1) > 1)).toEqual([]);
    const s = start(), host: ScriptHost = { save: s, say: async () => {}, heal() {}, shop: async () => {}, battle: async () => true, changed() {} };
    await runScript([{ find: 'ct03', count: 3 }, { give: 'ct03' }, { find: 'potion', count: 3 }], host);
    expect([s.bag.ct03, s.bag.potion - (start().bag.potion ?? 0)]).toEqual([1, 3]);
  });
  it('chaque champion donne une CT avec son badge', async () => {
    for (const g of ['cristallin', 'salins', 'alluvial', 'gorges', 'calcaires', 'alcalins', 'metallique', 'aurore']) {
      const win = (trainers.find(t => t.id === g)!.win ?? []) as Command[];
      expect(win.some(c => 'give' in c && cts.includes(c.give)), g).toBe(true);
    }
  });
});

describe('Maître des capacités', () => {
  it('ses attaques existent et chacune trouve des élèves', () => {
    for (const [id, cost] of Object.entries(TUTORS.moves)) {
      expect(dex.moves.get(id).exists, id).toBe(true);
      expect(cost, id).toBeGreaterThan(0);
      expect(cts.some(c => items[c].teach === id), `${id} est déjà une CT`).toBe(false);
    }
  });
  it('apprend contre paiement, en remplaçant une attaque', async () => {
    const s = start(), m = mon('machop', 30, ['lowkick', 'leer', 'focusenergy', 'karatechop']);
    s.party = [m];
    s.money = 10_000;
    expect(tutorOffer(m).map(([id]) => id)).toContain('icepunch');
    await talk(s, 'ecole.maitre', ['machop', 'icepunch', 'leer']);
    expect(m.moves.map(x => x.id)).toEqual(['lowkick', 'icepunch', 'focusenergy', 'karatechop']);
    expect(s.money).toBe(10_000 - TUTORS.moves.icepunch);
  });
  it('rien à payer si on renonce, ni sans assez d’argent', async () => {
    const s = start(), m = mon('machop', 30, ['lowkick', 'leer', 'focusenergy', 'karatechop']);
    s.party = [m];
    s.money = 10_000;
    await talk(s, 'ecole.maitre', ['machop', 'icepunch', 'Ne pas apprendre']);
    expect(s.money).toBe(10_000);
    s.money = 100;
    const said = await talk(s, 'ecole.maitre', ['machop', 'icepunch']);
    expect(said.at(-1)).toMatch(/Il te manque/);
    expect(m.moves.map(x => x.id)).toEqual(['lowkick', 'leer', 'focusenergy', 'karatechop']);
  });
});

describe('Ressouvenir', () => {
  it('propose les attaques par niveau oubliées, celles des pré-évolutions comprises', () => {
    const m = mon('raichu', 30, ['thunderbolt']);
    const list = remindable(m);
    expect(list).toContain('thundershock');
    expect(list).not.toContain('thunderbolt');
    // Raichu n'apprend presque rien par niveau : Cage-Éclair vient de Pikachu.
    expect(list).toContain('thunderwave');
  });
  it('fait se souvenir pour le prix fixé', async () => {
    const s = start(), m = mon('charmander', 20, ['scratch']);
    s.party = [m];
    s.money = 1000;
    await talk(s, 'ecole.ressouvenir', ['charmander', 'growl']);
    expect(m.moves.map(x => x.id)).toEqual(['scratch', 'growl']);
    expect(s.money).toBe(1000 - TUTORS.remind);
  });
});
