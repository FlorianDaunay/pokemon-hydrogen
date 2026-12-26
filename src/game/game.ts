import questsJson from '../../content/quests.json';
import trainersJson from '../../content/trainers.json';
import versusJson from '../../content/versus.json';
import type { Jingle, Moment } from '../audio/soundtrack.ts';
import { BattleSession, ITEMS, type Outcome } from '../battle/session.ts';
import { summary, tally, type Summary } from './summary.ts';
import { Mesh, netId, type Meeting, type Place, type Profile } from '../net/mesh.ts';
import { cleanChat, featText, feats, tally as tallyFeats, type News, type Tally } from '../net/news.ts';
import { Trades } from '../net/trade.ts';
import { isMon } from '../save/schema.ts';
import type { Store } from '../save/store.ts';
import type { Pack } from '../world/assets.ts';
import { outfitId, outfitLook, sheetOf, wear, type Pose } from '../world/outfit.ts';
import type { Look } from '../world/look.ts';
import { DELTA, isPuzzle, nearest, OPPOSITE, World, type Npc, type Swim } from '../world/map.ts';
import { Puzzle, type Boulder } from '../world/puzzle.ts';
import { Actor, Scene } from '../world/scene.ts';
import { itemName, monName, speciesName } from '../ui/names.ts';
import { able, hasRod, remember, repels, useItem, type Prompt, type UseResult } from './bag.ts';
import { baseFriendship, befriend, evolution, evolve, isNight, type Surroundings } from './growth.ts';
import { followerSheet } from './followers.ts';
import { lookOf, seated } from '../world/cast.ts';
import { view } from '../world/flat.ts';
import { basePp, createMon, dex, heal, learnable, maxHp } from './mons.ts';
import { areaAt, atDoor, diveOf, doorOf, interiorOf, KINDS, MAPS, openMap, liftOf, passageOf, refuge, stairsOf } from './places.ts';
import { advanceQuests, check, runScript } from './quests.ts';
import { conclude, isRunaway, legend, legendRoster, legendsOn } from './legends.ts';
import { cupFoe, cupScript, SERIES } from './cups.ts';
import { beaten, isLeader, rematch, residents, turnAt } from './champions.ts';
import { scriptFor, teamFor } from './trainers.ts';
import { withStarter } from './rival.ts';
import type { Command, Dir, Mon, Position, Quest, Save, Trainer } from './types.ts';
import { CLIMATE, hourAt, seasonAt, weatherAt } from '../world/climate.ts';
import { Roam, type Roamer } from '../world/roam.ts';
import { shinyChance } from './shiny.ts';
import { RATE, WATER_RATE, wildMon, type Spot } from './wild.ts';
import type { Way } from './pokedex.ts';
import { START_MAP } from './start.ts';
import { beaconSheet } from '../world/beacon.ts';
import { CHAMPIONS } from './champions.ts';
import { catchUp, isLit, landing, light, litCount, NEAR, visit, ZONES, type Stop, type Zone } from './zones.ts';
import { isHeld } from '../input/controls.ts';

export const QUESTS = questsJson as Quest[];
export const TRAINERS = new Map((trainersJson as Trainer[]).map(t => [t.id, t]));
/** Monture pretee quand personne dans l'equipe ne sait surfer : on n'est jamais bloque sur une ile. */
const LENT = followerSheet({ species: 'lapras', gender: 'F', shiny: false });
/** Hauteur du cavalier sur sa monture, en pixels. */
const SADDLE = 9;
const LENT_LAVA = followerSheet({ species: 'camerupt', gender: 'M', shiny: false });

/** Secondes par case. */
const WALK = 0.26, RUN = 0.13, JUMP = 0.34, FLY = 0.09, SURF = 0.17, FALL = 0.3, CLIMB = 0.6, BIKE = 0.085;
/** Secondes entre deux regards d'un dresseur qui surveille plusieurs directions. */
const GLANCE = 1.8;
/** Secondes entre deux sauvegardes pendant la marche. */
const AUTOSAVE = 2;
const KEYS: Record<string, Dir> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
};

export interface Remote { profile: Profile; actor: Actor; trail: Actor; at: Place | null }
export interface Invite { from: string; name: string; id: string; what: Meeting; flat: boolean }
interface Figure { def: Npc; actor: Actor; glance: number }
/** Les deux visages de l'ecran « VS ». */
export interface Versus { foe: { name: string; title: string; look: Partial<Look> }; me: { name: string; look: Partial<Look> } }

interface Duel { id: string; partner: string; name: string; flat: boolean; seed: number[]; team: Mon[] }

/** Une proposition faite au joueur, avec l'objet ou le Pokemon a montrer devant. */
/** Une ligne du chat : message d'un joueur, ou exploit annonce. */
export interface ChatLine { id: number; who: string; text: string; feat: boolean; mine: boolean; at: number }

export interface Choice { label: string; /** Simple reponse a une question, sans image. */ plain?: boolean; item?: string; mon?: Pick<Mon, 'species' | 'shiny' | 'gender'>; run: () => void }

export class Game {
  readonly scene: Scene;
  world: World;
  puzzle: Puzzle;
  readonly remotes = new Map<string, Remote>();
  /** Chat du salon et exploits annonces, les plus recents a la fin. Jamais sauvegardes. */
  chat: ChatLine[] = [];
  /** Zone de saisie du chat ouverte (touche T). */
  chatting = false;
  private achieved: Tally | null = null;
  readonly trades: Trades;
  readonly save: Save;
  dialog: string | null = null;
  invite: Invite | null = null;
  battle: BattleSession | null = null;
  /** Decor du combat en cours. */
  arena = { biome: 'prairie', hour: 12 };
  /** Evolutions et attaques a apprendre, une a la fois. */
  readonly prompts: Prompt[] = [];
  /** Boutique ouverte : `true` pour celle de la ville, ou nom d'un rayon du Grand magasin. */
  shop: boolean | string = false;
  /** Comptoir de revente du Masque ouvert. */
  market = false;
  /** Legendaire affronte, pour la musique. */
  private prey: string | null = null;
  /** Ecran noir pendant un changement de lieu. */
  fading = false;
  /** Dresseur qui vient de reperer le joueur. */
  spotted: Actor | null = null;
  /** Dresseur qui defie le joueur, de son approche a la fin du combat. */
  private facing: Trainer | null = null;
  /** Combat gagne : la musique de victoire commence avant la fin des textes. */
  private won = false;
  /** Petit air joue par-dessus la musique. */
  jingle: (name: Jingle) => void = () => undefined;
  /** Cri d'une espece, branche sur la musique par l'interface. */
  cry: (species: string) => void = () => undefined;
  /** Joueur a qui l'on parle. */
  meeting: string | null = null;
  notice = '';
  saveError = '';
  peers = 0;
  /** Reseau impossible a joindre : partie en solo. */
  offline = false;
  private asked: { to: string; id: string; what: Meeting; flat: boolean } | null = null;
  private duel: Duel | null = null;
  /** Dernier duel fini : l'autre joueur peut encore avoir besoin de mon dernier choix. */
  private lastDuel: BattleSession | null = null;
  private sinceNudge = 0;
  private battleDone: ((outcome: Outcome) => void) | null = null;
  private arrived = false;
  /** Sur l'eau. Sans effet sur la sauvegarde : se deduit de la case. */
  private afloat = false;
  /** Sur un pont suspendu. */
  private up = false;
  /** Actions possibles devant l'eau, au choix du joueur. */
  choice: Choice[] | null = null;
  /** Question posee au-dessus du choix, s'il en faut une. */
  question = '';
  private lastRepel = '';
  /** Ligne a l'eau : appelee quand le joueur ferre. */
  private hook: (() => void) | null = null;
  private fishing = false;
  /** A velo : le Pokemon qui suit rentre dans sa Ball. */
  biking = false;
  /** Nom de la tenue du joueur. */
  private outfit: string;
  private mesh: Mesh;
  /** Identifiant de cette partie sur le reseau, propre a ce navigateur. */
  readonly netId: string;
  private me: Actor;
  private follower: Actor;
  private shownFollower = '';
  private npcs: Figure[] = [];
  private beacons: { zone: Zone; actor: Actor }[] = [];
  /** Ouverture d'un panneau demandee par le decor : les boites, depuis un PC. */
  onOpen: (what: 'box') => void = () => undefined;
  private roster = '';
  /** Sauvages qui se promenent, et leur personnage. */
  readonly roam = new Roam();
  private roamers = new Map<Roamer, Actor>();
  /** Reflets du joueur, dans l'ordre de puzzle.twins. */
  private twins: Actor[] = [];
  /** Sortie du portail ou le joueur vient d'entrer. */
  private leap: { x: number; y: number } | null = null;
  private rocks: { boulder: Boulder; actor: Actor }[] = [];
  private shopDone: (() => void) | null = null;
  private marketDone: (() => void) | null = null;
  private held: Dir[] = [];
  private running = false;
  /** Bouton Courir tactile enclenche. */
  private hurried = false;
  private busy = false;
  private dirty = false;
  private sinceSave = 0;
  private next: (() => void) | null = null;
  private listeners = new Set<() => void>();
  private noticeTimer = 0;
  private abort = new AbortController();
  private store: Store;
  private pack: Pack;

