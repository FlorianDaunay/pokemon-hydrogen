/**
 * Echange en deux phases, sans serveur.
 * 1. Les deux joueurs acceptent exactement la meme paire.
 * 2. Chacun ecrit l'echange dans sa sauvegarde (`pending`), PUIS annonce `prepared`.
 * 3. Recevoir `prepared` de l'autre prouve que son journal contient mon Pokemon : je peux conclure.
 * Coupure entre 2 et 3 : l'echange reste en attente et se regle a la prochaine rencontre (`resolve`).
 */
import type { Mon, PendingTrade, Save } from '../game/types.ts';
import { isMon } from '../save/schema.ts';

/** Un joueur garde avant les identifiants reseau (la partie seule) reste reconnu. */
export const samePlayer = (stored: string, net: string): boolean => stored === net || net.startsWith(`${stored}@`);

export type TradeMsg =
  | { t: 'offer'; id: string; mon: Mon | null }
  | { t: 'accept'; id: string; give: string; receive: string }
  | { t: 'prepared'; id: string }
  | { t: 'cancel'; id: string }
  | { t: 'resolve'; id: string }
  | { t: 'resolved'; id: string; status: 'committed' | 'prepared' | 'unknown' };

export interface TradePort { send(to: string, msg: TradeMsg): void; persist(): Promise<void>; changed(): void;
  /** Pokemon recu, avant la sauvegarde : Pokedex, bonheur, evolution par echange. */
  received?(mon: Mon, gave: string): void }

export interface Session {
  id: string; partner: string; partnerName: string;
  mine: Mon | null; theirs: Mon | null;
  iAccept: boolean; theyAccept: boolean;
  state: 'open' | 'prepared' | 'done';
}

/** Identifiant commun aux deux joueurs, sans negociation. */
export const tradeId = (a: string, b: string, nonce: string) => [...[a, b].sort(), nonce].join('~');

export const isLocked = (s: Save, uid: string) => s.trades.pending.some(p => p.give === uid);

export function commit(s: Save, id: string): { mon: Mon; gave: string } | null {
  const i = s.trades.pending.findIndex(p => p.id === id);
  if (i < 0) return null;
  const [p] = s.trades.pending.splice(i, 1);
  s.trades.done.push(id);
  const owned = [...s.party, ...s.box].some(m => m.uid === p.receive.uid && m.uid !== p.give);
  const mon = owned ? { ...p.receive, uid: crypto.randomUUID() } : p.receive;
  for (const list of [s.party, s.box]) {
    const at = list.findIndex(m => m.uid === p.give);
    if (at >= 0) { const gave = list[at].species; list[at] = mon; return { mon, gave }; }
  }
  s.box.push(mon);
  return { mon, gave: '' };
}

export class Trades {
  session: Session | null = null;
  private me: Save;
  private port: TradePort;
  constructor(me: Save, port: TradePort) { this.me = me; this.port = port; }

  open(id: string, partner: string, partnerName: string): Session {
    if (this.session?.state === 'open') this.cancel();
    this.session = { id, partner, partnerName, mine: null, theirs: null, iAccept: false, theyAccept: false, state: 'open' };
    this.port.changed();
    return this.session;
  }

  offer(mon: Mon | null): void {
    const s = this.session;
    if (s?.state !== 'open' || (mon && isLocked(this.me, mon.uid))) return;
    s.mine = mon ? structuredClone(mon) : null;
    s.iAccept = s.theyAccept = false;
    this.port.send(s.partner, { t: 'offer', id: s.id, mon: s.mine });
    this.port.changed();
  }

  async accept(): Promise<void> {
    const s = this.session;
    if (s?.state !== 'open' || !s.mine || !s.theirs) return;
    s.iAccept = true;
    this.port.send(s.partner, { t: 'accept', id: s.id, give: s.mine.uid, receive: s.theirs.uid });
    this.port.changed();
    await this.prepareIfReady(s);
  }

  cancel(): void {
    const s = this.session;
    if (s?.state !== 'open') return;
    this.port.send(s.partner, { t: 'cancel', id: s.id });
    this.session = null;
    this.port.changed();
  }

  async receive(from: string, msg: TradeMsg): Promise<void> {
    if (msg.t === 'resolve') return this.answer(from, msg.id);
    const pending = this.me.trades.pending.find(p => p.id === msg.id && samePlayer(p.partner, from));
    if (msg.t === 'resolved') {
      if (!pending) return;
      const got = msg.status === 'unknown' ? (this.drop(pending), null) : commit(this.me, msg.id);
      return this.finish(msg.id, got);
    }
    const s = this.session;
    if (s?.id !== msg.id || s.partner !== from) return;
    if (msg.t === 'offer' && s.state === 'open') {
      s.theirs = isMon(msg.mon) ? msg.mon : null;
      s.iAccept = s.theyAccept = false;
    } else if (msg.t === 'accept' && s.state === 'open') {
      // Acceptation d'une offre perimee : ignoree.
      if (msg.give !== s.theirs?.uid || msg.receive !== s.mine?.uid) return;
      s.theyAccept = true;
      await this.prepareIfReady(s);
    } else if (msg.t === 'cancel' && s.state === 'open') this.session = null;
    else if (msg.t === 'prepared') {
      // L'autre n'a pu se preparer qu'avec mon acceptation, mais mon journal peut encore etre en cours d'ecriture.
      await this.preparing;
      const got = commit(this.me, msg.id);
      if (got) return this.finish(msg.id, got);
    }
    this.port.changed();
  }

  private preparing: Promise<void> = Promise.resolve();

  private prepareIfReady(s: Session): Promise<void> {
    if (!s.iAccept || !s.theyAccept || s.state !== 'open' || !s.mine || !s.theirs) return Promise.resolve();
    s.state = 'prepared';
    this.me.trades.pending.push({ id: s.id, partner: s.partner, partnerName: s.partnerName, give: s.mine.uid, receive: s.theirs, at: Date.now() });
    this.preparing = this.port.persist().then(() => { this.port.send(s.partner, { t: 'prepared', id: s.id }); this.port.changed(); });
    return this.preparing;
  }

  private async finish(id: string, got: ReturnType<typeof commit> = null): Promise<void> {
    if (got) this.port.received?.(got.mon, got.gave);
    if (this.session?.id === id) this.session.state = 'done';
    await this.port.persist();
    this.port.changed();
  }

  private drop(p: PendingTrade): void {
    this.me.trades.pending = this.me.trades.pending.filter(x => x !== p);
  }

  /** Abandon manuel si l'autre joueur ne revient jamais. Risque assume : un doublon, jamais une perte. */
  async forget(id: string): Promise<void> {
    const p = this.me.trades.pending.find(x => x.id === id);
    if (p) { this.drop(p); await this.finish(id); }
  }

  peerJoined(partner: string): void {
    for (const p of this.me.trades.pending) if (samePlayer(p.partner, partner)) this.port.send(partner, { t: 'resolve', id: p.id });
  }

  peerLeft(partner: string): void {
    if (this.session?.partner !== partner) return;
    if (this.session.state !== 'done') this.session = null;
    this.port.changed();
  }

  private answer(from: string, id: string): void {
    const status = this.me.trades.done.includes(id) ? 'committed' : this.me.trades.pending.some(p => p.id === id) ? 'prepared' : 'unknown';
    // Repondre "unknown" m'interdit de me preparer ensuite sur cet echange.
    if (status === 'unknown' && this.session?.id === id) { this.session = null; this.port.changed(); }
    this.port.send(from, { t: 'resolved', id, status });
  }
}
