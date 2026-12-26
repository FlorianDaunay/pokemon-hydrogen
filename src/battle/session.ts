/**
 * Un combat en cours, sans affichage : le joueur appelle `act`, l'ecran rejoue `events`.
 * Sauvages et dresseurs : objets, capture, fuite et experience sont ajoutes autour du simulateur.
 * Entre joueurs : chacun simule le meme combat (meme graine). Un choix n'est revele qu'une fois les deux verrouilles.
 */
import itemsJson from '../../content/items.json';
import { ballRate, baseFriendship, befriend, expAt, expGain, expRatio, gainEvs, levelUp, throwBall } from '../game/growth.ts';
import { basePp, maxHp } from '../game/mons.ts';
import type { Mon, Save, Stats } from '../game/types.ts';
import { itemName, monName, moveName } from '../ui/names.ts';
import { BattleEngine, pickChoice, type Choice, type SideId } from './engine.ts';
import { Narrator, type Ev } from './log.ts';

export interface ItemDef {
  num: number; price: number; ball?: number; heal?: number; cure?: string; revive?: number; pp?: number; allMoves?: boolean;
  boost?: keyof Stats | 'accuracy'; focus?: boolean; repel?: number; candy?: boolean; /** Vitamine : caracteristique renforcee. */ ev?: keyof Stats; stone?: boolean;
  /** Canne a peche, de 1 a 3. */
  rod?: number;
  /** CS : apprend cette attaque, autant de fois qu'on veut, et sert sur la carte. */
  teach?: string;
  /** Velo. Simple objet cle, qui sert en l'ayant sur soi. */
  bike?: boolean; key?: boolean;
  /** Cable Link : declenche une evolution par echange, sans echange. */
  link?: boolean;
  /** Objet propre au jeu : nom, description, et objet dont il prend l'icone. */
  name?: string; desc?: string; icon?: number;
  /** A faire tenir, a revendre, pour toute l'equipe. */
  held?: boolean; /** Mega-Gemme : forme obtenue. */ mega?: string; sell?: boolean; allParty?: boolean;
}
export const ITEMS = itemsJson as Record<string, ItemDef>;

export type Action = Choice | { item: string; target?: string; move?: string } | { run: true };
export type Outcome = 'win' | 'loss' | 'tie' | 'caught' | 'fled' | 'cancelled';
export type BattleMsg =
  | { t: 'lock'; id: string; n: number; sum: string }
  | { t: 'choice'; id: string; n: number; choice: Choice }
  /** Relance : l'autre attend encore ma decision `n`. */
  | { t: 'ask'; id: string; n: number }
  | { t: 'forfeit'; id: string }
  | { t: 'abort'; id: string };

export interface Setup {
  kind: 'wild' | 'trainer' | 'player';
  save: Save;
  foes: Mon[];
  foeName?: string;
  /** Argent d'un dresseur, par niveau de son dernier Pokemon. */
  money?: number;
  hour?: number;
  /** Fuyard : il file a la fin du tour, sauf s'il dort, s'il est gele ou pris au piege. */
  flees?: boolean;
  /** Meteo du simulateur (raindance, hail...). */
  weather?: string;
  random?: () => number;
  seed?: [number, number, number, number];
  duel?: { id: string; me: SideId; team: Mon[]; send: (m: BattleMsg) => void };
}

/** Objet cle sans lequel les Mega-Gemmes ne reagissent pas. */
export const MEGA_RING = 'megaring';
const NO_EFFECT = "Cela n'aurait aucun effet.";
/** Argent perdu par niveau du meilleur Pokemon, selon le nombre de badges. */
const PANIC = [8, 16, 24, 36, 48, 64, 80, 100, 120];

