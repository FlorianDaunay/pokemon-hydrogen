/** Regles de l'editeur de partie : tout ce qui sort d'ici aurait pu etre obtenu en jouant. Sans affichage. */
import { able } from '../game/bag.ts';
import { baseFriendship, expAt } from '../game/growth.ts';
import { basePp, createMon, dex, levelMoves, maxHp } from '../game/mons.ts';
import { interiorOf, KINDS, MAPS, openMap, refuge } from '../game/places.ts';
import { ATOMIC, FLAGS as ATOMIC_FLAGS } from '../game/atomic.ts';
import { GUARDIANS, legend, RUNAWAYS, WINS } from '../game/legends.ts';
import { check } from '../game/quests.ts';
import { newGame } from '../game/start.ts';
import { POOL } from '../game/starters.ts';
import { light, ZONES } from '../game/zones.ts';
import type { Command, Condition, Mon, Position, Quest, Save, Stats, Trainer } from '../game/types.ts';
import { isMon } from '../save/schema.ts';
import { DELTA, reachable, World } from '../world/map.ts';

export const EV_TOTAL = 510, EV_MAX = 255, BAG_MAX = 999;
export const STAT_KEYS: (keyof Stats)[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

// --- Pokemon ---

/** Niveau le plus bas auquel cette espece existe, d'apres ses evolutions. */
export function minLevel(species: string): number {
  const s = dex.species.get(species);
  return s.prevo ? Math.max(s.evoLevel ?? 1, minLevel(s.prevo)) : 1;
}

const known = new Map<string, Map<string, number>>();
/** Attaques possibles jusqu'a la 6e generation, pre-evolutions comprises, et le niveau a partir duquel elles le sont. */
function learnset(species: string): Map<string, number> {
  let out = known.get(species);
  if (out) return out;
  known.set(species, out = new Map());
  for (let s = dex.species.get(species); s.exists; s = dex.species.get(s.prevo)) {
    for (const [id, how] of Object.entries(dex.species.getLearnsetData(s.id).learnset ?? {})) for (const h of how) {
      // L : par niveau, M : CT, T : maitre des attaques, E : reproduction.
      const m = /^([3-6])([LMTE])(\d*)/.exec(h);
      if (m) out.set(id, Math.min(out.get(id) ?? 101, m[2] === 'L' ? Number(m[3]) : 1));
    }
    if (!s.prevo) break;
  }
  if (out.has('sketch')) for (const m of dex.moves.all()) if (m.num > 0 && m.gen <= 6 && !m.isNonstandard && !m.isZ && !m.isMax) out.set(m.id, out.get(m.id) ?? 1);
  return out;
}
export const legalMoves = (species: string, level: number): string[] => [...learnset(species)].filter(([, at]) => at <= level).map(([id]) => id);
export const abilitiesOf = (species: string): string[] => [...new Set(Object.values(dex.species.get(species).abilities).filter(Boolean).map(a => dex.abilities.get(a).id))];
/** Sexes possibles. */
export function gendersOf(species: string): Mon['gender'][] {
  const s = dex.species.get(species);
  return s.gender ? [s.gender as Mon['gender']] : ['M', 'F'];
}

export const evTotal = (m: Mon): number => STAT_KEYS.reduce((n, k) => n + m.evs[k], 0);
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number.isFinite(n) ? n : min)));

/** Modifie un Pokemon, puis remet en ordre tout ce qui en depend. */
export function change(m: Mon, f: (m: Mon) => void): void {
  const hp = m.hp, full = hp >= maxHp(m), species = m.species;
  const { level, evs } = structuredClone(m);
  f(m);
  if (m.species !== species) {
    if (!abilitiesOf(m.species).includes(m.ability)) m.ability = abilitiesOf(m.species)[0];
    m.friendship = baseFriendship(m.species);
  }
  if (!gendersOf(m.species).includes(m.gender)) m.gender = gendersOf(m.species)[0];
  m.level = clamp(m.level, minLevel(m.species), 100);
  if (m.level !== level || m.species !== species) m.exp = expAt(m.species, m.level);
  for (const k of STAT_KEYS) { m.ivs[k] = clamp(m.ivs[k], 0, 31); m.evs[k] = clamp(m.evs[k], 0, EV_MAX); }
  // Le dernier EV augmente prend ce qui reste du total.
  for (const k of STAT_KEYS) if (evTotal(m) > EV_TOTAL && m.evs[k] > evs[k]) m.evs[k] = Math.max(evs[k], m.evs[k] - (evTotal(m) - EV_TOTAL));
  m.friendship = clamp(m.friendship, 0, 255);
  const can = new Set(legalMoves(m.species, m.level));
  m.moves = m.moves.filter((x, i) => can.has(x.id) && m.moves.findIndex(y => y.id === x.id) === i).slice(0, 4);
  if (!m.moves.length) m.moves = levelMoves(m.species, m.level).map(id => ({ id, pp: 0 }));
  for (const x of m.moves) x.pp = basePp(x.id);
  m.hp = full && m.hp === hp ? maxHp(m) : clamp(m.hp, 0, maxHp(m));
  if (!m.hp) m.status = '';
}