  constructor(canvas: HTMLCanvasElement, save: Save, store: Store, pack: Pack, room: string) {
    this.save = save;
    this.store = store;
    this.pack = pack;
    this.outfit = outfitId(save.look, save.colors);
    // Page fermee au milieu d'une coupe ou de la Ligue : la serie ne reprend pas, comme si l'on etait sorti (l'adversaire restait en piste).
    for (const f of Object.keys(save.flags)) if (f.startsWith(SERIES)) delete save.flags[f];
    const map = openMap(save.pos.map) ?? MAPS[START_MAP];
    this.world = new World(map, KINDS);
    this.puzzle = new Puzzle(this.world);
    // La map a pu changer depuis la derniere partie : on ne laisse jamais le joueur coince dans un mur.
    // Les rochers d'une enigme ne sont pas sauvegardes : on reprend a l'entree de la salle.
    if (save.pos.map !== map.id || !(this.world.open(save.pos.x, save.pos.y) || (this.canSurf && this.world.wet(save.pos.x, save.pos.y))) || isPuzzle(map)) {
      const s = map.spawns[0], old = save.pos, near = save.pos.map === map.id && !isPuzzle(map) ? nearest(this.world, old.x, old.y, save.badges.length) : null;
      save.pos = near ? { ...old, ...near } : { map: map.id, x: s.x, y: s.y, dir: s.dir };
    }
    this.scene = new Scene(canvas, pack, KINDS);
    this.scene.badges = save.badges.length;
    this.afloat = this.world.wet(save.pos.x, save.pos.y);
    this.molten = this.world.hot(save.pos.x, save.pos.y);
    // La position ne dit pas si l'on est dessus ou dessous : dessus, on ne franchit jamais un poste de garde.
    this.up = !!this.world.deck(save.pos.x, save.pos.y);
    this.me = this.actor('', save.name);
    this.follower = this.actor('');
    this.me.place(save.pos.x, save.pos.y, save.pos.dir);
    const [dx, dy] = DELTA[OPPOSITE[save.pos.dir]];
    const behind = this.world.open(save.pos.x + dx, save.pos.y + dy);
    this.follower.place(save.pos.x + (behind && !this.riding ? dx : 0), save.pos.y + (behind && !this.riding ? dy : 0), save.pos.dir);
    this.scene.target = this.me;
    this.populate();
    this.recall();
    this.trades = new Trades(save, {
      send: (to, msg) => this.mesh.send(to, { kind: 'trade', msg }),
      persist: () => this.persist(),
      changed: () => { this.refreshFollower(); this.emit(); },
      received: (mon, gave) => {
        mon.friendship = baseFriendship(mon.species);
        save.dex[mon.species] = 2;
        const to = evolution(mon, { on: 'trade', partner: gave }, this.around());
        if (to) this.prompts.push({ t: 'evolve', uid: mon.uid, to, when: { on: 'trade' } });
      },
    });
    this.netId = netId(save.playerId);
    this.achieved = tallyFeats(save);
    this.mesh = new Mesh(room, this.profile(), this.place(), {
      profile: p => this.onProfile(p),
      place: (id, at) => this.onPlace(id, at),
      left: id => this.onLeft(id),
      news: (id, m) => this.onNews(id, m),
      status: (n, offline) => { this.peers = n; this.offline = offline; this.emit(); },
      direct: (id, m) => {
        const name = this.remotes.get(id)?.profile.name ?? '???';
        if (m.kind === 'trade') this.trades.receive(id, m.msg).catch(e => { this.saveError = String((e as Error).message); this.emit(); });
        else if (m.kind === 'battle') { if (this.duel?.partner === id && this.battle) this.battle.receive(m.msg); else this.lastDuel?.receive(m.msg); }
        else if (m.kind === 'team') {
          // L'autre n'a pas encore recu mon equipe alors que mon combat est lance : on la renvoie.
          if (m.again && this.battle && this.duel?.id === m.id && this.duel.partner === id) this.mesh.send(id, { kind: 'team', id: m.id, team: this.duel.team, seed: this.duel.seed });
          this.onTeam(id, m.id, m.team, m.seed);
        }
        else if (m.kind === 'invite') {
          if (this.engaged || this.invite) this.mesh.send(id, { kind: 'invite-no', id: m.id });
          else { this.invite = { from: id, name, id: m.id, what: m.what === 'battle' ? 'battle' : 'trade', flat: !!m.flat }; this.emit(); }
        } else if (this.asked?.id === m.id && this.asked.to === id) {
          const { what, flat } = this.asked;
          this.asked = null;
          if (m.kind === 'invite-no') this.say(`${name} n'est pas disponible.`);
          else if (this.engaged) { if (what === 'battle') this.mesh.send(id, { kind: 'battle', msg: { t: 'abort', id: m.id } }); }
          else if (what === 'battle') this.openDuel(m.id, id, name, flat);
          else this.trades.open(m.id, id, name);
        }
      },
    });
    this.refreshFollower();
    this.refreshNpcs();
    this.input();
    this.scene.onFrame = dt => this.frame(dt);
  }

  /** Salon du multijoueur, d'apres le lien. */
  get room(): string { return this.mesh.roomId; }
  set room(id: string) { this.mesh.switch(id); this.emit(); }

  async start(): Promise<void> {
    // Page fermee au milieu d'une defaite.
    const beaten = this.save.party.every(m => m.hp <= 0);
    await this.scene.setWorld(this.world, this.puzzle);
    this.scene.start();
    if (beaten) await this.blackout();
  }

  /** Ce que Florian voit de cette partie. */
  summary(pack: number): Summary { const { x, y } = this.save.pos; return summary(this.save, { id: this.netId, place: this.world.area(x, y), pack, now: Date.now() }); }

  stop(): void {
    this.abort.abort();
    this.mesh.leave();
    this.scene.stop();
  }

  subscribe(f: () => void): () => void {
    this.listeners.add(f);
    return () => { this.listeners.delete(f); };
  }
  private emit(): void { for (const f of this.listeners) f(); }

  private actor(char: string, label = ''): Actor {
    const a = new Actor(this.world, label);
    if (char) void a.look(this.pack, char);
    this.scene.add(a);
    return a;
  }

  /** Habille un joueur. La premiere fois, sa tenue se prepare : elle apparait juste apres. */
  private clothe(a: Actor, outfit: string, pose: Pose = 'walk'): void { void wear(this.pack, outfit).then(() => a.look(this.pack, sheetOf(outfit, pose))); }

  /** Change quand un champion battu se deplace. */
  private rosterNow(): string { return `${turnAt(Date.now())} ${this.save.badges.length} ${beaten(this.save).map(c => c.id)} ${legendRoster(this.world.map.id, this.save, Date.now())}`; }
  private locals(): Npc[] { const id = this.world.map.id, now = Date.now(); return [...residents(id, this.world.map.npcs, this.save, now), ...legendsOn(id, this.save, now)]; }
  /** Les champions ne bougent pas sous les yeux du joueur. */
  private wanderers(): void {
    if (this.roster === this.rosterNow() || this.engaged) return;
    const near = (n: { x: number; y: number; id: string }) => Math.abs(n.x - this.me.x) + Math.abs(n.y - this.me.y) < 24, champion = (n: Npc) => /^(revanche|legende)\./.test(n.id) || beaten(this.save).some(c => c.id === n.trainer);
    if ([...this.npcs.map(n => n.def), ...this.locals()].some(n => champion(n) && near(n))) return;
    this.populate();
    this.refreshNpcs();
  }

  /** Personnages et rochers de la map en cours. */
  private populate(): void {
    for (const { actor } of [...this.npcs, ...this.rocks]) { if (actor.steed) this.scene.remove(actor.steed); this.scene.remove(actor); }
    for (const a of this.twins) this.scene.remove(a);
    this.twins = this.puzzle.twins.map(t => {
      const a = this.actor('');
      this.clothe(a, this.outfit);
      a.shade(0x9a7dff);
      a.glow = 40;
      a.place(t.x, t.y, t.dir);
      return a;
    });
    for (const b of this.beacons) this.scene.remove(b.actor);
    this.beacons = this.world.map.id !== START_MAP ? [] : ZONES.map(zone => {
      const actor = this.actor(beaconSheet(isLit(this.save, zone)));
      actor.place(zone.x, zone.y, 'down');
      return { zone, actor };
    });
    this.leap = null;
    this.polarize();
    this.roster = this.rosterNow();
    this.npcs = this.locals().map(def => {
      // Monture d'abord : le cavalier se dessine devant elle.
      const steed = def.ride ? this.actor(followerSheet({ species: def.ride, gender: 'M', shiny: false })) : null;
      const actor = this.actor(def.ride && this.pack.chars[seated(def.char)] ? seated(def.char) : def.char);
      if (steed) { actor.steed = steed; actor.lift = SADDLE; }
      actor.place(def.x, def.y, def.dir);
      return { def, actor, glance: 0 };
    });
    this.rocks = this.puzzle.boulders.map(boulder => {
      const actor = this.actor('pl82');
      actor.place(boulder.x, boulder.y, 'down');
      return { boulder, actor };
    });
  }