/** Utilise un objet de soin, en combat ou non. Renvoie le texte, ou null si sans effet. */
export function applyMedicine(id: string, m: Mon, moveId?: string, confused = false): string | null {
  const it = ITEMS[id], name = monName(m);
  if (it.revive) {
    if (m.hp > 0) return null;
    m.hp = Math.max(1, Math.floor(maxHp(m) * it.revive));
    m.status = '';
    return `${name} est de nouveau en forme !`;
  }
  if (m.hp <= 0) return null;
  if (it.pp) {
    const slots = m.moves.filter(x => (it.allMoves || x.id === moveId) && x.pp < basePp(x.id));
    if (!slots.length) return null;
    for (const x of slots) x.pp = Math.min(basePp(x.id), x.pp + it.pp);
    return `Les PP de ${it.allMoves ? name : moveName(slots[0].id)} sont restaurés !`;
  }
  const sick = m.status === 'tox' ? 'psn' : m.status, gained = it.heal ? Math.min(it.heal, maxHp(m) - m.hp) : 0;
  const cures = !!it.cure && ((!!sick && (it.cure === 'all' || it.cure === sick)) || (it.cure === 'all' && confused));
  if (!gained && !cures) return null;
  m.hp += gained;
  if (cures) m.status = '';
  return gained ? `${name} récupère ${gained} PV !` : `${name} est guéri !`;
}

export class BattleSession {
  readonly events: Ev[] = [];
  readonly kind: Setup['kind'];
  readonly id: string;
  readonly me: SideId;
  readonly team: Mon[];
  readonly foes: Mon[];
  readonly foeName: string | null;
  outcome: Outcome | null = null;
  /** Pokemon attrape, deja range dans l'equipe ou la boite. */
  caught: Mon | null = null;
  /** Pokemon ayant gagne un niveau : a verifier pour les evolutions. */
  readonly leveled = new Set<string>();
  /** Choix envoye, en attente de l'autre joueur. */
  sent = false;
  onChange: () => void = () => {};
  private engine: BattleEngine;
  private foe: SideId;
  private setup: Setup;
  private save: Save;
  private random: () => number;
  private voice: Narrator;
  /** Adversaire -> mes Pokemon qui l'ont affronte, pour partager l'experience. */
  private faced = new Map<string, Set<string>>();
  private active: { me?: string; foe?: string } = {};
  private runs = 0;
  // Duel : numero de la decision en cours et ce qui a deja ete echange pour elle.
  private n = 0;
  private needMine = false;
  private needTheirs = false;
  private mine: Choice | null = null;
  private revealed = false;
  private theirLock = -1;
  private sum = '';
  private inbox: BattleMsg[] = [];
  /** Mes choix reveles, pour les renvoyer s'ils se sont perdus. */
  private history: Choice[] = [];

  constructor(s: Setup) {
    this.setup = s; this.kind = s.kind; this.save = s.save; this.foes = s.foes;
    this.me = s.duel?.me ?? 'p1';
    this.foe = this.me === 'p1' ? 'p2' : 'p1';
    this.id = s.duel?.id ?? '';
    this.team = s.duel?.team ?? s.save.party;
    this.foeName = s.foeName ?? null;
    this.random = s.random ?? Math.random;
    const roll = () => Math.floor(this.random() * 65536);
    const teams = { [this.me]: this.team, [this.foe]: this.foes } as Record<SideId, Mon[]>;
    this.engine = new BattleEngine({ p1: { name: 'p1', team: teams.p1 }, p2: { name: 'p2', team: teams.p2 } }, s.seed ?? [roll(), roll(), roll(), roll()], s.weather);
    this.voice = new Narrator(this.me, teams, s.kind === 'wild' ? 'sauvage' : 'ennemi', this.foeName);
    if (this.foeName) this.say(s.kind === 'player' ? `Duel contre ${this.foeName} !` : `${this.foeName} te défie !`);
    this.settle();
  }

  private say(text: string): void { this.events.push({ t: 'text', text }); }
  get view() { return this.engine.view(this.me); }
  /** Mon Pokemon tel qu'il est en ce moment dans le combat. */
  live(m: Mon): Mon { return { ...m, ...this.engine.live(m) }; }
  /** Forme que mon Pokemon peut prendre, si j'ai le bracelet. */
  get mega(): string | null { return this.save.bag[MEGA_RING] > 0 ? this.view.mega : null; }
  /** Le joueur doit choisir quelque chose. */
  get asking(): boolean { return !this.outcome && !this.sent && !this.view.waiting; }

  /** Renvoie un message si l'action est impossible. */
  act(a: Action): string | null {
    if (!this.asking) return 'Patiente un instant.';
    if ('move' in a && 'mega' in a && a.mega && !this.mega) return 'La Méga-Évolution est impossible.';
    try {
      const error = this.kind === 'player' ? this.duelAct(a) : this.soloAct(a);
      if (!error) this.onChange();
      return error;
    } catch (e) {
      console.error('Combat interrompu', e);
      if (this.kind === 'player') this.setup.duel!.send({ t: 'abort', id: this.id });
      this.cancel('Une erreur interrompt le combat. Ton équipe est intacte.');
      return null;
    }
  }