export function newMon(species: string, level: number, s: Pick<Save, 'playerId' | 'name'>): Mon {
  const m = createMon({ species, level: Math.max(level, minLevel(species)), shiny: false }, { id: s.playerId, name: s.name });
  change(m, () => {});
  return m;
}
/** Copie independante. */
export const twin = (m: Mon): Mon => ({ ...structuredClone(m), uid: crypto.randomUUID() });

// --- Partie ---

/** Comme une nouvelle partie du jeu : quetes lancees d'office comprises. */
export function freshSave(now = Date.now()): Save {
  const s = newGame({ name: 'Joueur', look: 'hero', colors: {}, starter: POOL[0].species, spawn: 0 }, now);
  s.party = s.party.map(m => { change(m, () => {}); return m; });
  return s;
}

/** Arenes de la region, d'apres leurs batiments. */
export const GYMS = MAPS.atomia.props.filter(p => KINDS[p.model].interior === 'arene' && p.id).map(p => ({ id: p.id!, name: new World(MAPS.atomia, KINDS).area(p.x, p.y) }));

/** Dresseurs dont la victoire donne ce badge ou ce drapeau. */
const givers = (trainers: Trainer[], key: 'badge' | 'set', value: string) => trainers.filter(t => t.win?.some(c => key in c && (c as unknown as Record<string, unknown>)[key] === value));

export function setBadge(s: Save, trainers: Trainer[], id: string, on: boolean): void {
  s.badges = [...s.badges.filter(b => b !== id), ...on ? [id] : []];
  for (const t of givers(trainers, 'badge', id)) setFlag(s, `battu.${t.id}`, on);
}
export function setFlag(s: Save, flag: string, on: boolean): void { if (on) s.flags[flag] = 1; else delete s.flags[flag]; }

const flagsOf = (c: Condition): string[] => 'flag' in c ? [c.flag] : 'all' in c ? c.all.flatMap(flagsOf) : 'any' in c ? c.any.flatMap(flagsOf) : [];
const itemsOf = (c: Condition): { item: string; count?: number }[] => 'item' in c ? [c] : 'all' in c ? c.all.flatMap(itemsOf) : [];

/** Ce qu'un script donne en meme temps qu'il pose un drapeau : objets et Pokemon. */
export interface Reward { items: Record<string, number>; mons: { species: string; level: number }[] }
let gifts: Map<string, Reward> | null = null;
/** Drapeaux poses sans valeur par les scripts. */
const raised = new Set<string>();
/** Recompenses de chaque drapeau, lues dans tous les scripts du jeu (cartes, interieurs, dresseurs). */
export function rewards(trainers: Trainer[]): Map<string, Reward> {
  if (gifts) return gifts;
  const out = gifts = new Map<string, Reward>();
  const walk = (list: Command[] | undefined): void => {
    if (!list) return;
    for (const c of list) if ('set' in c && c.value === undefined) raised.add(c.set);
    const sets = list.flatMap(c => 'set' in c ? [c.set] : []), items: [string, number][] = [], mons: Reward['mons'] = [];
    for (const c of list) {
      if ('find' in c) items.push([c.find, c.count ?? 1]);
      else if ('give' in c) items.push([c.give, c.count ?? 1]);
      else if ('mon' in c) mons.push({ species: c.mon, level: c.level });
      else if ('if' in c) { walk(c.then); walk(c.else); }
      else if ('ask' in c) for (const o of c.options) walk(o.then);
      else if ('battle' in c) walk(c.win);
    }
    if (!items.length && !mons.length) return;
    for (const f of sets) {
      const r = out.get(f) ?? { items: {}, mons: [] };
      for (const [id, n] of items) r.items[id] = (r.items[id] ?? 0) + n;
      r.mons.push(...mons);
      out.set(f, r);
    }
  };
  for (const m of Object.values(MAPS)) {
    for (const n of m.npcs) walk(n.script);
    for (const p of m.props) walk(p.script);
    walk(m.wake?.script);
  }
  for (const t of trainers) walk(t.win);
  return out;
}
/**
 * Drapeaux de la quete que les scripts posent hors de ses etapes (le temple qui s'ouvre, la forge qui s'allume...), et l'etape
 * a laquelle ils tombent : celle ou l'on voit le legendaire qu'ils font apparaitre, sinon la derniere.
 */
