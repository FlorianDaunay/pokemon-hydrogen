import type { Command, Trainer, TrainerMon } from './types.ts';

/** Niveau de reference d'un champion selon le nombre de badges deja obtenus. */
export const LEVEL_CURVE = [14, 21, 27, 33, 38, 43, 48, 53, 60];

const curve = (badges: number) => LEVEL_CURVE[Math.min(Math.max(badges, 0), LEVEL_CURVE.length - 1)];

/**
 * Equipe reellement affrontee : le plus haut palier atteint, dont les niveaux suivent la courbe
 * si le joueur a plus de badges que ce palier. Un dresseur mineur peut donc n'avoir qu'un palier.
 */
export function teamFor(trainer: Trainer, badges: number, count = 0): TrainerMon[] {
  const tiers = [...trainer.tiers].sort((a, b) => a.badges - b.badges);
  const tier = tiers.findLast(t => t.badges <= badges) ?? tiers[0];
  if (!tier) return [];
  const bonus = Math.max(0, curve(badges) - curve(tier.badges)) + Math.min(10, 2 * count);
  return tier.team.map(m => ({ ...m, level: Math.min(100, m.level + bonus) }));
}

/** Dialogue d'un dresseur : defi la premiere fois, simple conversation une fois battu. */
export function scriptFor(t: Trainer): Command[] {
  const l = t.lines ?? { intro: 'En garde !', lose: 'Bien joué...', after: 'Quel combat !' };
  return [{ if: { flag: `battu.${t.id}` }, then: [{ say: l.after }], else: [{ say: l.intro }, { battle: t.id, win: [{ say: l.lose }, ...t.win ?? []] }] }];
}