  private soloAct(a: Action): string | null {
    const v = this.view;
    if (v.forced && !('switch' in a)) return 'Choisis un Pokémon à envoyer.';
    const foe = this.engine.view(this.foe), bolts = !foe.waiting && this.bolting();
    const answer = foe.waiting || bolts ? null : this.foeChoice();
    if ('item' in a) {
      if (v.locked) return 'Impossible maintenant.';
      const error = this.useItem(a.item, a.target, a.move);
      if (error) return error;
      if (this.outcome) { this.close(); return null; }
      this.engine.pass(this.me);
    } else if ('run' in a) {
      if (this.kind === 'trainer') return 'Impossible de fuir un combat de dresseur !';
      const free = this.engine.ability(this.me) === 'runaway' || v.active.item === 'smokeball';
      if (v.trapped && !free) return 'Impossible de fuir !';
      const mine = this.engine.speed(this.me), theirs = this.engine.speed(this.foe);
      this.runs++;
      if (free || mine >= theirs || this.random() * 256 < Math.floor(mine * 128 / Math.max(1, theirs)) + 30 * this.runs) {
        this.say('Tu prends la fuite !');
        this.outcome = 'fled';
        this.close();
        return null;
      }
      this.say('Impossible de fuir !');
      this.engine.pass(this.me);
    } else if (!this.engine.choose(this.me, a)) return this.refusal(a);
    if (bolts) this.engine.passLast(this.foe);
    if (answer && !this.engine.choose(this.foe, answer)) this.engine.choose(this.foe, 'default');
    this.settle();
    if (!this.outcome && this.bolting()) {
      this.say(`${monName(this.foes[0])} s’enfuit d’un bond !`);
      this.outcome = 'fled';
      this.close();
    }
    return null;
  }

  private bolting(): boolean { const v = this.engine.view(this.foe); return !!this.setup.flees && !v.trapped && v.status !== 'slp' && v.status !== 'frz'; }

  private refusal(a: Choice): string {
    if ('switch' in a) return this.view.trapped ? 'Ton Pokémon ne peut pas être rappelé !' : 'Ce Pokémon ne peut pas se battre.';
    const m = this.view.moves.find(x => x.id === a.move);
    return m && m.pp <= 0 ? "Il n'y a plus de PP pour cette attaque !" : 'Cette attaque est bloquée !';
  }

  private foeChoice(): Choice | 'default' {
    if (this.kind === 'trainer') return pickChoice(this.engine, this.foe, this.foes);
    const usable = this.engine.view(this.foe).moves.filter(m => !m.disabled && m.pp > 0);
    return usable.length ? { move: usable[Math.floor(this.random() * usable.length)].id } : 'default';
  }

  // --- Objets ---

  private useItem(id: string, target?: string, moveId?: string): string | null {
    const it = ITEMS[id], used = `${this.save.name} utilise ${itemName(id)} !`;
    if (!it || !(this.save.bag[id] > 0)) return "Tu n'en as plus.";
    if (it.ball) {
      if (this.kind !== 'wild') return 'On ne vole pas les Pokémon des autres dresseurs !';
      if (this.engine.isHidden(this.foe)) return 'Le Pokémon est hors de portée !';
      this.spend(id);
      this.throwBall(id, it.ball);
      return null;
    }
    if (it.boost || it.focus) {
      if (!this.engine.raise(this.me, it.focus ? 'focus' : it.boost!)) return NO_EFFECT;
      this.spend(id);
      this.say(used);
      befriend(this.view.active, 1, 1, 0);
      this.drain();
      return null;
    }
    const m = this.team.find(x => x.uid === target);
    if (!m || it.allParty || !(it.heal || it.cure || it.revive || it.pp)) return "Impossible de l'utiliser en combat.";
    this.engine.writeBack(this.me);
    const on = this.engine.isActive(m) && m.hp > 0, text = applyMedicine(id, m, moveId, on && this.engine.isConfused(m));
    if (!text) return NO_EFFECT;
    this.spend(id);
    this.engine.sync(m);
    this.say(used);
    if (on) this.events.push({ t: 'hp', who: 'me', hp: m.hp, max: maxHp(m), status: m.status });
    this.say(text);
    if (on && it.cure === 'all') this.engine.calm(m);
    return null;
  }

