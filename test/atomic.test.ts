/** Infiltrer la Team Atomic : commandes du jour, revente, rangs et choix final, joues au comptoir du Masque. */
import { describe, expect, it } from 'vitest';
import questsJson from '../content/quests.json';
import { appraise, ATOMIC, dayOf, deliveredToday, FLAGS, ordersOf, points, price, sellMon, spare } from '../src/game/atomic.ts';
import { shinyChance, SHINY } from '../src/game/shiny.ts';
import { createMon, dex } from '../src/game/mons.ts';
import { MAPS } from '../src/game/places.ts';
import { advanceQuests, check, runScript, type ScriptHost } from '../src/game/quests.ts';
import { newGame } from '../src/game/start.ts';
import { monName } from '../src/ui/names.ts';
import type { Mon, Quest, Save } from '../src/game/types.ts';

const quests = questsJson as Quest[], ot = { id: 'x', name: 'Flo' };
const npc = (id: string) => MAPS.atomia.npcs.find(n => n.id === id)!;
const mon = (species: string, level: number, gender?: Mon['gender']): Mon => ({ ...createMon({ species, level }, ot), ...gender ? { gender } : {} });
const start = (): Save => { const s = newGame({ name: 'Flo', look: 'pt-m', colors: {}, starter: 'shinx', spawn: 0 }); s.flags['reaction.fin'] = 1; return s; };

/** Parle a un PNJ en repondant aux questions dans l'ordre : chaque reponse est un debut de texte. */
async function talk(s: Save, id: string, answers: string[], battle = true): Promise<string[]> {
  const said: string[] = [], n = npc(id);
  const host: ScriptHost = {
    save: s, say: async t => { said.push(t); }, heal() {}, shop: async () => {}, battle: async () => battle, changed() { advanceQuests(quests, s); },
    ask: async (q, list) => { const want = answers.shift(), i = list.findIndex(l => want !== undefined && l.includes(want)); if (i < 0) throw new Error(`« ${want} » absent de : ${q} ${list.join(' | ')}`); said.push(q); return i; },
  };
  if (n.when && !check(n.when, s)) throw new Error(`${id} absent`);
  await runScript(n.script ?? [], host);
  expect(answers, `réponses non utilisées chez ${id}`).toEqual([]);
  return said;
}