export function sideFlags(q: Quest, trainers: Trainer[]): Map<string, number> {
  rewards(trainers);
  const own = new Set(q.steps.flatMap(k => flagsOf(k.done))), out = new Map<string, number>();
  for (const f of [...raised].filter(f => f.startsWith(`${q.id}.`) && !own.has(f)).sort()) {
    const beast = [...GUARDIANS, ...RUNAWAYS].find(g => g.when && flagsOf(g.when).includes(f));
    const at = beast ? q.steps.findIndex(k => flagsOf(k.done).includes(`legende.${beast.id}.vu`)) : -1;
    out.set(f, at >= 0 ? at : q.steps.length - 1);
  }
  return out;
}
/** Ce que rapporte une etape de quete finie : objets demandes par l'etape (sauf `giftsOnly`), et cadeaux des scripts qui la terminent. */
export function stepReward(q: Quest, i: number, trainers: Trainer[], giftsOnly = false): Reward {
  const out: Reward = { items: {}, mons: [] }, k = q.steps[i], side = [...sideFlags(q, trainers)].filter(([, at]) => at === i).map(([f]) => f);
  if (!giftsOnly) for (const c of itemsOf(k.done)) out.items[c.item] = Math.max(out.items[c.item] ?? 0, c.count ?? 1);
  for (const f of [...flagsOf(k.done), ...side]) {
    const r = rewards(trainers).get(f);
    if (!r) continue;
    for (const [id, n] of Object.entries(r.items)) out.items[id] = Math.max(out.items[id] ?? 0, n);
    out.mons.push(...r.mons);
  }
  return out;
}

/**
 * Etape d'une quete : -1 pas commencee, puis le nombre d'etapes franchies. Les drapeaux et les dresseurs concernes suivent,
 * et les objets des etapes franchies arrivent dans le sac (ou en repartent quand on recule). Les Pokemon offerts vont dans les boites.
 */
export function setQuest(s: Save, quests: Quest[], trainers: Trainer[], id: string, step: number): void {
  const q = quests.find(x => x.id === id)!, was = s.quests[id] ?? -1, from = Math.max(0, was), to = Math.max(0, step);
  if (step < 0) delete s.quests[id]; else s.quests[id] = Math.min(step, q.steps.length);
  q.steps.forEach((k, i) => {
    for (const f of flagsOf(k.done)) {
      setFlag(s, f, i < step);
      for (const t of givers(trainers, 'set', f)) setFlag(s, `battu.${t.id}`, i < step);
    }
    for (const [f, at] of sideFlags(q, trainers)) if (at === i) setFlag(s, f, i < step);
    const r = stepReward(q, i, trainers), gained = i >= from && i < to, lost = i < from && i >= to;
    for (const [item, n] of Object.entries(r.items)) {
      if (gained) s.bag[item] = Math.min(BAG_MAX, (s.bag[item] ?? 0) + n);
      else if (lost && s.bag[item]) { s.bag[item] -= n; if (s.bag[item] <= 0) delete s.bag[item]; }
    }
    if (gained) for (const g of r.mons) s.box.push(newMon(g.species, g.level, s));
  });
}

// --- Carte, legendaires, Ligue, Team Atomic ---