  private spend(id: string): void { if (--this.save.bag[id] <= 0) delete this.save.bag[id]; }

  private throwBall(id: string, base: number): void {
    this.engine.writeBack(this.foe);
    const v = this.engine.view(this.foe), m = v.active, { dex, party, box, playerId, name } = this.save;
    const rate = ballRate(id, base, m, { turn: this.engine.turn, hour: this.setup.hour ?? 12, caught: dex[m.species] === 2 });
    const r = throwBall({ ...m, status: v.status }, v.hp, v.maxHp, rate, Object.values(dex).filter(x => x === 2).length, this.random);
    this.say(`${name} lance une ${itemName(id)} !`);
    this.events.push({ t: 'ball', ball: id, shakes: r.shakes, caught: r.caught });
    if (!r.caught) {
      this.say(["Oh, non ! Le Pokémon s'est libéré !", 'Raaah ! Ça y était presque !', 'Aaaah ! Presque !'][r.shakes] ?? 'Raté !');
      return;
    }
    this.say(`Et hop ! ${monName(m)} est attrapé !`);
    // Une capture rapporte autant d'experience qu'une victoire.
    this.reward(m);
    const mon: Mon = { ...structuredClone(m), hp: v.hp, status: v.status === 'tox' ? 'psn' : v.status, ot: { id: playerId, name }, friendship: baseFriendship(m.species) };
    if (id !== 'pokeball') mon.ball = id;
    if (id === 'healball') { mon.hp = maxHp(mon); mon.status = ''; for (const x of mon.moves) x.pp = basePp(x.id); }
    if (dex[mon.species] !== 2) this.say(`Les données de ${monName(mon)} sont ajoutées au Pokédex.`);
    dex[mon.species] = 2;
    if (party.length < 6) party.push(mon);
    else { box.push(mon); this.say(`${monName(mon)} est envoyé dans ta boîte.`); }
    this.caught = mon;
    this.outcome = 'caught';
  }

  // --- Deroulement ---

  /** Lit le journal, distribue l'experience, et fait jouer les remplacements adverses automatiques. */
  private settle(): void {
    for (let guard = 0; guard < 20; guard++) {
      this.drain();
      if (this.outcome) break;
      if (this.engine.over) {
        const w = this.engine.winner;
        this.outcome = !w ? 'tie' : w === this.me ? 'win' : 'loss';
        break;
      }
      if (this.kind === 'player' || !this.view.waiting || this.engine.view(this.foe).waiting) break;
      if (!this.engine.choose(this.foe, this.foeChoice())) this.engine.choose(this.foe, 'default');
    }
    if (this.outcome) this.close();
    else if (this.kind === 'player') this.arm();
    else this.engine.writeBack(this.me, this.kind === 'wild');
  }

  private drain(): void {
    const lines = this.engine.drainLines(this.me);
    // Entree en scene : l'adversaire d'abord.
    const first = this.active.me ? -1 : lines.findIndex((l, i) => l.line.startsWith(`|switch|${this.me}`) && lines[i + 1]?.line.startsWith(`|switch|${this.foe}`));
    if (first >= 0) lines.splice(first, 2, lines[first + 1], lines[first]);
    for (let i = 0; i < lines.length; i++) {
      const [, kind, shown, what] = lines[i].line.split('|');
      // Le texte montre l'Illusion ; l'experience et les K.O. vont au vrai Pokemon.
      const ident = lines[i].real ?? shown;
      if (kind === 'switch' || kind === 'drag' || kind === 'replace') {
        this.active[this.voice.who(ident)] = this.voice.mon(ident).uid;
        this.meet();
      }
      this.events.push(...this.voice.read(lines[i].line));
      if (this.kind === 'player') continue;
      if (this.kind === 'wild' && kind === 'move' && this.endsFight(ident, what, lines[i + 1]?.line ?? '')) {
        this.say('Le combat est interrompu !');
        this.outcome = 'fled';
        return;
      }
      if (kind !== 'faint') continue;
      const m = this.voice.mon(ident);
      if (this.voice.who(ident) === 'foe') this.reward(m);
      else {
        befriend(m, -1);
        for (const s of this.faced.values()) s.delete(m.uid);
      }
    }
  }

