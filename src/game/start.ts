/** Debut de partie. */
import questsJson from '../../content/quests.json';
import type { Mon, Quest, Save } from './types.ts';
import { createMon } from './mons.ts';
import { MAPS } from './places.ts';
import { starterMoves } from './starters.ts';
import { SAVE_VERSION } from '../save/schema.ts';

export const START_MAP = 'atomia';
export const SPAWNS = MAPS[START_MAP].spawns;

export interface NewGame { name: string; look: string; colors: Record<string, string>; starter: string; spawn: number; /** Surnom du premier Pokemon. */ nickname?: string }
export function newGame({ name, look, colors, starter, spawn, nickname }: NewGame, now = Date.now()): Save {
  const s = SPAWNS[spawn], playerId = crypto.randomUUID(), pos = { map: START_MAP, x: s.x, y: s.y, dir: s.dir }, mon: Mon = createMon({ species: starter, level: 5, moves: starterMoves(starter) }, { id: playerId, name });
  if (nickname?.trim()) mon.nickname = nickname.trim().slice(0, 12);
  return {
    version: SAVE_VERSION, playerId, name, look, colors, createdAt: now, updatedAt: now, playSeconds: 0, pos, home: { ...pos },
    party: [mon], box: [], bag: { potion: 3, pokeball: 5 }, money: 3000, badges: [], flags: {}, quests: Object.fromEntries((questsJson as Quest[]).filter(q => q.auto).map(q => [q.id, 0])), trades: { pending: [], done: [] }, dex: { [starter]: 2 },
  };
}