export { ZONES };
export const lit = (s: Save, id: string): boolean => (s.flags[`veilleuse.${id}`] ?? 0) > 0;
export function setBeacon(s: Save, id: string, on: boolean): void { const z = ZONES.find(q => q.id === id)!; if (on) light(s, z); else delete s.flags[`veilleuse.${id}`]; }
/** Lieux nommes de la region, pour Vol (`visite.<lieu>`). Memes noms que zones.ts. */
export const PLACES = MAPS.atomia.places.filter(p => p.kind !== 'gate').map(p => ({ name: p.name, flag: `visite.${p.name.normalize('NFD').replace(/[^a-zA-Z]+/g, '').toLowerCase()}` })).sort((a, b) => a.name.localeCompare(b.name, 'fr'));

export const LEGENDS = [...GUARDIANS.map(g => ({ id: g.id, where: MAPS[g.map]?.name ?? g.map })), ...RUNAWAYS.map(r => ({ id: r.id, where: 'Errant dans la région' }))];
export type LegendState = 'libre' | 'vu' | 'pris' | 'ko';
export function legendState(s: Save, id: string): LegendState {
  return s.flags[`legende.${id}.pris`] ? 'pris' : (s.flags[`legende.${id}.ko`] ?? 0) > (s.flags[WINS] ?? 0) ? 'ko' : s.flags[`legende.${id}.vu`] ? 'vu' : 'libre';
}
/** Attrape : il rejoint les boites, comme en jeu. K.O. : il reviendra apres la prochaine victoire sur la Ligue. */
export function setLegend(s: Save, id: string, state: LegendState): void {
  const was = legendState(s, id);
  for (const k of ['pris', 'ko', 'vu', 'graine', 'perdu', 'mal', 'repos']) delete s.flags[`legende.${id}.${k}`];
  if (state !== 'libre') s.flags[`legende.${id}.vu`] = 1;
  if (state === 'ko') s.flags[`legende.${id}.ko`] = (s.flags[WINS] ?? 0) + 1;
  if (state === 'pris') {
    s.flags[`legende.${id}.pris`] = 1;
    if (was !== 'pris') { const m = legend(id, s); m.ot = { id: s.playerId, name: s.name }; change(m, () => {}); (s.party.length < 6 ? s.party : s.box).push(m); delete s.flags[`legende.${id}.graine`]; }
  }
}

export const RANKS = ATOMIC.ranks;
/** Rang dans la Team Atomic : les points suivent, au minimum du rang. */
export function setRank(s: Save, rank: number): void {
  if (rank) s.flags[ATOMIC_FLAGS.rank] = rank; else delete s.flags[ATOMIC_FLAGS.rank];
  s.flags[ATOMIC_FLAGS.points] = Math.max(RANKS[rank].points, Math.min(s.flags[ATOMIC_FLAGS.points] ?? 0, RANKS[rank + 1]?.points ? RANKS[rank + 1].points - 1 : Infinity));
  if (!s.flags[ATOMIC_FLAGS.points]) delete s.flags[ATOMIC_FLAGS.points];
}
export { ATOMIC_FLAGS, WINS };

export function beat(s: Save, quests: Quest[], t: Trainer, on: boolean): void {
  setFlag(s, `battu.${t.id}`, on);
  for (const c of t.win ?? []) {
    if ('set' in c) setFlag(s, c.set, on);
    else if ('badge' in c) s.badges = [...s.badges.filter(b => b !== c.badge), ...on ? [c.badge] : []];
  }
  // Une quete en cours avance ou recule en consequence.
  for (const q of quests) if (q.id in s.quests) {
    const n = q.steps.findIndex(k => !check(k.done, s));
    s.quests[q.id] = n < 0 ? q.steps.length : n;
  }
}