  /** Teleport, Hurlement et Cyclone mettent fin a un combat sauvage. */
  private endsFight(ident: string, move: string, next: string): boolean {
    if (!['Teleport', 'Roar', 'Whirlwind'].includes(move) || /^\|(-miss|-immune|-activate|-notarget)\|/.test(next)) return false;
    const mine = this.voice.who(ident) === 'me';
    if (move === 'Teleport') return !(mine && this.view.trapped);
    return this.voice.mon(ident).level >= this.engine.view(mine ? this.foe : this.me).active.level;
  }

  private meet(): void {
    const { me, foe } = this.active, m = this.foes.find(x => x.uid === foe);
    if (!m) return;
    if (this.kind !== 'player') this.save.dex[m.species] ??= 1;
    if (!this.faced.has(m.uid)) this.faced.set(m.uid, new Set());
    if (me) this.faced.get(m.uid)!.add(me);
  }

  /** Experience et EV apres un K.O. adverse. */
  private reward(foe: Mon): void {
    this.engine.writeBack(this.me);
    const alive = this.team.filter(m => m.hp > 0), fought = alive.filter(m => this.faced.get(foe.uid)?.has(m.uid)), sharing = alive.filter(m => m.item === 'expshare');
    for (const m of alive) {
      const shares: number[] = [];
      if (fought.includes(m)) shares.push(fought.length * (sharing.length ? 2 : 1));
      if (sharing.includes(m)) shares.push(sharing.length * (fought.length ? 2 : 1));
      if (!shares.length) continue;
      gainEvs(m, foe.species);
      if (m.level >= 100) continue;
      const traded = m.ot.id !== this.save.playerId;
      const gain = shares.reduce((n, share) => n + expGain(foe, m, { trainer: this.kind === 'trainer', share, traded }), 0);
      this.say(`${monName(m)} gagne ${gain} points d'expérience !`);
      let ratio = expRatio(m);
      m.exp = Math.min(expAt(m.species, 100), m.exp + gain);
      while (m.level < 100 && m.exp >= expAt(m.species, m.level + 1)) {
        this.events.push({ t: 'exp', uid: m.uid, from: ratio, to: 1 });
        ratio = 0;
        const learn = levelUp(m);
        this.leveled.add(m.uid);
        this.events.push({ t: 'level', uid: m.uid, level: m.level, hp: m.hp, max: maxHp(m) });
        this.say(`${monName(m)} monte au niveau ${m.level} !`);
        for (const id of learn) {
          if (m.moves.length < 4) {
            m.moves.push({ id, pp: basePp(id) });
            this.say(`${monName(m)} apprend ${moveName(id)} !`);
          } else this.events.push({ t: 'learn', uid: m.uid, move: id });
        }
      }
      this.events.push({ t: 'exp', uid: m.uid, from: ratio, to: expRatio(m) });
      this.engine.sync(m);
    }
  }

  /** Reponse a un evenement `learn`. `forget` : rang de l'attaque oubliee, ou null pour renoncer. */
  learned(uid: string, move: string, forget: number | null): void {
    const m = this.team.find(x => x.uid === uid);
    if (!m || forget === null || m.moves.some(x => x.id === move)) return;
    m.moves[forget] = { id: move, pp: basePp(move) };
    if (!this.outcome) this.engine.sync(m);
  }

  private close(): void {
    if (this.kind === 'player') {
      if (this.outcome !== 'cancelled') this.say(this.outcome === 'win' ? `Tu remportes le duel contre ${this.foeName} !` : this.outcome === 'tie' ? 'Égalité !' : `${this.foeName} remporte le duel !`);
    } else {
      if (this.outcome !== 'cancelled') { this.engine.writeBack(this.me, this.kind === 'wild'); if (this.kind === 'wild') this.engine.writeBack(this.foe); }
      if (this.outcome === 'win' && this.kind === 'trainer') {
        const prize = (this.setup.money ?? 0) * (this.foes.at(-1)?.level ?? 0) * (this.team.some(m => m.item === 'amuletcoin') ? 2 : 1);
        this.save.money += prize;
        this.say(`${this.foeName} est battu !`);
        if (prize) this.say(`${this.save.name} remporte ${prize} ₽ !`);
      } else if (this.outcome === 'loss' || (this.outcome === 'tie' && this.team.every(m => m.hp <= 0))) {
        const lost = Math.min(this.save.money, Math.max(...this.team.map(m => m.level)) * PANIC[Math.min(8, this.save.badges.length)]);
        this.save.money -= lost;
        this.outcome = 'loss';
        this.say("Tu n'as plus de Pokémon en forme !");
        if (lost) this.say(`Tu perds ${lost} ₽ dans la panique...`);
      }
    }
    this.events.push({ t: 'end' });
    this.onChange();
  }

