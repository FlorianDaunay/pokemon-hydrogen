import { baseFriendship, expAt } from '../game/growth.ts';
import type { Mon, Save } from '../game/types.ts';
import { isOutfit } from '../world/outfit.ts';

export const SAVE_VERSION = 3;

/** migrations[n] transforme une sauvegarde de version n en version n+1. */
const migrations: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {
  // v2 : vraies courbes d'experience, bonheur, Pokedex, lieu de retour apres un K.O. total.
  1: raw => {
    const list = (v: unknown) => (Array.isArray(v) ? v : []) as Record<string, unknown>[];
    const fix = (m: unknown) => {
      if (isObj(m) && isStr(m.species) && isNum(m.level)) { m.exp = expAt(m.species, m.level); m.friendship ??= baseFriendship(m.species); }
    };
    const mons = [...list(raw.party), ...list(raw.box)];
    mons.forEach(fix);
    if (isObj(raw.trades)) list(raw.trades.pending).forEach(p => { if (isObj(p)) fix(p.receive); });
    return { ...raw, dex: Object.fromEntries(mons.filter(m => isObj(m) && isStr(m.species)).map(m => [m.species, 2])), home: raw.pos };
  },
  // v3 : couleurs de la tenue. Les deux apparences d'avant gardent leur nom et leurs couleurs.
  2: raw => ({ ...raw, colors: {} }),
};

export class SaveError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const isStats = (v: unknown) => isObj(v) && STATS.every(k => isNum(v[k]));
const isCounts = (v: unknown) => isObj(v) && Object.values(v).every(isNum);

const isPos = (v: unknown) => isObj(v) && isStr(v.map) && Number.isInteger(v.x) && Number.isInteger(v.y) && ['up', 'down', 'left', 'right'].includes(v.dir as string);

/** Sert aussi a controler un Pokemon recu d'un autre joueur. */
export function isMon(v: unknown): v is Mon {
  return isObj(v) && isStr(v.uid) && isStr(v.species) && isNum(v.level) && v.level >= 1 && v.level <= 100 && isNum(v.exp)
    && isStr(v.nature) && isStr(v.ability) && ['M', 'F', 'N'].includes(v.gender as string) && typeof v.shiny === 'boolean'
    && isStats(v.ivs) && isStats(v.evs) && isNum(v.friendship) && isNum(v.hp) && typeof v.status === 'string'
    && Array.isArray(v.moves) && v.moves.length >= 1 && v.moves.length <= 4 && v.moves.every(m => isObj(m) && isStr(m.id) && isNum(m.pp))
    && isObj(v.ot) && isStr(v.ot.id) && isStr(v.ot.name);
}

/** Migre et controle une sauvegarde. Leve SaveError avec un message affichable. */
export function parseSave(input: unknown): Save {
  if (!isObj(input) || !isNum(input.version)) throw new SaveError("Ce fichier n'est pas une sauvegarde Pokémon Hydrogen.");
  if (input.version > SAVE_VERSION) throw new SaveError('Cette sauvegarde vient d’une version plus récente du jeu. Recharge la page pour mettre le jeu à jour.');
  let raw = structuredClone(input);
  while ((raw.version as number) < SAVE_VERSION) {
    const v = raw.version as number, migrate = migrations[v];
    if (!migrate) throw new SaveError(`Version de sauvegarde inconnue (${v}).`);
    raw = { ...migrate(raw), version: v + 1 };
  }
  const bad = (what: string) => new SaveError(`Sauvegarde abîmée : ${what}.`);
  if (!isStr(raw.playerId) || !isStr(raw.name)) throw bad('joueur');
  if (!isOutfit(raw.look, raw.colors)) throw bad('apparence');
  if (![raw.createdAt, raw.updatedAt, raw.playSeconds, raw.money].every(isNum)) throw bad('compteurs');
  if (!isPos(raw.pos) || !isPos(raw.home)) throw bad('position');
  if (!isCounts(raw.dex)) throw bad('Pokédex');
  if (!Array.isArray(raw.party) || raw.party.length > 6 || !raw.party.every(isMon)) throw bad('équipe');
  if (!Array.isArray(raw.box) || !raw.box.every(isMon)) throw bad('boîtes');
  if (!isCounts(raw.bag) || !isCounts(raw.flags) || !isCounts(raw.quests)) throw bad('progression');
  if (!Array.isArray(raw.badges) || !raw.badges.every(isStr)) throw bad('badges');
  const t = raw.trades;
  if (!isObj(t) || !Array.isArray(t.done) || !t.done.every(isStr) || !Array.isArray(t.pending)
    || !t.pending.every(p => isObj(p) && isStr(p.id) && isStr(p.partner) && isStr(p.give) && isMon(p.receive))) throw bad('échanges');
  return raw as unknown as Save;
}