export interface Stop { id: string; name: string; pos: Position }
/** Endroits ou commencer : villes et lieux de la carte, et chaque Centre Pokemon. */
export function stops(): Stop[] {
  const out: Stop[] = [];
  for (const m of [MAPS.atomia, MAPS.souterrain, MAPS.fonds]) {
    const w = new World(m, KINDS), busy = new Set(m.npcs.map(n => `${n.x},${n.y}`));
    for (const p of m.places) {
      for (let r = 0, found = false; r < 20 && !found; r++) for (let y = p.y - r; y <= p.y + r && !found; y++) for (let x = p.x - r; x <= p.x + r && !found; x++)
        if (Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) === r && w.open(x, y) && !busy.has(`${x},${y}`)) { found = true; out.push({ id: `${m.id}:${p.name}`, name: m.id === 'atomia' ? p.name : `${p.name} (${m.id === 'fonds' ? 'fonds marins' : 'souterrain'})`, pos: { map: m.id, x, y, dir: 'down' } }); }
    }
    for (const p of m.props) { const id = interiorOf(p), wake = id ? openMap(id)?.wake : null; if (wake) out.push({ id: id!, name: `Centre Pokémon, ${w.area(p.x, p.y)}`, pos: { map: id!, x: wake.x, y: wake.y, dir: wake.dir } }); }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

/** Peut-on etre a cet endroit avec ces badges ? */
export function allowed(s: Save): boolean {
  const at = s.pos.map === 'atomia' ? s.pos : s.pos.map.includes('@') || /^(arene|donjon)-/.test(s.pos.map) ? outsideOf(s.pos.map) : null;
  if (!at) return true;
  const m = MAPS.atomia, w = new World(m, KINDS), guards = new Set(m.npcs.filter(n => n.when && !n.trainer && check(n.when, s)).map(n => `${n.x},${n.y}`)), from = m.spawns[0];
  const seen = reachable(w, from.x, from.y, (x, y) => guards.has(`${x},${y}`), false, able(s, 'surf') ? { badges: s.badges.length, climb: able(s, 'waterfall') } : undefined);
  return [[0, 0], ...Object.values(DELTA)].some(([dx, dy]) => seen[(at.y + dy) * m.width + at.x + dx]);
}
function outsideOf(id: string): { x: number; y: number } | null {
  const p = MAPS.atomia.props.find(q => interiorOf(q) === id);
  return p ? { x: p.x + KINDS[p.model].entry![0], y: p.y + KINDS[p.model].h } : null;
}

/** Ce qui empeche de jouer (`block`) ou qui surprend seulement. */
export function problems(s: Save): { text: string; block: boolean }[] {
  const out: { text: string; block: boolean }[] = [], no = (text: string, block = true) => out.push({ text, block });
  if (!s.name.trim()) no('Le joueur n’a pas de nom.');
  if (!s.party.length) no('L’équipe est vide : il faut au moins un Pokémon.');
  if ([...s.party, ...s.box].some(m => !isMon(m))) no('Un Pokémon est incomplet.');
  if (s.party.length && s.party.every(m => !m.hp)) no('Toute l’équipe est K.O. : la partie commencera au Centre Pokémon.', false);
  if (!allowed(s)) no('Cet endroit est derrière un col encore fermé avec ce nombre de Badges.', false);
  if (s.badges.length && !ZONES.some(z => lit(s, z.id))) no('Des badges mais aucune veilleuse rallumée : la carte sera vide et Vol n’aura nulle part où aller.', false);
  const missing = LEGENDS.filter(l => legendState(s, l.id) === 'pris' && ![...s.party, ...s.box].some(m => m.species === l.id));
  if (missing.length) no(`Marqués attrapés mais absents de l’équipe et des boîtes : ${missing.map(l => l.id).join(', ')}.`, false);
  return out;
}

/** Met la derniere main : Pokedex, lieu de reveil, dresseur d'origine, dates. */
export function finish(s: Save, now = Date.now()): Save {
  const out = structuredClone(s);
  out.name = out.name.trim();
  for (const m of [...out.party, ...out.box]) {
    if (m.ot.id === out.playerId) m.ot.name = out.name;
    for (let d = dex.species.get(m.species); d.exists; d = dex.species.get(d.prevo)) { out.dex[d.id] = d.id === m.species ? 2 : Math.max(1, out.dex[d.id] ?? 0); if (!d.prevo) break; }
  }
  out.home = refuge(out.pos.map === 'atomia' || out.pos.map.includes('@') ? out.pos : out.home);
  // La carte de l'editeur fait foi : le jeu ne la recompose pas d'apres les lieux connus.
  out.flags.carte = 1;
  out.updatedAt = now;
  out.createdAt = Math.min(out.createdAt, now - out.playSeconds * 1000);
  return out;
}
