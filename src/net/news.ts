/**
 * Nouvelles du salon : le chat, et les exploits annonces a tous. Un exploit ne dit jamais quoi ni ou (ni le nom de l'arene,
 * ni l'espece du legendaire) : il n'est envoye que sous forme de code, et chacun en ecrit le texte chez lui.
 */
import type { Save } from '../game/types.ts';

export type Feat = 'badge' | 'legend' | 'league' | 'shiny' | 'dex';
export type News = { t: 'chat'; text: string } | { t: 'feat'; feat: Feat; n: number };
export const CHAT_MAX = 140;
/** Palier du Pokedex annonce : toutes les 50 especes attrapees. */
const DEX_STEP = 50;

/** Ce qu'il faut pour reconnaitre un exploit, d'une sauvegarde a l'autre. */
export type Tally = Record<Feat, number>;
export function tally(s: Save): Tally {
  return {
    badge: s.badges.length,
    legend: Object.keys(s.flags).filter(k => /^legende\..+\.pris$/.test(k) && s.flags[k]).length,
    league: Math.min(1, s.flags['ligue.victoires'] ?? 0),
    shiny: [...s.party, ...s.box].filter(m => m.shiny && m.ot.id === s.playerId).length,
    dex: Math.floor(Object.values(s.dex).filter(x => x === 2).length / DEX_STEP) * DEX_STEP,
  };
}

/** Exploits nouveaux entre deux etats. */
export const feats = (before: Tally, after: Tally): News[] =>
  (Object.keys(after) as Feat[]).filter(f => after[f] > before[f]).map(feat => ({ t: 'feat', feat, n: after[feat] }));

const th = (n: number) => (n === 1 ? '1er' : `${n}e`);
export function featText(name: string, f: Feat, n: number): string {
  switch (f) {
    case 'badge': return n >= 8 ? `${name} a gagné son 8e et dernier badge !` : `${name} a gagné son ${th(n)} badge !`;
    case 'legend': return n > 1 ? `${name} a capturé un Pokémon légendaire, son ${th(n)} !` : `${name} a capturé son premier Pokémon légendaire !`;
    case 'league': return `${name} a vaincu la Ligue Pokémon !`;
    case 'shiny': return n > 1 ? `${name} a attrapé un Pokémon chromatique, son ${th(n)} !` : `${name} a attrapé son premier Pokémon chromatique !`;
    case 'dex': return `${name} a attrapé ${n} espèces différentes !`;
  }
}

/** Texte de chat sur une ligne, sans caracteres de controle. */
export const cleanChat = (text: string): string => text.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);

const FEATS: Feat[] = ['badge', 'legend', 'league', 'shiny', 'dex'];
/** Message recu d'un autre joueur : forme verifiee, tout le reste ignore. */
export function readNews(v: unknown): News | null {
  const m = v as Partial<Record<string, unknown>> | null;
  if (m?.t === 'chat' && typeof m.text === 'string') { const text = cleanChat(m.text); return text ? { t: 'chat', text } : null; }
  if (m?.t === 'feat' && FEATS.includes(m.feat as Feat) && Number.isInteger(m.n) && (m.n as number) > 0 && (m.n as number) < 10000) return { t: 'feat', feat: m.feat as Feat, n: m.n as number };
  return null;
}