  /** Parties d'avant la carte a decouvrir : lieux deja parcourus. */
  private recall(): void {
    const { places } = MAPS[START_MAP], map = MAPS[START_MAP], name = (p: { x: number; y: number }): Stop => ({ name: map.areaNames[map.areas[p.y]?.[p.x]] ?? '', x: p.x, y: p.y });
    const homes = CHAMPIONS.filter(c => this.save.flags[`battu.${c.id}`] > 0).flatMap(c => { const out = doorOf(c.places.find(p => p.home)?.map ?? ''); return out ? [out] : []; });
    catchUp(this.save, places, [this.outside(), doorOf(this.save.home.map) ?? this.save.home, ...map.spawns, ...homes].filter(p => !('map' in p) || p.map === START_MAP).map(name));
    this.explore();
  }

  /** Lieu nomme ou veilleuse toute proche : la carte s'etoffe. */
  private explore(): boolean {
    if (this.world.map.id !== START_MAP) return false;
    const { x, y } = this.save.pos;
    visit(this.save, this.world.map.places, this.world.area(x, y));
    const b = this.beacons.find(b => !isLit(this.save, b.zone) && Math.max(Math.abs(b.zone.x - x), Math.abs(b.zone.y - y)) <= NEAR);
    if (!b) return false;
    light(this.save, b.zone);
    void b.actor.look(this.pack, beaconSheet(true));
    b.actor.glow = 40;
    this.jingle('item');
    this.progressed();
    this.say(`La veilleuse se rallume ! Carte complétée : ${b.zone.name} (${litCount(this.save)}/${ZONES.length}).`);
    return true;
  }

  /** Couleur du joueur dans l'arene des aimants. */
  private polarize(): void { this.me.tint(...(!this.world.map.lanes ? [1, 1, 1] : this.puzzle.pole === 'rouge' ? [1.8, 0.55, 0.5] : [0.12, 1.1, 8]) as [number, number, number]); }

  /** Change de lieu, derriere un fondu au noir. */
  async travel(to: Position): Promise<void> {
    const map = openMap(to.map);
    if (!map || this.fading) return;
    this.fading = true;
    this.held = [];
    this.emit();
    await new Promise(ok => setTimeout(ok, 220));
    // Une serie de combats (Ligue, coupe) s'arrete des qu'on quitte le batiment.
    if (map.id.split('/')[0] !== this.world.map.id.split('/')[0]) for (const f of Object.keys(this.save.flags)) if (f.startsWith(SERIES)) delete this.save.flags[f];
    try {
      if (map.id !== this.world.map.id || isPuzzle(map)) {
        this.world = new World(map, KINDS);
        this.puzzle = new Puzzle(this.world);
        for (const a of this.scene.actors) a.world = this.world;
        this.populate();
        this.refreshNpcs();
        this.settle(to.x, to.y, to.dir);
        await this.scene.setWorld(this.world, this.puzzle);
        for (const [id, r] of this.remotes) if (r.at) this.onPlace(id, r.at);
      } else {
        this.settle(to.x, to.y, to.dir);
        // Derriere le noir, champions et legendaires prennent leur place du moment.
        if (this.roster !== this.rosterNow()) { this.populate(); this.refreshNpcs(); }
        this.scene.jump();
        await this.scene.ready();
      }
    } catch (e) { console.error('Lieu illisible', e); }
    this.fading = false;
    this.say(this.world.area(this.me.x, this.me.y));
    this.persist().catch(() => undefined);
  }

