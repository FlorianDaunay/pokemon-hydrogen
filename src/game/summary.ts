/** Resume d'une partie, pour le classement des joueurs et la page de Florian (/admin/). Rien d'autre ne sort du navigateur : ni sauvegarde, ni surnoms, ni position exacte. */
import questsJson from '../../content/quests.json';
import type { Outcome } from '../battle/session.ts';
import { WINS } from './legends.ts';
import { dex, statsOf } from './mons.ts';
import { isOutfit } from '../world/outfit.ts';
import type { Mon, Quest, Save } from './types.ts';

const QUESTS = questsJson as Quest[];
export const QUEST_COUNT = QUESTS.length;
/** Compteurs ranges dans les drapeaux : le format de sauvegarde ne change pas. `since` : date du premier combat compte. */
export const STAT = { since: 'stat.depuis', won: 'stat.gagnes', lost: 'stat.perdus', caught: 'stat.captures', duelsWon: 'stat.duels-gagnes', duelsLost: 'stat.duels-perdus' } as const;

/** Compte un combat qui vient de finir. Fuites, egalites et duels annules ne comptent pas. */
export function tally(s: Save, duel: boolean, outcome: Outcome, now: number): void {
  const key = outcome === 'caught' ? STAT.caught : outcome === 'win' ? duel ? STAT.duelsWon : STAT.won : outcome === 'loss' ? duel ? STAT.duelsLost : STAT.lost : null;
  if (!key) return;
  s.flags[STAT.since] ??= now;
  s.flags[key] = (s.flags[key] ?? 0) + 1;
}

export interface Ace { species: string; level: number; shiny: boolean; power: number }
/** L'Ace de l'equipe : le plus haut total de statistiques reelles (niveau, espece, IV, EV et nature comptent donc tous). */
export function aceOf(party: Mon[]): Ace | null {
  const all = party.map(m => ({ species: m.species, level: m.level, shiny: m.shiny, power: Object.values(statsOf(m)).reduce((a, b) => a + b, 0) }));
  return all.sort((a, b) => b.power - a.power)[0] ?? null;
}

export interface Summary {
  v: 1; id: string; name: string; look: string; colors: Record<string, string>; at: number; createdAt: number; playSeconds: number; badges: number; league: number;
  dex: { seen: number; caught: number }; quests: { started: number; done: number };
  party: { species: string; level: number; shiny: boolean }[]; ace: Ace | null; shinies: number; legendaries: number; box: number; money: number; place: string;
  battles: { since: number; won: number; lost: number; caught: number; duelsWon: number; duelsLost: number }; pack: number;
}

/** `id` : identifiant reseau (voir `netId`). `place` : nom du lieu, pas la case. */
export function summary(s: Save, more: { id: string; place: string; pack: number; now: number }): Summary {
  const n = (k: string) => s.flags[k] ?? 0, seen = Object.values(s.dex);
  return {
    v: 1, id: more.id, name: s.name, look: s.look, colors: { ...s.colors }, at: more.now, createdAt: s.createdAt, playSeconds: Math.round(s.playSeconds), badges: s.badges.length, league: n(WINS),
    dex: { seen: seen.length, caught: seen.filter(x => x === 2).length },
    quests: { started: Object.keys(s.quests).length, done: QUESTS.filter(q => (s.quests[q.id] ?? -1) >= q.steps.length).length },
    party: s.party.map(m => ({ species: m.species, level: m.level, shiny: m.shiny })), ace: aceOf(s.party), shinies: [...s.party, ...s.box].filter(m => m.shiny).length,
    legendaries: Object.keys(s.flags).filter(k => /^legende\..+\.pris$/.test(k) && s.flags[k]).length, box: s.box.length, money: s.money, place: more.place,
    battles: { since: n(STAT.since), won: n(STAT.won), lost: n(STAT.lost), caught: n(STAT.caught), duelsWon: n(STAT.duelsWon), duelsLost: n(STAT.duelsLost) }, pack: more.pack,
  };
}

const obj = (v: unknown): Record<string, unknown> => { if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error('objet attendu'); return v as Record<string, unknown>; };
const num = (v: unknown): number => { if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1e15) throw new Error('nombre attendu'); return v; };
const str = (v: unknown): string => { if (typeof v !== 'string') throw new Error('texte attendu'); return v.slice(0, 80); };
/** Relit un resume venu du depot : tout joueur qui a le pack peut y ecrire, donc rien n'est cru sur parole. Leve une erreur s'il est abime. */
export function parseSummary(input: unknown): Summary {
  const r = obj(input), d = obj(r.dex), q = obj(r.quests), b = obj(r.battles);
  const mon = (x: unknown) => { const m = obj(x), s = dex.species.get(str(m.species)); if (!s.exists || s.num < 1 || s.num > 649) throw new Error('espèce inconnue'); return { species: s.id as string, level: num(m.level), shiny: m.shiny === true }; };
  if (!isOutfit(r.look, r.colors)) throw new Error('apparence inconnue');
  if (r.v !== 1 || !Array.isArray(r.party) || r.party.length > 6) throw new Error('résumé inconnu');
  return {
    v: 1, id: str(r.id), name: str(r.name), look: r.look as string, colors: { ...r.colors as Record<string, string> }, at: num(r.at), createdAt: num(r.createdAt), playSeconds: num(r.playSeconds), badges: num(r.badges), league: num(r.league),
    dex: { seen: num(d.seen), caught: num(d.caught) }, quests: { started: num(q.started), done: num(q.done) },
    party: r.party.map(mon), ace: r.ace === null ? null : { ...mon(r.ace), power: num(obj(r.ace).power) }, shinies: num(r.shinies), legendaries: num(r.legendaries),
    box: num(r.box), money: num(r.money), place: str(r.place),
    battles: { since: num(b.since), won: num(b.won), lost: num(b.lost), caught: num(b.caught), duelsWon: num(b.duelsWon), duelsLost: num(b.duelsLost) }, pack: num(r.pack),
  };
}
