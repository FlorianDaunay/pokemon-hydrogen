/**
 * Reseau pair a pair sans hote : chaque joueur est relie a tous les autres et reste autonome.
 * Le depart de n'importe qui ne coupe donc rien, et sans reseau le jeu continue en solo.
 */
import { joinRoom, type MessageAction, type Room } from 'trystero';
import type { Dir } from '../game/types.ts';
import type { BattleMsg } from '../battle/session.ts';
import type { Mon } from '../game/types.ts';
import { readNews, type News } from './news.ts';
import type { TradeMsg } from './trade.ts';

/** `playerId` : identifiant reseau, celui de la partie suivi de celui du navigateur (voir `netId`). */
export type Profile = { playerId: string; name: string; look: string; follower: string };

/**
 * Identifiant reseau d'une partie dans ce navigateur. Une meme sauvegarde copiee dans un autre navigateur y devient un autre
 * joueur, sans toucher a l'identifiant de la partie, qui reste le dresseur d'origine de ses Pokemon.
 */
export function netId(playerId: string): string {
  let device = '';
  try { device = localStorage.getItem('hydrogen.appareil') ?? ''; } catch { /* stockage refuse */ }
  if (!/^[a-z0-9]{8,16}$/.test(device)) {
    device = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    try { localStorage.setItem('hydrogen.appareil', device); } catch { /* il changera au prochain chargement */ }
  }
  return `${playerId}@${device}`;
}
export type Place = { map: string; x: number; y: number; dir: Dir; run: boolean; /** Planche de la monture, sur l'eau. */ ride?: string; fish?: boolean; /** A velo. */ bike?: boolean; /** Sur un pont suspendu. */ up?: boolean };
export type Direct =
  | { kind: 'trade'; msg: TradeMsg }
  | { kind: 'battle'; msg: BattleMsg }
  | { kind: 'team'; id: string; team: Mon[]; seed: number[]; again?: boolean }
  | { kind: 'invite'; id: string; what: Meeting; flat?: boolean }
  | { kind: 'invite-ok' | 'invite-no'; id: string };
export type Meeting = 'trade' | 'battle';

export interface MeshEvents {
  profile(p: Profile): void;
  place(playerId: string, at: Place): void;
  left(playerId: string): void;
  direct(playerId: string, msg: Direct): void;
  /** Chat et exploits, envoyes a tout le salon. */
  news(playerId: string, msg: News): void;
  /** Navigateurs relies, et le reseau en panne. */
  status(peers: number, offline: boolean): void;
}

const DIRS = ['up', 'down', 'left', 'right'];
const str = (v: unknown, max: number) => typeof v === 'string' && v.length > 0 && v.length <= max;

export class Mesh {
  private room: Room | null = null;
  /** peerId (connexion) -> playerId (sauvegarde) */
  private players = new Map<string, string>();
  private lines = new Map<string, Promise<void>>();
  private profileAct!: MessageAction<Profile>;
  private placeAct!: MessageAction<Place>;
  private directAct!: MessageAction<string>;
  private newsAct!: MessageAction<News>;
  roomId: string;
  private profile: Profile;
  private place: Place;
  private on: MeshEvents;
  private rejoin = () => { void this.restart(); };

  constructor(roomId: string, profile: Profile, place: Place, on: MeshEvents) {
    this.roomId = roomId;
    this.profile = profile;
    this.place = place;
    this.on = on;
    addEventListener('online', this.rejoin);
    this.join();
  }

  private join(): void {
    try {
      const room = joinRoom({ appId: 'pokemon-hydrogen-fangame', password: `hydrogen-${this.roomId}` }, this.roomId);
      this.room = room;
      this.profileAct = room.makeAction<Profile>('profile');
      this.placeAct = room.makeAction<Place>('place');
      this.directAct = room.makeAction<string>('direct');
      this.newsAct = room.makeAction<News>('news');
      this.newsAct.onMessage((m, { peerId }) => {
        const id = this.players.get(peerId), msg = readNews(m);
        if (id && msg) this.on.news(id, msg);
      });
      this.profileAct.onMessage((p, { peerId }) => {
        if (!str(p?.playerId, 80) || !str(p.name, 20) || !str(p.look, 200) || typeof p.follower !== 'string' || p.playerId === this.profile.playerId) return;
        // Meme joueur revenu avec une nouvelle connexion : l'ancienne est oubliee sans le faire disparaitre.
        for (const [old, id] of this.players) if (id === p.playerId && old !== peerId) this.players.delete(old);
        this.players.set(peerId, p.playerId);
        this.on.profile(p);
      });
      this.placeAct.onMessage((m, { peerId }) => {
        const id = this.players.get(peerId);
        if (id && str(m?.map, 64) && Number.isInteger(m.x) && Number.isInteger(m.y) && DIRS.includes(m.dir) && (m.ride === undefined || str(m.ride, 20))) this.on.place(id, m);
      });
      this.directAct.onMessage((m, { peerId }) => {
        const id = this.players.get(peerId);
        if (!id) return;
        try { this.on.direct(id, JSON.parse(m) as Direct); } catch (e) { console.warn('Message ignoré', e); }
      });
      room.onPeerJoin(({ peerId }) => {
        this.safe(this.profileAct.send(this.profile, { target: peerId }));
        this.safe(this.placeAct.send(this.place, { target: peerId }));
        this.count();
      });
      room.onPeerLeave(({ peerId }) => { this.forget(peerId); this.count(); });
      room.onError(e => console.warn('Réseau :', e.code, e.message));
    } catch (e) {
      console.warn('Réseau indisponible, partie en solo', e);
    }
    this.count();
  }

  private safe(p: Promise<void>): void { p.catch(e => console.warn('Envoi impossible', e)); }

  private forget(peerId: string): void {
    this.lines.delete(peerId);
    const id = this.players.get(peerId);
    if (this.players.delete(peerId) && id) this.on.left(id);
  }

  private count(): void { this.on.status(this.room ? Object.keys(this.room.getPeers()).length : 0, !this.room); }

  /** Change de salon : les joueurs de l'ancien disparaissent. */
  switch(roomId: string): void {
    if (roomId === this.roomId) return;
    this.roomId = roomId;
    void this.restart();
  }

  move(at: Place): void {
    this.place = at;
    if (this.players.size) this.safe(this.placeAct.send(at));
  }

  update(profile: Profile): void {
    this.profile = profile;
    if (this.players.size) this.safe(this.profileAct.send(profile));
  }

  /** A tout le salon. Personne n'est la : rien ne part, rien n'est garde. */
  tell(msg: News): void {
    if (this.players.size) this.safe(this.newsAct.send(msg));
  }

  send(playerId: string, msg: Direct): void {
    const target = [...this.players].find(([, id]) => id === playerId)?.[0];
    if (!target) return;
    // Les envois a un meme joueur partent l'un apres l'autre, pour garder leur ordre.
    const last = this.lines.get(target) ?? Promise.resolve(), text = JSON.stringify(msg);
    this.lines.set(target, last.then(() => this.directAct.send(text, { target })).catch(e => console.warn('Envoi impossible', e)));
  }

  private async restart(): Promise<void> {
    for (const peer of [...this.players.keys()]) this.forget(peer);
    const old = this.room;
    this.room = null;
    this.count();
    try { await old?.leave(); } catch { /* deja coupe */ }
    this.join();
  }

  leave(): void {
    removeEventListener('online', this.rejoin);
    void this.room?.leave();
    this.room = null;
  }
}
