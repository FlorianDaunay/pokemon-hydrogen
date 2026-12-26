import { dayOf, deliveredToday, FLAGS, fits, ordersOf, part, points, price, rankName, reward, score, sellMon, spare } from './atomic.ts';
import { monName, speciesName } from '../ui/names.ts';
import { remind, tutor } from './teach.ts';
import type { Command, Condition, Mon, Quest, Save } from './types.ts';

export function check(c: Condition, s: Save): boolean {
  if ('flag' in c) return (s.flags[c.flag] ?? 0) >= (c.min ?? 1);
  if ('badges' in c) return s.badges.length >= c.badges;
  if ('badge' in c) return s.badges.includes(c.badge);
  if ('item' in c) return (s.bag[c.item] ?? 0) >= (c.count ?? 1);
  if ('quest' in c) return (s.quests[c.quest] ?? -1) >= (c.step ?? 0);
  if ('mon' in c) return (s.party ?? []).some(m => m.species === c.mon);
  if ('all' in c) return c.all.every(x => check(x, s));
  if ('any' in c) return c.any.some(x => check(x, s));
  return !check(c.not, s);
}

/** Etapes que le jeu note lui-meme, sans script. */
export const MILESTONES: Record<string, { what: string; done: (s: Save) => boolean }> = {
  'debut.veilleuse': { what: 'première veilleuse rallumée', done: s => Object.keys(s.flags).some(f => f.startsWith('veilleuse.')) },
  'debut.capture': { what: 'premier Pokémon attrapé ou reçu', done: s => (s.party?.length ?? 0) + (s.box?.length ?? 0) > 1 },
  'debut.dresseur': { what: 'premier Dresseur battu', done: s => Object.keys(s.flags).some(f => f.startsWith('battu.')) },
};

/** Objectif a garder sous les yeux : premiere quete en cours qui en propose un. */
export function objective(quests: Quest[], s: Save): string | null {
  for (const q of quests) { const step = q.steps[s.quests[q.id] ?? -1]; if (step?.hint) return step.hint; }
  return null;
}

/** Fait avancer les quetes commencees. Les etapes deja remplies sont franchies d'un coup : aucun ordre n'est impose au joueur. */
export function advanceQuests(quests: Quest[], s: Save): Quest[] {
  const changed: Quest[] = [];
  for (const [flag, m] of Object.entries(MILESTONES)) if (!s.flags[flag] && m.done(s)) s.flags[flag] = 1;
  for (const q of quests) {
    const from = s.quests[q.id];
    if (from === undefined) continue;
    let step = from;
    while (step < q.steps.length && check(q.steps[step].done, s)) step++;
    if (step !== from) { s.quests[q.id] = step; changed.push(q); }
  }
  return changed;
}

export interface ScriptHost {
  save: Save;
  say(text: string): Promise<void>;
  heal(): void;
  shop(shelf?: string): Promise<void>;
  /** Renvoie vrai si le joueur gagne. */
  battle(trainerId: string): Promise<boolean>;
  /** Renvoie vrai si le legendaire est attrape ou mis K.O. */
  legend?(id: string): Promise<boolean>;
  /** Deroulement d'une coupe : tirage, combats et prix. */
  cup?(id: string): Command[];
  /** Habille l'adversaire de la coupe. */
  enter?(char: string): void;
  changed(): void;
  /** Numero de la reponse choisie. */
  ask?(question: string, answers: string[]): Promise<number>;
  /** Annonce un objet recu. */
  found?(item: string, count: number): Promise<void>;
  go?(map: string): Promise<void>;
  /** Pokemon offert. */
  receive?(species: string, level: number): void;
  /** Comptoir de revente du Masque : se termine quand le joueur le ferme. */
  market?(): Promise<void>;
  /** Le joueur vient de recevoir quelque chose. */
  got?(what: 'item' | 'badge'): void;
}

export async function runScript(commands: Command[], host: ScriptHost): Promise<void> {
  const s = host.save;
  for (const c of commands) {
    if ('say' in c) { await host.say(fill(c.say, s)); continue; }
    if ('if' in c) { await runScript((check(c.if, s) ? c.then : c.else) ?? [], host); continue; }
    if ('battle' in c) {
      if (!(await host.battle(c.battle))) return;
      s.flags[`battu.${c.battle}`] = 1;
      host.changed();
      await runScript(c.win ?? [], host);
      continue;
    }
    if ('legend' in c) { if (!(await host.legend?.(c.legend))) return; host.changed(); continue; }
    if ('cup' in c) { await runScript(host.cup?.(c.cup) ?? [], host); continue; }
    if ('shop' in c) { await host.shop(c.shop === true ? undefined : c.shop); continue; }
    if ('ask' in c) { const n = await host.ask?.(fill(c.ask, s), c.options.map(o => o.text)) ?? 0; await runScript(c.options[n]?.then ?? [], host); continue; }
    if ('go' in c) { await host.go?.(c.go); continue; }
    if ('order' in c) { await deliver(host); continue; }
    if ('sell' in c) { await resell(host); continue; }
    if ('tutor' in c) { await tutor(host); continue; }
    if ('remind' in c) { await remind(host); continue; }
    if ('find' in c) {
      const n = c.count ?? 1;
      s.bag[c.find] = (s.bag[c.find] ?? 0) + n;
      host.got?.('item');
      host.changed();
      await host.found?.(c.find, n);
      continue;
    }
    if ('enter' in c) { s.flags['serie.rival'] = +!!c.enter; host.enter?.(c.enter); host.changed(); continue; }
    if ('set' in c) s.flags[c.set] = c.value ?? 1;
    else if ('add' in c) s.flags[c.add] = (s.flags[c.add] ?? 0) + 1;
    else if ('give' in c) { s.bag[c.give] = (s.bag[c.give] ?? 0) + (c.count ?? 1); host.got?.('item'); }
    else if ('take' in c) { const left = (s.bag[c.take] ?? 0) - (c.count ?? 1); if (left > 0) s.bag[c.take] = left; else delete s.bag[c.take]; }
    else if ('money' in c) { s.money += c.money; host.got?.('item'); }
    else if ('mon' in c) { host.receive?.(c.mon, c.level); host.got?.('item'); }
    else if ('quest' in c) s.quests[c.quest] ??= 0;
    else if ('badge' in c) { if (!s.badges.includes(c.badge)) s.badges.push(c.badge); host.got?.('badge'); }
    else host.heal();
    host.changed();
  }
}