  /** Pose le joueur sur la case libre la plus proche. */
  private settle(x: number, y: number, dir: Dir): void {
    this.roam.clear();
    this.showRoamers();
    if (!this.rideable) this.biking = false;
    for (let r = 0; r < 60; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !(this.world.open(x + dx, y + dy) || (this.canSurf && this.world.wet(x + dx, y + dy)))) continue;
      this.float(x + dx, y + dy, false);
      this.up = this.me.up = this.follower.up = !!this.world.deck(x + dx, y + dy);
      this.me.place(x + dx, y + dy, dir);
      const [bx, by] = DELTA[OPPOSITE[dir]], behind = !this.riding && this.world.open(x + dx + bx, y + dy + by) && this.world.level(x + dx + bx, y + dy + by) === this.world.level(x + dx, y + dy);
      this.follower.place(x + dx + (behind ? bx : 0), y + dy + (behind ? by : 0), dir);
      this.save.pos = { map: this.world.map.id, x: x + dx, y: y + dy, dir };
      if (this.world.map.wake) this.save.home = refuge(this.save.pos);
      this.arrived = false;
      this.refreshFollower();
      this.mesh.move(this.place());
      return;
    }
  }

  /** Position sur la carte exterieure, meme depuis un interieur. */
  outside(at: Position = this.save.pos): Position { return doorOf(at.map) ?? at; }

  private followerChar(): string { return this.biking ? '' : followerSheet(this.save.party[0]); }

  /** Le velo ne roule qu'a ciel ouvert et dans les grottes. */
  private get rideable(): boolean { const m = this.world.map; return !m.house && !m.room && !m.sea && !isPuzzle(m); }
  get hasBike(): boolean { return this.save.bag.bicyclette > 0; }
  /** Monte sur le velo ou en descend. */
  pedal(on = !this.biking): void {
    if (on === this.biking || (on && this.engaged)) return;
    if (on && !this.hasBike) return this.say('Un vélo serait bien pratique ici. On en vend à la Métropole, paraît-il.');
    if (on && (!this.rideable || this.riding)) return this.say(this.riding ? 'Pas de vélo sur l’eau !' : 'Ce n’est pas l’endroit pour faire du vélo.');
    this.biking = on;
    if (!on) { const [dx, dy] = DELTA[OPPOSITE[this.me.dir]], free = this.world.open(this.me.x + dx, this.me.y + dy) && this.world.level(this.me.x + dx, this.me.y + dy) === this.world.level(this.me.x, this.me.y); this.follower.place(this.me.x + (free ? dx : 0), this.me.y + (free ? dy : 0), this.me.dir); }
    this.refreshFollower();
    this.mesh.move(this.place());
    this.emit();
  }

  get canSurf(): boolean { return able(this.save, 'surf'); }
  /** Sur le dos d'un Pokemon : a la surface, ou au fond. */
  get riding(): boolean { return this.afloat || !!this.world.map.sea; }
  /** Ce que le joueur sait faire dans l'eau. Deja sur l'eau, il peut toujours avancer. */
  private swim(): Swim | undefined { return this.canSurf || this.riding ? { badges: this.save.badges.length, climb: able(this.save, 'waterfall'), afloat: this.afloat, suit: this.molten || able(this.save, 'lava') } : undefined; }
  /** Sur la lave. */
  private molten = false;
  /** Pokemon qui porte le joueur. Sur la lave, seul un type Feu s'y risque. */
  private mount(lava = this.molten): Mon | undefined { const p = this.save.party.filter(m => followerSheet(m)); if (lava) return p.find(m => dex.species.get(m.species).types.includes('Fire')); return p.find(m => m.moves.some(v => v.id === 'surf')) ?? p.find(m => learnable(m.species).has('surf')); }
  private rideChar(): string { return followerSheet(this.mount()) || (this.molten ? LENT_LAVA : LENT); }
  private float(x: number, y: number, before: boolean): void { this.afloat = this.world.afloat(x, y, before); this.molten = this.afloat && this.world.hot(x, y); this.me.afloat = this.follower.afloat = this.afloat; }

  /** Accorde les deux planches a la situation : a pied avec son suiveur, ou sur sa monture. */
  refreshFollower(): void {
    const ride = this.riding;
    this.clothe(this.me, this.outfit, this.fishing ? 'fish' : ride ? 'surf' : this.biking ? 'bike' : 'walk');
    this.me.lift = ride ? SADDLE : 0;
    const c = ride ? this.rideChar() : this.followerChar();
    if (c === this.shownFollower) return;
    this.shownFollower = c;
    if (c) void this.follower.look(this.pack, c);
    else this.follower.hidden = true;
    if (c) this.follower.hidden = false;
    this.mesh.update(this.profile());
  }

  private refreshNpcs(): void { for (const n of this.npcs) n.actor.hidden = !!n.def.when && !check(n.def.when, this.save); }

  private profile(): Profile { return { playerId: this.netId, name: this.save.name, look: this.outfit, follower: this.followerChar() }; }
  private place(): Place { return { ...this.save.pos, run: this.running, ...this.riding ? { ride: this.rideChar() } : {}, ...this.fishing ? { fish: true } : {}, ...this.biking ? { bike: true } : {}, ...this.up ? { up: true } : {} }; }

  // --- Sauvegarde ---

  async persist(): Promise<void> {
    this.dirty = false;
    this.sinceSave = 0;
    try {
      await this.store.write(this.save);
      this.saveError = '';
    } catch (e) {
      this.dirty = true;
      this.saveError = `Sauvegarde impossible : ${(e as Error).message}`;
      this.emit();
      throw e;
    }
    this.emit();
  }

  /** Progression importante : sauvegarde immediate. */
  progressed(): void {
    for (const q of advanceQuests(QUESTS, this.save)) {
      if (this.save.quests[q.id] >= q.steps.length) this.jingle('quest');
      this.say(this.save.quests[q.id] >= q.steps.length ? `Quête terminée : ${q.title}` : `Quête mise à jour : ${q.title}`);
    }
    this.announce();
    this.refreshNpcs();
    if (this.scene.badges !== this.save.badges.length) { this.scene.badges = this.save.badges.length; this.scene.gusts(); }
    this.persist().catch(() => undefined);
  }

  say(text: string): void {
    this.notice = text;
    this.emit();
    clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => { this.notice = ''; this.emit(); }, 4000);
  }

  // --- Autres joueurs ---

  /** Exploit nouveau : annonce a tout le salon, sans dire lequel. */
  private announce(): void {
    if (!this.achieved) return;
    const now = tallyFeats(this.save), news = feats(this.achieved, now);
    this.achieved = now;
    for (const n of news) { this.mesh.tell(n); this.log(this.save.name, n, true); }
  }

  private log(who: string, n: News, mine: boolean): void {
    const text = n.t === 'chat' ? n.text : featText(who, n.feat, n.n), last = this.chat.at(-1);
    this.chat = [...this.chat.slice(-49), { id: (last?.id ?? 0) + 1, who, text, feat: n.t === 'feat', mine, at: Date.now() }];
    this.emit();
  }

  private onNews(id: string, n: News): void {
    const who = this.remotes.get(id)?.profile.name;
    if (!who) return;
    if (n.t === 'feat') this.jingle('quest');
    this.log(who, n, false);
  }

  /** Message tape dans le chat. */
  sendChat(text: string): void {
    const clean = cleanChat(text);
    if (!clean) return;
    this.mesh.tell({ t: 'chat', text: clean });
    this.log(this.save.name, { t: 'chat', text: clean }, true);
  }

  openChat(open: boolean): void { this.chatting = open; this.held = []; this.emit(); }

  private onProfile(p: Profile): void {
    let r = this.remotes.get(p.playerId);
    const fresh = !r;
    if (!r) this.remotes.set(p.playerId, r = { profile: p, actor: this.actor('', p.name), trail: this.actor(''), at: null });
    r.profile = p;
    this.dress(r);
    r.actor.hidden = r.at?.map !== this.world.map.id;
    r.trail.hidden = r.actor.hidden || !(p.follower || r.at?.ride);
    if (fresh) {
      this.say(`${p.name} est là !`);
      this.trades.peerJoined(p.playerId);
    }
    this.emit();
  }

  /** Tenue d'un autre joueur : a pied, sur sa monture ou en train de pecher. */
  private dress(r: Remote): void {
    const { look, follower } = r.profile, ride = r.at?.ride;
    this.clothe(r.actor, look, r.at?.fish ? 'fish' : ride ? 'surf' : r.at?.bike ? 'bike' : 'walk');
    r.actor.pose = r.at?.fish ? 3 : null;
    r.actor.lift = ride ? SADDLE : 0;
    r.actor.afloat = r.trail.afloat = !!ride && !this.world.map.sea;
    if (ride || follower) void r.trail.look(this.pack, ride ?? follower);
  }

  private onPlace(id: string, at: Place): void {
    const r = this.remotes.get(id);
    if (!r) return;
    const t = (at.bike ? BIKE : at.run ? RUN : WALK) * 1.05, here = at.map === this.world.map.id, was = !r.actor.hidden;
    r.actor.hidden = !here;
    r.trail.hidden = !here || !(at.ride || r.profile.follower);
    if (!here) { r.at = at; return; }
    const last = r.at;
    r.at = at;
    r.trail.up = at.ride ? false : !!last?.up;
    r.actor.up = !!at.up;
    this.dress(r);
    if (was && last?.map === at.map && Math.abs(r.actor.x - at.x) + Math.abs(r.actor.y - at.y) <= 1) {
      if (at.ride && last.ride) r.trail.walk(at.x, at.y, at.dir, t);
      else if (at.ride || last.ride) r.trail.place(at.x, at.y, at.dir);
      else if (r.actor.x !== at.x || r.actor.y !== at.y) r.trail.walk(r.actor.x, r.actor.y, toward(r.trail, r.actor), t);
      r.actor.walk(at.x, at.y, at.dir, t, at.run);
    } else {
      const [dx, dy] = DELTA[OPPOSITE[at.dir]];
      r.trail.up = !!at.up && !!this.world.deck(at.x + dx, at.y + dy);
      r.actor.place(at.x, at.y, at.dir);
      r.trail.place(at.x + (at.ride ? 0 : dx), at.y + (at.ride ? 0 : dy), at.dir);
    }
  }

  private onLeft(id: string): void {
    const r = this.remotes.get(id);
    if (!r) return;
    this.scene.remove(r.actor);
    this.scene.remove(r.trail);
    this.remotes.delete(id);
    if (this.invite?.from === id) this.invite = null;
    if (this.asked?.to === id) this.asked = null;
    if (this.meeting === id) this.meeting = null;
    if (this.duel?.partner === id) { this.battle?.cancel(`${r.profile.name} a été déconnecté : duel annulé, sans conséquence.`); if (!this.battle) this.duel = null; }
    this.trades.peerLeft(id);
    this.say(`${r.profile.name} a quitté la partie.`);
  }

  ask(to: string, what: Meeting, flat = false): void {
    this.asked = { to, id: crypto.randomUUID(), what, flat };
    this.meeting = null;
    this.mesh.send(to, { kind: 'invite', id: this.asked.id, what, flat });
    this.say('Invitation envoyée...');
  }

  answerInvite(yes: boolean): void {
    const i = this.invite;
    if (!i) return;
    this.invite = null;
    if (yes && i.what === 'trade') this.trades.open(i.id, i.from, i.name);
    this.mesh.send(i.from, { kind: yes ? 'invite-ok' : 'invite-no', id: i.id });
    if (yes && i.what === 'battle') this.openDuel(i.id, i.from, i.name, i.flat);
    this.emit();
  }

  // --- Combats ---

  /** Occupe a autre chose qu'a marcher. */
  get engaged(): boolean { return this.busy || !!this.battle || !!this.duel || !!this.trades.session || this.prompts.length > 0 || !!this.shop || this.market || !!this.choice || !!this.meeting || this.fading; }
  private around(): Surroundings { return { biome: this.world.map.arena ?? this.world.biome(this.save.pos.x, this.save.pos.y), party: this.save.party, hour: hourAt(Date.now()) }; }
  /** Decor de combat : le biome, habille par la saison. */
  private backdrop(): string { const { map } = this.world, { x, y } = this.save.pos; return map.arena ?? (this.molten ? 'volcan' : this.afloat || this.fishing ? 'mer' : this.world.skin(x, y)); }
  /** Il fait nuit dehors et sous la mer, jamais sous terre. */
  private dark(now: number): boolean { return (this.world.outdoors || !!this.world.map.sea) && isNight(hourAt(now)); }
  private weather() { const { x, y } = this.save.pos; return this.world.outdoors ? weatherAt(Date.now(), this.world.biome(x, y)) : 'clair' as const; }
  private wild(x = this.save.pos.x, y = this.save.pos.y, rod?: number, visible = false): Mon {
    const now = Date.now();
    return wildMon({ biome: this.world.biome(x, y), area: this.world.area(x, y), season: seasonAt(now), weather: this.weather(), night: this.dark(now), water: rod ?? (this.world.hot(x, y) ? 'lave' : this.world.wet(x, y) ? 'surf' : undefined) }, this.save.badges.length, Math.random, shinyChance(this.save, visible));
  }

  /** Ce qui peut apparaitre la ou se tient le joueur, par milieu (Pokedex). */
  habitat(): { way: Way; spot: Spot }[] {
    const { world, save } = this, { x, y } = save.pos, now = Date.now(), map = world.map;
    if (map.exits) return [];
    const spot = { biome: world.biome(x, y), area: world.area(x, y), season: seasonAt(now), weather: this.weather(), night: this.dark(now) }, rod = hasRod(save);
    if (map.sea) return [{ way: 'herbes', spot }];
    const near = (f: (x: number, y: number) => boolean) => { for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) if (f(x + dx, y + dy)) return true; return false; };
    const water = near((a, b) => world.terrain(a, b) === 'water'), lava = near((a, b) => world.terrain(a, b) === 'lava');
    return [{ way: 'herbes', spot }, ...water ? [{ way: 'eau' as const, spot: { ...spot, water: 'surf' as const } }, ...rod ? [{ way: 'peche' as const, spot: { ...spot, water: rod } }] : []] : [], ...lava ? [{ way: 'lave' as const, spot: { ...spot, water: 'lave' as const } }] : []];
  }

  /** Situation, pour choisir la musique. */
  moment(): Moment {
    const b = this.battle, { x, y } = this.save.pos;
    return {
      map: this.world.map.id, area: areaAt(this.world, x, y), night: isNight(hourAt(Date.now())), surfing: this.afloat, lava: this.molten, biking: this.biking, won: this.won,
      legend: this.prey,
      battle: !b ? null : b.kind === 'player' ? 'duel' : this.prey ? 'legend' : b.kind === 'wild' ? 'wild' : this.facing?.class === 'Maître' ? 'master' : this.facing?.class === 'Conseil 4' ? 'elite' : isLeader(this.facing) ? 'leader' : 'trainer',
      facing: this.facing?.class ?? null, evolving: this.prompts[0]?.t === 'evolve', trading: !!this.trades.session,
    };
  }
  victory(): void { this.won = true; this.emit(); }

  /** Ecran « VS » du combat en cours : seulement contre les grands dresseurs dessines par le jeu (content/versus.json). */
  versus(): Versus | null {
    const t = this.facing, look = t && this.battle?.kind === 'trainer' && versusJson.classes.includes(t.class) ? lookOf(t.char) : undefined;
    return t && look ? { foe: { name: t.name, title: t.class, look }, me: { name: this.save.name, look: outfitLook(this.outfit) } } : null;
  }

  private fight(b: BattleSession, biome: string): void {
    this.held = [];
    this.won = false;
    this.arena = { biome, hour: this.world.outdoors || b.kind === 'player' ? hourAt(Date.now()) : 12 };
    this.battle = b;
    this.emit();
  }

  /** Trop faible pour s'approcher tant qu'un Repousse fait effet. */
  private repelled(foe: Mon): boolean { return this.save.flags.repousse > 0 && foe.level < (this.save.party.find(m => m.hp > 0)?.level ?? 0); }

  private meetWild(foe = this.wild(), sure = false): void {
    const { hour } = this.around();
    const lead = this.save.party.find(m => m.hp > 0);
    if (!lead) return void this.blackout();
    if (!sure && this.repelled(foe)) return;
    this.fight(new BattleSession({ kind: 'wild', save: this.save, foes: [foe], hour, weather: CLIMATE.weathers[this.weather()].battle }), this.backdrop());
  }

  /** Combat contre un legendaire. Renvoie vrai s'il est attrape ou mis K.O. */
  private async meetLegend(id: string): Promise<boolean> {
    if (!this.save.party.some(m => m.hp > 0)) return false;
    const foe = legend(id, this.save);
    this.dialog = null;
    this.prey = id;
    const outcome = await new Promise<Outcome>(done => {
      this.battleDone = done;
      this.fight(new BattleSession({ kind: 'wild', save: this.save, foes: [foe], hour: this.around().hour, flees: isRunaway(id), weather: CLIMATE.weathers[this.weather()].battle }), this.backdrop());
    });
    this.prey = null;
    const gone = conclude(id, outcome, foe, this.save, Date.now());
    if (outcome !== 'loss') this.populate();
    this.progressed();
    return gone;
  }

  private meetTrainer(id: string): Promise<boolean> {
    const t = TRAINERS.get(id) ?? rematch(id, this.save, Date.now()) ?? cupFoe(id, this.save);
    if (!t) { this.say(`Dresseur inconnu : ${id}`); return Promise.resolve(false); }
    this.facing = t;
    const { hour } = this.around(), foes = withStarter(teamFor(t, this.save.badges.length, t.grows ? this.save.flags[t.grows] : 0), this.save).map(m => createMon(m, { id: t.id, name: t.name }));
    return new Promise(done => {
      this.battleDone = o => done(o === 'win');
      this.fight(new BattleSession({ kind: 'trainer', save: this.save, foes, foeName: `${t.class} ${t.name}`, money: t.money, hour, weather: CLIMATE.weathers[this.weather()].battle }), this.backdrop());
    });
  }

  private openDuel(id: string, partner: string, name: string, flat: boolean): void {
    const seed = [...crypto.getRandomValues(new Uint16Array(4))];
    // Copie figee : les deux joueurs doivent partir exactement des memes equipes.
    const team = structuredClone(this.save.party);
    this.duel = { id, partner, name, flat, seed, team };
    this.sinceNudge = 0;
    this.mesh.send(partner, { kind: 'team', id, team, seed });
    this.say(`Duel contre ${name} : préparation...`);
  }

  /** Rien ne doit rester fige si un message s'est perdu. */
  private nudge(): void {
    const d = this.duel!;
    if (this.battle) this.battle.nudge();
    else this.mesh.send(d.partner, { kind: 'team', id: d.id, team: d.team, seed: d.seed, again: true });
  }

  /** Les deux equipes sont connues : chacun lance la meme simulation, sur des copies soignees. */
  private onTeam(from: string, id: string, team: unknown, seed: unknown): void {
    const d = this.duel;
    if (!d || d.id !== id || d.partner !== from || this.battle) return;
    const ok = Array.isArray(team) && team.length > 0 && team.length <= 6 && team.every(m => isMon(m) && dex.species.get(m.species).exists && m.moves.every(x => dex.moves.get(x.id).exists))
      && Array.isArray(seed) && seed.length === 4 && seed.every(n => Number.isInteger(n) && n >= 0 && n < 65536);
    const ready = (list: Mon[]) => structuredClone(list).map(m => { if (d.flat) m.level = 50; heal(m); return m; });
    try {
      if (!ok) throw new Error('équipe illisible');
      const me = this.netId < from ? 'p1' : 'p2';
      this.fight(new BattleSession({
        kind: 'player', save: this.save, foes: ready(team as Mon[]), foeName: d.name, seed: d.seed.map((n, i) => n ^ (seed as number[])[i]) as [number, number, number, number],
        duel: { id, me, team: ready(d.team), send: msg => this.mesh.send(from, { kind: 'battle', msg }) },
      }), 'duel');
    } catch (e) {
      console.error('Duel impossible', e);
      this.mesh.send(from, { kind: 'battle', msg: { t: 'abort', id } });
      this.duel = null;
      this.say('Duel impossible : les deux jeux n’ont peut-être pas la même version. Rechargez la page.');
    }
  }

  /** Appele par l'ecran de combat une fois tout affiche. */
  endBattle(): void {
    const b = this.battle;
    if (!b?.outcome) return;
    tally(this.save, b.kind === 'player', b.outcome, Date.now());
    this.dirty = true;
    this.battle = null;
    this.duel = null;
    this.facing = null;
    if (b.kind === 'player') this.lastDuel = b;
    if (b.kind !== 'player') {
      const at = this.around();
      for (const m of this.save.party) {
        const to = b.leveled.has(m.uid) ? evolution(m, { on: 'level' }, at) : null;
        if (to) this.prompts.push({ t: 'evolve', uid: m.uid, to, when: { on: 'level' } });
      }
      if (this.save.party.every(m => m.hp <= 0)) void this.blackout();
      this.refreshFollower();
      this.progressed();
    }
    this.battleDone?.(b.outcome);
    this.battleDone = null;
    this.emit();
  }

  /** Toute l'equipe est K.O. : on se reveille au Centre Pokemon, ou l'infirmiere finit de soigner l'equipe. */
  private async blackout(): Promise<void> {
    this.save.party.forEach(heal);
    await this.travel(refuge(this.save.home));
    const { wake } = this.world.map, nurse = this.npcs.find(n => n.def.id === wake?.npc);
    if (!wake || !nurse) return;
    this.busy = true;
    nurse.actor.dir = 'up';
    this.jingle('heal');
    await new Promise(ok => setTimeout(ok, 1500));
    await this.talk(nurse.def, nurse.actor, wake.script);
  }

  /** Pokemon offert par un habitant. */
  private receive(species: string, level: number): void {
    const m = createMon({ species, level }, { id: this.save.playerId, name: this.save.name }), room = this.save.party.length < 6;
    (room ? this.save.party : this.save.box).push(m);
    this.save.dex[m.species] = 2;
    this.refreshFollower();
    this.say(room ? `${monName(m)} rejoint ton équipe !` : `${monName(m)} est envoyé dans les boîtes.`);
  }

  private healParty(): void {
    this.save.party.forEach(heal);
    this.jingle('heal');
  }

  /** Objet du sac utilise hors combat. */
  use(id: string, uid?: string, move?: string): UseResult {
    const { rod } = ITEMS[id] ?? {};
    if (rod) {
      const [x, y] = this.front();
      if (this.engaged || this.world.map.sea || !this.world.wet(x, y) || this.world.hot(x, y)) return { text: 'Il faut être face à l’eau pour pêcher.' };
      void this.cast(rod);
      return { text: '' };
    }
    if (ITEMS[id]?.bike) { this.pedal(); return { text: '' }; }
    if (ITEMS[id]?.repel) this.lastRepel = id;
    const r = useItem(this.save, id, this.save.party.find(m => m.uid === uid), move, this.around());
    for (const p of r.prompts ?? []) this.prompts.push(p);
    this.autoLearn();
    this.progressed();
    return r;
  }

  /** Une place libre : l'attaque est apprise sans rien demander. */
  private autoLearn(): void {
    for (let p = this.prompts[0]; p?.t === 'learn'; p = this.prompts[0]) {
      const { uid, move } = p, m = this.owned(uid);
      if (m && !m.moves.some(x => x.id === move)) {
        if (m.moves.length >= 4) return;
        m.moves.push({ id: move, pp: basePp(move) });
      }
      this.prompts.shift();
    }
  }
  owned(uid: string): Mon | undefined { return [...this.save.party, ...this.save.box].find(m => m.uid === uid); }

  /** Reponse a la question en cours : evolution acceptee ou non, rang de l'attaque a oublier ou null. */
  answerPrompt(answer: boolean | number | null): void {
    const p = this.prompts.shift(), m = p && this.owned(p.uid);
    if (p && m) {
      if (p.t === 'learn') { if (typeof answer === 'number') m.moves[answer] = { id: p.move, pp: basePp(p.move) }; }
      else if (answer === true) {
        const named = monName(m), { learn, extra } = evolve(m, p.to, p.when, this.save.party.length < 6);
        this.save.dex[p.to] = 2;
        if (extra) { this.save.party.push(extra); this.save.dex[extra.species] = 2; }
        this.prompts.unshift(...learn.map(move => ({ t: 'learn' as const, uid: m.uid, move })));
        this.jingle('evolved');
        this.cry(p.to);
        this.say(`${named} a évolué en ${speciesName(p.to)} !`);
      }
    }
    this.autoLearn();
    this.refreshFollower();
    this.progressed();
  }

  // --- Deplacement ---

  private input(): void {
    const { signal } = this.abort;
    addEventListener('keydown', e => {
      if (e.target instanceof HTMLInputElement) return;
      const dir = KEYS[e.code];
      if (dir) {
        e.preventDefault();
        if (!this.held.includes(dir)) this.held.push(dir);
      } else if (!e.repeat && e.code === 'KeyT' && !(e.target instanceof HTMLTextAreaElement)) { e.preventDefault(); this.openChat(true); }
      else if (!e.repeat && e.code === 'KeyB') { if (!this.battle && !this.engaged) this.pedal(); }
      else if (!e.repeat && !(e.target instanceof HTMLButtonElement) && ['Enter', 'Space', 'KeyE'].includes(e.code)) {
        e.preventDefault();
        this.interact();
      }
    }, { signal });
    addEventListener('keyup', e => {
      this.held = this.held.filter(d => d !== KEYS[e.code]);
    }, { signal });
    addEventListener('blur', () => { this.held = []; }, { signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.persist().catch(() => undefined); }, { signal });
    addEventListener('pagehide', () => this.store.writeOnExit(this.save), { signal });
  }

  private frame(dt: number): void {
    this.running = this.hurried || isHeld('run');
    this.save.playSeconds += dt;
    this.sinceSave += dt;
    if (this.duel && (this.sinceNudge += dt) > 3) { this.sinceNudge = 0; this.nudge(); }
    if (this.dirty && this.sinceSave > AUTOSAVE) this.persist().catch(() => undefined);
    const dir = this.held.at(-1);
    if (this.me.moving || this.engaged) return;
    const people = (nx: number, ny: number) => this.npcs.some(n => !n.actor.hidden && n.actor.x === nx && n.actor.y === ny) || this.beacons.some(b => b.zone.x === nx && b.zone.y === ny);
    const busy = (nx: number, ny: number) => people(nx, ny) || !!this.roam.at(nx, ny);
    if (this.wander(dt, people)) return;
    if (this.leap) {
      const to = this.leap;
      this.leap = null;
      this.settle(to.x, to.y, this.me.dir);
      this.polarize();
      this.dirty = true;
      return this.say(this.puzzle.pole === 'rouge' ? 'Te voilà rouge : les aimants bleus t’attirent.' : 'Te voilà bleu : les aimants rouges t’attirent.');
    }
    const gust = this.puzzle.carry(this.me.x, this.me.y, busy);
    if (gust) return this.go(gust.x, gust.y, this.me.dir, FLY);
    if (this.watched(dt)) return;
    if (this.arrived) {
      this.arrived = false;
      this.wanderers();
      this.explore();
      const rate = this.up ? 0 : this.world.terrain(this.me.x, this.me.y) === 'tall' ? RATE : this.world.wet(this.me.x, this.me.y) ? WATER_RATE : this.world.map.wild ?? 0;
      if (rate && Math.random() < rate) return this.meetWild();
    }
    if (!dir) return;
    const { x, y } = this.me;
    if (dir === 'down' && this.world.map.exits?.some(e => e.x === x && e.y === y)) {
      const out = doorOf(this.world.map.id);
      if (out) return void this.travel(out);
    }
    const ahead = this.world.map.house && this.world.propAt(x + DELTA[dir][0], y + DELTA[dir][1]);
    if (ahead && KINDS[ahead.model].stairs && dir === (KINDS[ahead.model].way ?? (KINDS[ahead.model].stairs === 1 ? 'right' : 'left'))) {
      const to = stairsOf(this.world.map.id, ahead);
      if (to) return void this.travel(to);
    }
    const door = dir === 'up' ? this.world.propAt(x, y - 1) : null;
    if (door && atDoor(door, x, y - 1)) {
      const far = passageOf(this.world.map.id, door);
      if (far) return void this.travel(far);
      // Porte scellee : on lit ce qui y est grave, une fois en arrivant devant.
      if (door.when && !check(door.when, this.save)) {
        this.me.dir = this.save.pos.dir = dir;
        this.mesh.move(this.place());
        this.held = [];
        return void (door.script ? this.perform(door.script) : this.say('La porte est fermée pour l’instant.'));
      }
      const id = interiorOf(door), to = id && openMap(id)?.spawns[0];
      if (to) return void this.travel({ map: id, x: to.x, y: to.y, dir: to.dir });
      if (this.me.dir !== dir || !this.notice) this.say('La porte est fermée pour l’instant.');
    }
    const foe = this.world.raised(x + DELTA[dir][0], y + DELTA[dir][1], x, y, this.up) ? undefined : this.roam.at(x + DELTA[dir][0], y + DELTA[dir][1]);
    const swim = this.riding ? this.swim() : undefined;
    if (foe && this.world.move(x, y, dir, undefined, swim, this.up)) {
      this.me.dir = this.save.pos.dir = dir;
      this.mesh.move(this.place());
      return this.bump(foe);
    }
    // Un legendaire ne se contourne pas : on marche vers lui et il fait face.
    const beast = this.npcs.find(n => n.def.id.startsWith('legende.') && !n.actor.hidden && n.actor.x === x + DELTA[dir][0] && n.actor.y === y + DELTA[dir][1]);
    if (beast && !this.up && this.me.dir === dir) { this.held = []; return void this.talk(beast.def, beast.actor); }
    const step = this.puzzle.step(x, y, dir, busy, swim, this.up);
    if (!step) {
      if (swim) this.hint(x + DELTA[dir][0], y + DELTA[dir][1]);
      if (this.me.dir !== dir) {
        this.me.walk(x, y, dir, WALK);
        this.save.pos.dir = dir;
        this.mesh.move(this.place());
      }
      return;
    }
    const rock = this.rocks.find(r => r.boulder === step.boulder);
    if (rock) {
      rock.actor.walk(rock.boulder.x, rock.boulder.y, 'down', WALK);
      if (rock.boulder.sunk) setTimeout(() => { rock.actor.hidden = true; this.scene.refresh(); }, WALK * 1000);
      this.scene.gusts();
    }
    if (step.changed) { this.scene.refresh(); this.scene.gusts(); }
    const t = step.kind === 'jump' ? JUMP : step.kind === 'fly' ? FLY : step.kind === 'fall' ? FALL : step.kind === 'climb' ? CLIMB : rock ? WALK : this.riding ? this.running ? RUN : SURF : this.biking ? BIKE : this.running ? RUN : WALK;
    this.go(step.x, step.y, dir, t);
    if (step.warp) this.leap = step.warp;
    if (this.world.map.screens && this.puzzle.run.n === 3 && !step.changed) this.say('Tu as pris ton élan : fonce !');
    this.puzzle.twins.forEach((w, i) => { const a = this.twins[i]; if (Math.abs(a.x - w.x) + Math.abs(a.y - w.y) > 1) a.place(w.x, w.y, w.dir); else a.walk(w.x, w.y, w.dir, t); });
    if (this.puzzle.toxic(step.x, step.y)) this.burn();
    if (this.save.flags.repousse > 0 && --this.save.flags.repousse === 0) this.worn();
    if (Math.random() < 1 / 128) for (const m of this.save.party) befriend(m, 1);
  }

  /** Pas dans la vase toxique : toute l'equipe perd un peu de PV, sans jamais tomber K.O. */
  private burn(): void {
    for (const m of this.save.party) if (m.hp > 1) m.hp = Math.max(1, m.hp - Math.max(1, Math.floor(maxHp(m) / 16)));
    if (!this.notice) this.say('La vase ronge ton équipe à chaque pas !');
    this.emit();
  }

  /** Fait bouger les sauvages. Renvoie vrai si l'un d'eux vient de toucher le joueur. */
  private wander(dt: number, busy: (x: number, y: number) => boolean): boolean {
    if (this.world.map.exits) return false;
    const { moved, touch } = this.roam.tick(dt, { world: this.world, x: this.up ? -99 : this.me.x, y: this.me.y, busy, make: (x, y) => this.wild(x, y, undefined, true), random: Math.random, view: this.sight() });
    this.showRoamers();
    for (const r of moved) this.roamers.get(r)?.walk(r.x, r.y, r.dir, 0.4);
    if (!touch || this.repelled(touch.mon)) return false;
    this.bump(touch);
    return true;
  }

  private showRoamers(): void {
    for (const [r, a] of this.roamers) if (!this.roam.list.includes(r)) { this.scene.remove(a); this.roamers.delete(r); }
    for (const r of this.roam.list) if (!this.roamers.has(r)) {
      const a = this.actor(followerSheet(r.mon));
      a.place(r.x, r.y, r.dir);
      this.roamers.set(r, a);
    }
  }

  /** Contact avec un sauvage : il quitte la carte et le combat commence. Avec un Repousse, les plus faibles ne viennent pas, mais le joueur peut toujours aller vers eux. */
  private bump(r: Roamer): void {
    this.roam.remove(r);
    this.showRoamers();
    this.meetWild(r.mon, true);
  }

  /** Le Repousse vient de s'epuiser : on propose d'en reprendre un, s'il en reste. */
  private worn(): void {
    const left = repels(this.save, this.lastRepel), text = 'Le Repousse ne fait plus effet.';
    if (!left.length) return this.say(text);
    this.held = [];
    this.question = `${text} En utiliser un autre ?`;
    this.choice = [...left.map(id => ({ label: `${itemName(id)} (× ${this.save.bag[id]})`, item: id, run: () => this.say(this.use(id).text) })), { label: 'Non merci', run: () => undefined }];
    this.emit();
  }

  private go(nx: number, ny: number, dir: Dir, t: number): void {
    const { x, y } = this.me, before = this.world.area(x, y), rode = this.riding;
    this.float(nx, ny, this.afloat);
    if (this.riding) this.biking = false;
    // Le suiveur prend la place que le joueur quitte.
    this.follower.up = this.up;
    this.up = this.me.up = this.world.raised(nx, ny, x, y, this.up);
    // La monture avance avec le joueur ; au bord, elle laisse la place au suiveur.
    if (rode && this.riding) this.follower.walk(nx, ny, dir, t);
    else if (rode || this.riding) this.follower.place(nx, ny, dir);
    else this.follower.walk(x, y, toward(this.follower, this.me), t);
    if (rode !== this.riding) this.refreshFollower();
    this.me.walk(nx, ny, dir, t, this.running && t !== FLY && !this.biking);
    this.save.pos = { map: this.world.map.id, x: this.me.x, y: this.me.y, dir };
    this.dirty = this.arrived = true;
    this.mesh.move(this.place());
    const zone = this.world.area(this.me.x, this.me.y);
    if (zone !== before) this.say(zone);
  }

  // --- Vol ---

  /** Pourquoi on ne peut pas voler d'ici, ou null. */
  get grounded(): string | null {
    return !able(this.save, 'fly') ? `Avec ${itemName('cs02')}, tu pourrais rejoindre d’un coup les lieux que tu connais.` : this.engaged ? 'Pas maintenant.' : this.world.map.id !== START_MAP ? 'Il faut être à ciel ouvert pour s’envoler.' : null;
  }
  flyTo(stop: Stop): void {
    const why = this.grounded, to = why ? null : landing(this.world, stop, this.save.badges.length);
    if (!to) return this.say(why ?? 'Impossible de se poser là-bas.');
    const bird = this.save.party.find(m => m.moves.some(v => v.id === 'fly')) ?? this.save.party.find(m => learnable(m.species).has('fly'));
    this.biking = false;
    void this.travel(to).then(() => this.say(`${bird ? monName(bird) : `Un ${speciesName('staraptor')} prêté`} te dépose : ${stop.name}.`));
  }

  // --- Eau ---

  private front(): [number, number] { return [this.me.x + DELTA[this.me.dir][0], this.me.y + DELTA[this.me.dir][1]]; }

  /** Pourquoi l'eau refuse le passage. */
  private hint(x: number, y: number): void {
    const need = this.world.current(x, y), here = this.world.water(this.me.x, this.me.y), there = this.world.water(x, y);
    const text = need > this.save.badges.length ? `Le courant est trop fort. Il faudrait ${need} Badges pour le remonter.` : this.afloat && here !== null && there !== null && there > here ? `Impossible de remonter la chute sans ${itemName('cs05')}.` : '';
    if (text && text !== this.notice) this.say(text);
  }

  /** Surfer, pecher, plonger ou remonter, selon l'endroit et ce que le joueur possede. */
  private shore(): void {
    const { world, save } = this, { x, y, dir } = this.me, [nx, ny] = this.front(), list: Choice[] = [];
    const spot = this.riding ? world.dive(x, y) : undefined, to = spot && diveOf(world.map.id, spot, x, y);
    if (to && world.map.sea) list.push({ label: 'Remonter à la surface', item: 'cs06', run: () => void this.travel(to) });
    else if (to && able(save, 'dive')) list.push({ label: 'Plonger', item: 'cs06', run: () => { remember(save); void this.travel(to); } });
    if (to && !list.length) this.say(`L’eau est très profonde ici. Avec ${itemName('cs06')}, tu pourrais descendre.`);
    const wet = world.wet(nx, ny), hot = world.hot(nx, ny), rod = wet && !hot ? hasRod(save) : 0, ride = this.mount(hot);
    if (wet && !this.riding && this.canSurf && world.move(x, y, dir, (a, b) => !!this.roam.at(a, b), this.swim())) list.push({ label: `Surfer ${hot ? 'sur la lave ' : ''}avec ${ride ? monName(ride) : `un ${speciesName(hot ? 'camerupt' : 'lapras')} prêté`}`, mon: ride ?? { species: hot ? 'camerupt' : 'lapras', shiny: false, gender: 'N' }, run: () => { remember(save); this.go(nx, ny, dir, JUMP); } });
    if (rod) list.push({ label: `Pêcher avec la ${itemName(['oldrod', 'goodrod', 'superrod'][rod - 1])}`, item: ['oldrod', 'goodrod', 'superrod'][rod - 1], run: () => void this.cast(rod) });
    if (!list.length) {
      if (wet && !this.riding) this.say(hot ? able(save, 'lava') ? this.canSurf ? 'La lave est trop basse pour s’y lancer d’ici.' : 'Ta tenue te protège, mais il te faut aussi savoir surfer.' : `La lave bout à gros remous. Sans une ${itemName('ignifuge')}, mieux vaut ne pas y mettre un orteil.` : this.canSurf ? 'L’eau est trop basse ou trop agitée pour s’y lancer d’ici.' : 'L’eau est calme. Il faudrait un Pokémon qui connaît Surf pour la traverser, ou une canne pour pêcher.');
      return;
    }
    this.held = [];
    if (list.length === 1) list[0].run(); else { this.choice = [...list, { label: 'Rien', run: () => undefined }]; this.emit(); }
  }

  choose(i: number): void {
    // Echap refuse : le dernier choix d'une question de personnage est toujours le refus.
    const c = this.choice?.[i] ?? (this.choice?.at(-1)?.plain ? this.choice.at(-1) : undefined);
    this.choice = null;
    this.question = '';
    this.emit();
    c?.run();
  }

  /** Lance la ligne, attend une touche, puis laisse un court instant pour ferrer. */
  private async cast(rod: number): Promise<void> {
    const [x, y] = this.front(), wait = (s: number) => new Promise<void>(ok => setTimeout(ok, s * 1000));
    /** Attend, sauf si le joueur ferre avant. */
    const pull = (s: number) => new Promise<boolean>(ok => { const id = setTimeout(() => { this.hook = null; ok(false); }, s * 1000); this.hook = () => { clearTimeout(id); this.hook = null; ok(true); }; });
    this.held = [];
    this.pedal(false);
    this.busy = this.fishing = true;
    this.me.pose = 0;
    this.refreshFollower();
    this.mesh.move(this.place());
    let end = '', foe: Mon | null = null;
    await wait(0.18); this.me.pose = 1;
    await wait(0.18); this.me.pose = 3;
    if (await pull(1.3 + Math.random() * 3)) end = 'Trop tôt ! La ligne remonte à vide.';
    else if (Math.random() < 0.12) end = 'Ça ne mord pas...';
    else {
      this.spotted = this.me; this.me.pose = 2; this.emit();
      if (await pull(1)) foe = this.wild(x, y, rod); else end = 'Trop tard ! Il s’est enfui.';
      this.spotted = null;
    }
    if (foe) this.meetWild(foe, true); else this.say(end);
    this.busy = this.fishing = false;
    this.me.pose = null;
    this.refreshFollower();
    this.mesh.move(this.place());
    this.emit();
  }

  /** Outil de developpement : clic sur la carte. */
  teleport(x: number, y: number, map = this.outside().map): Promise<void> { return this.travel({ map, x, y, dir: 'down' }); }

  /** Demi-ecran visible, en cases. La perspective montre plus loin vers le haut que vers le bas. */
  private sight(): [number, number] { const z = view.zoom.value, s = view.size.value; return [Math.ceil(s.x / z / 16 / 2) + 2, Math.ceil(s.y / z / 16 / 2 * 1.35) + 2]; }

  /** Dresseurs aux aguets : renvoie vrai si l'un d'eux vient de reperer le joueur. */
  private watched(dt: number): boolean {
    if (this.up) return false;
    for (const n of this.npcs) {
      const { sight, trainer } = n.def;
      if (!sight || n.actor.hidden || (trainer && this.save.flags[`battu.${trainer}`])) continue;
      if (sight.turns && (n.glance += dt) > GLANCE) {
        n.glance = 0;
        n.actor.dir = sight.turns[(sight.turns.indexOf(n.actor.dir) + 1) % sight.turns.length];
      }
      if (!this.puzzle.seen(n.def, n.actor.dir).some(([x, y]) => x === this.me.x && y === this.me.y)) continue;
      void this.challenge(n);
      return true;
    }
    return false;
  }

  /** Le dresseur vient au contact, puis retourne a son poste. */
  private async challenge({ def, actor }: Figure): Promise<void> {
    this.busy = true;
    this.held = [];
    this.facing = TRAINERS.get(def.trainer ?? '') ?? null;
    this.spotted = actor;
    this.emit();
    const wait = (s: number) => new Promise(ok => setTimeout(ok, s * 1000)), world = this.world, dir = actor.dir, [dx, dy] = DELTA[dir];
    await wait(0.7);
    this.spotted = null;
    this.emit();
    while (Math.abs(this.me.x - actor.x) + Math.abs(this.me.y - actor.y) > 1) { actor.walk(actor.x + dx, actor.y + dy, dir, WALK); await wait(WALK); }
    this.me.dir = this.save.pos.dir = OPPOSITE[dir];
    this.mesh.move(this.place());
    await this.talk(def, actor);
    if (world !== this.world || this.fading) return;
    this.busy = true;
    while (actor.x !== def.x || actor.y !== def.y) { actor.walk(actor.x - dx, actor.y - dy, OPPOSITE[dir], WALK); await wait(WALK); }
    actor.dir = dir;
    this.busy = false;
  }

  // --- Commandes tactiles ---

  /** Direction tenue du doigt, ou null quand il se leve. */
  steer(dir: Dir | null): void { if (this.held.at(-1) !== dir || this.held.length > 1) this.held = dir ? [dir] : []; }
  /** Courir tant que le bouton reste enclenche. */
  hurry(on: boolean): void { this.hurried = on; }

  // --- PNJ ---

  interact(): void {
    if (this.hook) return this.hook();
    if (this.next) {
      const n = this.next;
      this.next = null;
      n();
      return;
    }
    if (this.engaged || (this.up && this.world.deck(...this.front()))) return;
    const x = this.me.x + DELTA[this.me.dir][0], y = this.me.y + DELTA[this.me.dir][1];
    // Par-dessus un comptoir.
    const far = (this.world.map.room || this.world.map.house) && !this.world.open(x, y) ? DELTA[this.me.dir] : [0, 0];
    const npc = this.npcs.find(n => !n.actor.hidden && ((n.actor.x === x && n.actor.y === y) || (n.actor.x === x + far[0] && n.actor.y === y + far[1])));
    if (npc) return void this.talk(npc.def, npc.actor);
    const beacon = this.beacons.find(b => b.zone.x === x && b.zone.y === y);
    if (beacon) return void this.perform([{ say: 'Une veilleuse des anciens d’Isotopia. Sa flamme réagit à la présence des voyageurs.' }, { say: `${beacon.zone.name} : la région est maintenant sur ta carte.` }]);
    if (this.world.map.pcs?.some(p => p.x === x && p.y === y)) { this.say('Le PC s’allume. Tes boîtes sont ouvertes.'); return this.onOpen('box'); }
    const other = [...this.remotes].find(([, r]) => r.at?.map === this.world.map.id && r.actor.x === x && r.actor.y === y);
    if (other) { this.meeting = other[0]; this.emit(); return; }
    const thing = this.world.propAt(x, y), look = thing && (thing.script ?? KINDS[thing.model].say?.map(say => ({ say })));
    if (look) return void this.perform(look);
    const before = this.puzzle.solved.size, used = this.puzzle.use(x, y, this.me);
    if (used) {
      this.scene.refresh();
      return this.say(used === 'danger' ? 'Trop dangereux : l’arc te traverserait. Essaie depuis un autre côté.' : used === 'dragon' ? 'Le dragon tourne la tête. Son souffle fait fondre la glace.'
        : used === 'bobine' ? (this.puzzle.solved.size > before ? this.world.map.house ? 'Le récepteur s’allume : la grille se lève !' : 'Le foyer s’embrase : la grille se lève !' : 'La bobine pivote, l’arc change de route.')
        : this.world.map.tide?.look ? this.puzzle.high ? 'La conque sonne. L’eau monte, et les dalles se remettent à flotter.' : 'La conque sonne. L’eau descend : les vieilles marches sortent de l’eau.'
        : this.puzzle.high ? 'L’eau remonte : les nénuphars affleurent.' : 'L’eau se retire : les bancs de sel apparaissent.');
    }
    if (isPuzzle(this.world.map)) { if (this.world.wet(x, y)) this.say(this.world.map.toxic ? 'Cette eau est toxique : aucun Pokémon ne voudrait y nager.' : 'L’eau du temple est noire et glacée : aucun Pokémon ne voudrait y nager.'); return; }
    this.shore();
  }

  closeMarket(): void {
    this.market = false;
    this.marketDone?.();
    this.marketDone = null;
    this.emit();
  }

  /** Vente conclue au comptoir du Masque. */
  sold(): void { this.jingle('item'); this.refreshFollower(); this.progressed(); }

  closeShop(): void {
    this.shop = false;
    this.shopDone?.();
    this.shopDone = null;
    this.emit();
  }

  private async talk(def: Npc, actor: Actor, script = def.script): Promise<void> {
    actor.dir = OPPOSITE[this.me.dir];
    if (def.cry) this.cry(def.cry);
    if (def.trainer && !this.save.flags[`battu.${def.trainer}`]) this.facing = TRAINERS.get(def.trainer) ?? null;
    try { await this.perform(script ?? scriptFor(TRAINERS.get(def.trainer!)!)); }
    finally { actor.dir = def.dir; }
  }

  private async perform(script: Command[]): Promise<void> {
    this.busy = true;
    try {
      await runScript(script, {
        save: this.save,
        say: text => new Promise(ok => { this.dialog = text; this.next = ok; this.emit(); }),
        heal: () => this.healParty(),
        legend: id => this.meetLegend(id),
        enter: char => { const n = this.npcs.find(n => n.def.id.endsWith('.rival')); if (n && char) void n.actor.look(this.pack, char); },
        cup: id => cupScript(id, this.save),
        shop: shelf => new Promise(ok => { this.dialog = null; this.shop = shelf ?? true; this.shopDone = ok; this.emit(); }),
        market: () => new Promise(ok => { this.dialog = null; this.market = true; this.marketDone = ok; this.emit(); }),
        battle: id => { this.dialog = null; return this.meetTrainer(id); },
        // Un Pokemon livre ou revendu peut etre le suiveur.
        changed: () => { this.progressed(); this.refreshFollower(); },
        receive: (species, level) => this.receive(species, level),
        got: what => this.jingle(what),
        found: (item, n) => new Promise(ok => { this.dialog = `${this.save.name} obtient : ${itemName(item)}${n > 1 ? ` × ${n}` : ''} !`; this.next = ok; this.emit(); }),
        ask: (question, answers) => new Promise(ok => { this.dialog = null; this.question = question; this.choice = answers.map((label, i) => ({ label, plain: true, run: () => ok(i) })); this.emit(); }),
        go: async id => { this.dialog = null; const to = liftOf(id); if (to) await this.travel(to); },
      });
    } finally {
      this.facing = null;
      this.busy = false;
      this.dialog = null;
      // Ce que le joueur vient de faire fait apparaitre un legendaire (cloche, enigme...) : tout de suite, sans attendre qu'il s'eloigne.
      if (this.roster !== this.rosterNow()) { this.populate(); this.refreshNpcs(); }
      this.emit();
    }
  }
}

function toward(a: { x: number; y: number; dir: Dir }, b: { x: number; y: number }): Dir {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (!dx && !dy) return a.dir;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}