describe('Team Atomic', () => {
  it('les commandes sont faisables : espèces existantes et sexes possibles', () => {
    for (const t of ATOMIC.tiers) for (const o of t.orders) {
      const sp = dex.species.get(o.species);
      expect(sp.exists, o.species).toBe(true);
      if (o.gender) expect(sp.gender ?? (sp.genderRatio[o.gender] > 0 ? o.gender : 'N'), o.species).not.toBe(o.gender === 'M' ? 'F' : 'M');
    }
  });
  it('trois commandes par jour, les mêmes pour tous, qui changent d’un jour à l’autre', () => {
    const days = Array.from({ length: 30 }, (_, i) => dayOf(Date.UTC(2026, 11, 1 + i, 12)));
    expect(ordersOf(days[0]).map(o => o.order)).toEqual(ordersOf(days[0]).map(o => o.order));
    expect(new Set(days.map(d => ordersOf(d).map(o => o.order.species).join())).size).toBeGreaterThan(20);
    for (const [i, t] of ATOMIC.tiers.entries()) expect(new Set(days.map(d => ordersOf(d)[i].order.species)).size, t.name).toBeGreaterThan(t.orders.length / 2);
  });
  it('on ne cède jamais son dernier Pokémon en forme, ni un Pokémon promis dans un échange', () => {
    const s = start(), a = s.party[0], b = mon('rattata', 10), c = mon('zubat', 10);
    expect(spare(s)).toEqual([]);
    s.party.push(b, c);
    a.hp = 0; b.hp = 0;
    expect(spare(s)).toEqual([a, b]);
    s.trades.pending.push({ id: 't', partner: 'p', partnerName: 'P', give: a.uid, receive: c, at: 0 });
    expect(spare(s)).toEqual([b]);
    // La boite se vend aussi, sauf ce qui est promis.
    const d = mon('geodude', 12), e = mon('onix', 14);
    s.box.push(d, e);
    s.trades.pending.push({ id: 'u', partner: 'p', partnerName: 'P', give: e.uid, receive: c, at: 0 });
    expect(spare(s)).toEqual([b, d]);
  });
  it('le prix monte avec l’espèce, le niveau, et chez les Capitaines', () => {
    const s = start(), low = mon('rattata', 10), high = mon('garchomp', 50);
    expect(price(high, s)).toBeGreaterThan(price(low, s) * 5);
    const before = price(high, s);
    s.flags[FLAGS.rank] = 2;
    expect(price(high, s)).toBeGreaterThan(before);
  });
  it('un légendaire, un fabuleux ou un chromatique valent énormément plus', () => {
    const s = start(), same = (species: string, level: number, shiny = false) => ({ ...createMon({ species, level, shiny, ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 } }, ot) });
    const chomp = price(same('garchomp', 50), s);
    expect(price(same('raikou', 50), s)).toBeGreaterThan(chomp * 5);
    expect(price(same('mewtwo', 70), s)).toBeGreaterThan(price(same('raikou', 70), s) * 2);
    expect(price(same('rattata', 10, true), s)).toBeGreaterThan(price(same('rattata', 10), s) * 20);
    expect(price(same('rattata', 10, true), s)).toBeGreaterThan(chomp);
    // Des IV parfaits triplent le prix.
    const best = createMon({ species: 'garchomp', level: 50, shiny: false, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 } }, ot), worst = { ...best, ivs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } };
    expect(price(best, s) / price(worst, s)).toBeCloseTo(1 + ATOMIC.sale.perfect, 1);
    // Le devis montre chaque raison du prix.
    expect(appraise(same('mew', 30, true), s).terms.map(t => t.label)).toEqual(expect.arrayContaining(['Fabuleux', 'Chromatique']));
    // Et un chromatique vendu rapporte plus de confiance.
    const shiny = same('zubat', 10, true);
    s.box.push(shiny);
    expect(sellMon(s, shiny)).toBeGreaterThan(0);
    expect(points(s)).toBe(ATOMIC.sale.rare);
    expect(s.box).not.toContain(shiny);
    // L'objet tenu revient dans le sac.
    const held = { ...same('zubat', 10), item: 'leftovers' }, had = s.bag.leftovers ?? 0;
    s.box.push(held);
    sellMon(s, held);
    expect(s.bag.leftovers).toBe(had + 1);
  });
  it('les sauvages visibles brillent plus souvent, et le Charme Chroma double la chance', () => {
    const s = start();
    expect(shinyChance(s, true)).toBeGreaterThan(shinyChance(s, false));
    const before = shinyChance(s, true);
    s.bag[SHINY.objet] = 1;
    expect(shinyChance(s, true)).toBeCloseTo(before * 2);
  });
  it('Marya donne le Charme Chroma au nouveau Maître, et à qui l’avait battue avant lui', async () => {
    const marya = Object.values(MAPS).flatMap(m => m.npcs).find(n => n.id === 'ligue.maitre')!;
    const beat = async (s: Save) => { s.flags['serie.ligue.4'] = 1; delete s.flags['serie.ligue.5']; await runScript(marya.script!, { save: s, say: async () => {}, heal() {}, shop: async () => {}, battle: async () => true, changed() {} }); };
    const s = start();
    await beat(s);
    expect(s.bag[SHINY.objet]).toBe(1);
    await beat(s);
    expect(s.bag[SHINY.objet]).toBe(1);
    // Une partie qui avait vaincu la Ligue avant le charme le recoit a la revanche.
    const old = start();
    old.flags['ligue.victoires'] = 1;
    await beat(old);
    expect(old.bag[SHINY.objet]).toBe(1);
  });
  it('de Recrue à Lieutenant : commandes, revente, relevé, Vesna, puis le choix', async () => {
    const s = start();
    expect((await talk(s, 'atomic-masque', ['Refuser'])).at(-1)).toContain('Réfléchis');
    await talk(s, 'atomic-masque', ['Accepter']);
    expect(s.quests.infiltre).toBe(0);
    // Une commande du jour livree, avec un Pokemon qui tient un objet : l'objet revient dans le sac.
    const today = ordersOf(dayOf()), first = today[0].order, sent = { ...mon(first.species, first.level + 2, first.gender ?? 'M'), item: 'oranberry' };
    s.party.push(sent);
    const money = s.money;
    await talk(s, 'atomic-masque', ['commandes', 'Petite commande', monName(sent), 'Oui']);
    expect(s.party.includes(sent)).toBe(false);
    expect(s.bag.oranberry).toBe(1);
    expect(s.money - money).toBe(ATOMIC.tiers[0].money);
    expect(deliveredToday(s)).toBe(1);
    // Deja livree aujourd'hui.
    expect((await talk(s, 'atomic-masque', ['commandes', 'Petite commande'])).at(-1)).toContain('Reviens demain');
    // Revente jusqu'a 10 points, puis la mission du releve.
    const sell = async (n: number) => { for (let i = 0; i < n; i++) { s.party.push(mon('rattata', 5)); const host: ScriptHost = { save: s, say: async () => {}, heal() {}, shop: async () => {}, battle: async () => true, changed() { advanceQuests(quests, s); }, ask: async (_, list) => list.length === 2 ? 1 : list.length - 2 }; await runScript([{ sell: true }], host); } };
    await sell(10 - s.flags[FLAGS.points]);
    expect(s.flags[FLAGS.points]).toBe(10);
    expect(s.party).toHaveLength(1);
    expect(s.quests.infiltre).toBe(1);
    expect((await talk(s, 'atomic-masque', ['marché'])).at(-1)).toContain('Sbires');
    await talk(s, 'atomic-masque', ['mission']);
    await talk(s, 'professeure', ['avouer']);
    await talk(s, 'atomic-masque', ['mission']);
    expect([s.flags[FLAGS.rank], s.quests.infiltre]).toEqual([1, 2]);
    // Capitaine : 30 points, puis Vesna.
    await sell(30 - s.flags[FLAGS.points]);
    expect(() => check(npc('atomic-vesna').when!, s)).not.toThrow();
    expect(check(npc('atomic-vesna').when!, s)).toBe(false);
    await talk(s, 'atomic-masque', ['mission']);
    expect(check(npc('atomic-vesna').when!, s)).toBe(true);
    s.flags['battu.atomic-vesna'] = 1;
    await talk(s, 'atomic-masque', ['mission']);
    expect([s.flags[FLAGS.rank], s.quests.infiltre]).toEqual([2, 3]);
    // Lieutenant : le releve etait faux, le Masque se bat, puis le choix.
    await sell(60 - s.flags[FLAGS.points]);
    const said = await talk(s, 'atomic-masque', ['mission', 'Livrer']);
    expect(said.some(t => t.includes('était faux'))).toBe(true);
    expect([s.flags['battu.atomic-masque'], s.flags[FLAGS.network], s.quests.infiltre]).toEqual([1, 2, 5]);
    expect(check(npc('atomic-masque').when!, s)).toBe(false);
  });
  it('garder le réseau paie les commandes moitié plus', async () => {
    const s = start();
    Object.assign(s.flags, { 'atomic.recrue': 1, [FLAGS.points]: 60, [FLAGS.rank]: 2, 'atomic.releve': 1 });
    s.quests.infiltre = 3;
    const said = await talk(s, 'atomic-masque', ['mission', 'garder']);
    expect(said.some(t => t.includes('était faux'))).toBe(false);
    expect([s.flags[FLAGS.network], s.flags[FLAGS.rank]]).toEqual([1, 3]);
    expect((await talk(s, 'atomic-masque', ['Rien'])).at(0)).toContain('Lieutenant Flo');
  });
});
