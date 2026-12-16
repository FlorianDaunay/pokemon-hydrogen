/** Regles de l'editeur de partie : tout ce qui sort d'ici aurait pu etre obtenu en jouant. Sans affichage. */
import { able } from '../game/bag.ts';
import { baseFriendship, expAt } from '../game/growth.ts';
import { basePp, createMon, dex, levelMoves, maxHp } from '../game/mons.ts';
import { interiorOf, KINDS, MAPS, openMap, refuge } from '../game/places.ts';
import { check } from '../game/quests.ts';
import type { Condition, Mon, Position, Quest, Save, Stats, Trainer } from '../game/types.ts';
import { isMon, SAVE_VERSION } from '../save/schema.ts';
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

export function freshSave(now = Date.now()): Save {
  const s = MAPS.atomia.spawns[0], pos: Position = { map: 'atomia', x: s.x, y: s.y, dir: s.dir }, who = { playerId: crypto.randomUUID(), name: 'Joueur' };
  return {
    version: SAVE_VERSION, ...who, look: 'hero', colors: {}, createdAt: now, updatedAt: now, playSeconds: 0, pos, home: pos,
    party: [newMon('charmander', 5, who)], box: [], bag: { potion: 3, pokeball: 5 }, money: 3000, badges: [], flags: {}, quests: {}, trades: { pending: [], done: [] }, dex: { charmander: 2 },
  };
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
/** Etape d'une quete : -1 pas commencee, puis le nombre d'etapes franchies. Les drapeaux et les dresseurs concernes suivent. */
export function setQuest(s: Save, quests: Quest[], trainers: Trainer[], id: string, step: number): void {
  const q = quests.find(x => x.id === id)!;
  if (step < 0) delete s.quests[id]; else s.quests[id] = Math.min(step, q.steps.length);
  q.steps.forEach((k, i) => {
    for (const f of flagsOf(k.done)) {
      setFlag(s, f, i < step);
      for (const t of givers(trainers, 'set', f)) setFlag(s, `battu.${t.id}`, i < step);
    }
  });
}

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
  for (const m of [MAPS.atomia, MAPS.souterrain]) {
    const w = new World(m, KINDS), busy = new Set(m.npcs.map(n => `${n.x},${n.y}`));
    for (const p of m.places) {
      for (let r = 0, found = false; r < 20 && !found; r++) for (let y = p.y - r; y <= p.y + r && !found; y++) for (let x = p.x - r; x <= p.x + r && !found; x++)
        if (Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) === r && w.open(x, y) && !busy.has(`${x},${y}`)) { found = true; out.push({ id: `${m.id}:${p.name}`, name: m.id === 'atomia' ? p.name : `${p.name} (souterrain)`, pos: { map: m.id, x, y, dir: 'down' } }); }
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
  out.updatedAt = now;
  out.createdAt = Math.min(out.createdAt, now - out.playSeconds * 1000);
  return out;
}
