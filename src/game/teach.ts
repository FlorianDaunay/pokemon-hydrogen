/** Maitre des capacites et Ressouvenir : des attaques contre de l'argent (content/tutors.json). */
import data from '../../content/tutors.json';
import { basePp, remindable, tutored } from './mons.ts';
import { monName, moveName } from '../ui/names.ts';
import type { Mon } from './types.ts';
import type { ScriptHost } from './quests.ts';

export const TUTORS = data as { remind: number; moves: Record<string, number> };

/** Attaques du Maitre que ce Pokemon peut apprendre et ne connait pas, avec leur prix. */
export const tutorOffer = (m: Mon): [string, number][] => Object.entries(TUTORS.moves).filter(([id]) => tutored(m.species).has(id) && !m.moves.some(x => x.id === id));

/** Apprend l'attaque, en demandant laquelle oublier s'il en connait deja quatre. Faux si le joueur renonce. */
export async function learn(host: ScriptHost, m: Mon, move: string): Promise<boolean> {
  const name = monName(m), slot = { id: move, pp: basePp(move) };
  if (m.moves.length < 4) m.moves.push(slot);
  else {
    const n = await host.ask!(`${name} connaît déjà quatre attaques. Laquelle oublier pour ${moveName(move)} ?`, [...m.moves.map(x => moveName(x.id)), `Ne pas apprendre ${moveName(move)}`]);
    if (!m.moves[n]) return false;
    await host.say(`1, 2, et… Tada ! ${name} oublie ${moveName(m.moves[n].id)}.`);
    m.moves[n] = slot;
  }
  host.changed();
  await host.say(`${name} apprend ${moveName(move)} !`);
  return true;
}

/** Choix d'un Pokemon de l'equipe ; undefined s'il renonce. */
const which = async (host: ScriptHost, question: string): Promise<Mon | undefined> =>
  host.save.party[await host.ask!(question, [...host.save.party.map(m => `${monName(m)}, N. ${m.level}`), 'Personne'])];

async function sale(host: ScriptHost, m: Mon, list: [string, number][], question: string): Promise<void> {
  const s = host.save, n = await host.ask!(question, [...list.map(([id, p]) => `${moveName(id)} : ${p} ₽`), 'Rien']), pick = list[n];
  if (!pick) return;
  const [move, cost] = pick;
  if (s.money < cost) { await host.say(`Il te manque ${cost - s.money} ₽. Reviens quand tu les auras.`); return; }
  if (!(await learn(host, m, move))) { await host.say('Comme tu veux. Tu n’as rien à payer.'); return; }
  s.money -= cost;
  host.got?.('item');
  host.changed();
}

export async function tutor(host: ScriptHost): Promise<void> {
  if (!host.ask) return;
  const m = await which(host, 'À qui j’apprends quelque chose ?');
  if (!m) return;
  const list = tutorOffer(m);
  if (!list.length) { await host.say(`Je n’ai rien que ${monName(m)} puisse apprendre. Ou il le connaît déjà.`); return; }
  await sale(host, m, list, `Voilà ce que je peux apprendre à ${monName(m)}.`);
}

export async function remind(host: ScriptHost): Promise<void> {
  if (!host.ask) return;
  const m = await which(host, 'Qui veut se souvenir ?');
  if (!m) return;
  const list = remindable(m).map((id): [string, number] => [id, TUTORS.remind]);
  if (!list.length) { await host.say(`${monName(m)} n’a rien oublié. Une mémoire d’éléphant !`); return; }
  await sale(host, m, list, `${monName(m)} pourrait se souvenir de…`);
}