  // --- Entre joueurs ---

  private duelAct(a: Action): string | null {
    if ('item' in a || 'run' in a) return 'Impossible pendant un duel.';
    const both = this.needTheirs;
    if (!this.engine.choose(this.me, a)) return this.refusal(a);
    this.mine = a;
    this.sent = true;
    if (both) this.setup.duel!.send({ t: 'lock', id: this.id, n: this.n, sum: this.sum });
    this.reveal();
    if (!both) this.advance();
    return null;
  }

  /** Nouvelle decision a prendre. */
  private arm(): void {
    this.needMine = !this.engine.view(this.me).waiting;
    this.needTheirs = !this.engine.view(this.foe).waiting;
    this.mine = null;
    this.sent = this.revealed = false;
    this.sum = this.engine.fingerprint();
  }

  private reveal(): void {
    if (!this.mine || this.revealed || (this.needTheirs && this.theirLock < this.n)) return;
    this.revealed = true;
    this.history[this.n] = this.mine;
    this.setup.duel!.send({ t: 'choice', id: this.id, n: this.n, choice: this.mine });
  }

  private advance(): void {
    this.n++;
    this.settle();
    for (const m of this.inbox.splice(0)) this.receive(m);
  }

  /** A appeler regulierement : redemande ce qui a pu se perdre en route. */
  nudge(): void {
    if (this.kind !== 'player' || this.outcome || !(this.sent || (this.needTheirs && !this.needMine))) return;
    const send = this.setup.duel!.send;
    if (this.mine && this.needTheirs) send({ t: 'lock', id: this.id, n: this.n, sum: this.sum });
    send({ t: 'ask', id: this.id, n: this.n });
  }

  receive(m: BattleMsg): void {
    if (m.id !== this.id) return;
    if (m.t === 'ask') {
      const send = this.setup.duel!.send, old = this.history[m.n];
      if (old) send({ t: 'choice', id: this.id, n: m.n, choice: old });
      else if (m.n === this.n && this.mine) send({ t: 'lock', id: this.id, n: m.n, sum: this.sum });
      return;
    }
    if (this.outcome) return;
    const abort = (reason: string) => { this.setup.duel!.send({ t: 'abort', id: this.id }); this.cancel(reason); };
    if (m.t === 'abort') return this.cancel('Le duel est annulé, sans conséquence.');
    if (m.t === 'forfeit') {
      this.say(`${this.foeName} abandonne !`);
      this.outcome = 'win';
      return this.close();
    }
    if (m.n !== this.n) { if (m.n > this.n) this.inbox.push(m); return; }
    if (m.t === 'lock') {
      if (m.sum !== this.sum) return abort('Les deux jeux ne sont plus synchronisés : duel annulé, sans conséquence.');
      this.theirLock = m.n;
      this.reveal();
    } else {
      // Son choix a double son verrouillage : il prouve que l'autre a bien verrouille.
      if (this.mine && !this.revealed) { this.theirLock = m.n; this.reveal(); }
      // L'autre ne revele jamais son choix avant le verrouillage du mien.
      if ((this.needMine && !this.revealed) || !this.needTheirs) return abort('Message inattendu : duel annulé, sans conséquence.');
      try {
        if (!this.engine.choose(this.foe, m.choice)) return abort('Choix invalide reçu : duel annulé, sans conséquence.');
        this.advance();
      } catch (e) {
        console.error('Duel interrompu', e);
        return abort('Une erreur interrompt le duel, sans conséquence.');
      }
    }
    this.onChange();
  }

  forfeit(): void {
    if (this.outcome || this.kind !== 'player') return;
    this.setup.duel!.send({ t: 'forfeit', id: this.id });
    this.say('Tu abandonnes.');
    this.outcome = 'loss';
    this.close();
  }

  /** Depart de l'autre joueur ou erreur : aucun effet sur les equipes. */
  cancel(reason: string): void {
    if (this.outcome) return;
    this.events.length = 0;
    this.say(reason);
    this.outcome = 'cancelled';
    this.close();
  }
}