const fill = (text: string, s: Save) => text.replaceAll('{joueur}', s.name).replaceAll('{rang}', rankName(s)).replaceAll('{points}', String(points(s)));
const sex = { M: ' mâle', F: ' femelle' } as const;
/** Precise ce qui vient de la boite, dans les listes. */
const where = (s: Save, m: Mon) => (s.party.includes(m) ? '' : ', boîte');

/** Commandes du jour : une par palier, livrable une fois. On ne cede jamais son dernier Pokemon en forme. */
async function deliver(host: ScriptHost): Promise<void> {
  const s = host.save, ask = host.ask;
  if (!ask) return;
  const day = dayOf(), list = ordersOf(day), done = deliveredToday(s, day);
  const n = await ask('Les commandes du jour. Les mêmes pour toute la Team. Demain, il y en aura d’autres.', [...list.map(({ tier, order, index }) => `${done & 1 << index ? '✓ ' : ''}${tier.name} : ${speciesName(order.species)}${order.gender ? sex[order.gender] : ''}, N. ${order.level} ou plus`), 'Rien']);
  const pick = list[n];
  if (!pick) return;
  if (done & 1 << pick.index) { await host.say('Celle-là est déjà livrée. Reviens demain.'); return; }
  const pay = reward(pick.tier, s);
  await host.say(pick.order.by);
  await host.say(`Paye : ${pay} ₽ et ${pick.tier.points} points de confiance.`);
  const ok = spare(s).filter(m => fits(pick.order, m));
  if (!ok.length) { await host.say('Tu n’as rien de tel, ni dans ton équipe ni dans ta boîte. Reviens avec, avant minuit.'); return; }
  const m = ok[await ask('Lequel tu livres ?', [...ok.map(m => `${monName(m)}, N. ${m.level}${where(s, m)}`), 'Je garde mes Pokémon'])];
  if (!m || await ask(`${monName(m)} partira pour de bon. Tu es sûr ?`, ['Non, je le garde', 'Oui, je le livre']) !== 1) { await host.say('Comme tu veux. La commande attend jusqu’à minuit.'); return; }
  part(s, m);
  s.money += pay;
  score(s, pick.tier.points);
  s.flags[FLAGS.day] = day;
  s.flags[FLAGS.done] = done | 1 << pick.index;
  s.flags[FLAGS.delivered] = (s.flags[FLAGS.delivered] ?? 0) + 1;
  host.got?.('item');
  host.changed();
  await host.say(`${monName(m)} monte dans une caisse. Tu reçois ${pay} ₽.`);
}

/** Revente : le prix depend de l'espece, du niveau, des IV et de la rarete. Avec un ecran, le comptoir s'ouvre ; sinon, une liste. */
async function resell(host: ScriptHost): Promise<void> {
  const s = host.save, ask = host.ask, list = spare(s);
  if (!list.length) { await host.say('Rien à vendre. Ton dernier Pokémon, je n’en veux pas : sans lui, tu ne repartirais pas.'); return; }
  if (host.market) {
    const sold = s.flags[FLAGS.sold] ?? 0, cash = s.money;
    await host.market();
    const n = (s.flags[FLAGS.sold] ?? 0) - sold;
    await host.say(n ? `${n > 1 ? `${n} Pokémon` : 'Un Pokémon'} pour ${(s.money - cash).toLocaleString('fr-FR')} ₽. Ils partent ce soir, dans des caisses percées de trous.` : 'Les sentiments, ça ne paie pas. Mais je comprends.');
    return;
  }
  if (!ask) return;
  const m = list[await ask('Montre-moi ce que tu as. Ta boîte aussi, je prends tout.', [...list.map(m => `${monName(m)}, N. ${m.level}${where(s, m)} : ${price(m, s)} ₽`), 'Rien'])];
  if (!m) return;
  const gain = price(m, s);
  if (await ask(`${gain} ₽ pour ${monName(m)}. Tu ne le reverras pas. On fait affaire ?`, ['Non, je le garde', 'Oui, je le vends']) !== 1) { await host.say('Les sentiments, ça ne paie pas. Mais je comprends.'); return; }
  sellMon(s, m);
  host.got?.('item');
  host.changed();
  await host.say(`Marché conclu : ${gain} ₽. ${monName(m)} s’en va dans une caisse percée de trous.`);
}
