/** Types partages. Les especes, attaques, talents et objets utilisent les identifiants de Pokemon Showdown. */
export type Dir = 'up' | 'down' | 'left' | 'right';
export type Stats = { hp: number; atk: number; def: number; spa: number; spd: number; spe: number };
export type StatusId = '' | 'brn' | 'par' | 'slp' | 'frz' | 'psn' | 'tox';

export interface MoveSlot { id: string; pp: number }

export interface Mon {
  /** Unique et stable : sert a suivre un Pokemon a travers les echanges. */
  uid: string;
  species: string;
  nickname?: string;
  level: number;
  exp: number;
  nature: string;
  ability: string;
  gender: 'M' | 'F' | 'N';
  shiny: boolean;
  ivs: Stats;
  evs: Stats;
  moves: MoveSlot[];
  hp: number;
  status: StatusId;
  item?: string;
  /** Bonheur, de 0 a 255. */
  friendship: number;
  /** Ball de capture, si ce n'est pas une Poke Ball. */
  ball?: string;
  /** Dresseur d'origine. */
  ot: { id: string; name: string };
}

export interface Position { map: string; x: number; y: number; dir: Dir }

export interface PendingTrade { id: string; partner: string; partnerName: string; give: string; receive: Mon; at: number }

export interface Save {
  version: number;
  playerId: string;
  name: string;
  /** Modele de protagoniste (content/protagonists.json) et couleurs choisies, par zone. */
  look: string;
  colors: Record<string, string>;
  createdAt: number;
  updatedAt: number;
  playSeconds: number;
  pos: Position;
  party: Mon[];
  box: Mon[];
  bag: Record<string, number>;
  money: number;
  badges: string[];
  flags: Record<string, number>;
  /** Etape courante de chaque quete commencee. */
  quests: Record<string, number>;
  trades: { pending: PendingTrade[]; done: string[] };
  /** Pokedex : 1 vu, 2 attrape, par espece. */
  dex: Record<string, number>;
  /** Dernier Centre Pokemon visite : on s'y reveille apres une defaite (voir refuge). */
  home: Position;
}

export type Condition =
  | { flag: string; min?: number }
  | { badges: number }
  | { badge: string }
  | { item: string; count?: number }
  | { quest: string; step?: number }
  /** Espece presente dans l'equipe. */
  | { mon: string }
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition };

/** Scripts de PNJ : suites de commandes, editables en JSON. */
export type Command =
  | { say: string }
  | { set: string; value?: number }
  | { give: string; count?: number }
  /** Retire un objet du sac. A proteger par une condition `item`. */
  | { take: string; count?: number }
  | { money: number }
  /** Pokemon offert : dans l'equipe s'il y a de la place, sinon dans les boites. */
  | { mon: string; level: number }
  | { quest: string }
  | { heal: true }
  /** `true` : la Boutique. Sinon, un rayon du Grand magasin (content/rayons.json). */
  | { shop: true | string }
  | { badge: string }
  | { battle: string; win?: Command[] }
  /** Combat contre un legendaire (content/legendes.json). La suite n'est lue que s'il est attrape ou mis K.O. */
  | { legend: string }
  /** Ajoute 1 a un compteur. */
  | { add: string }
  /** Serie de combats du Stade (content/coupes.json). */
  | { cup: string }
  /** Fait entrer l'adversaire de la coupe sur la piste (personnage `.rival` du lieu). Vide : il sort. */
  | { enter: string }
  /** Question : la suite depend de la reponse. */
  | { ask: string; options: { text: string; then: Command[] }[] }
  /** Donne un objet et l'annonce. */
  | { find: string; count?: number }
  /** Emmene a un autre etage, devant l'ascenseur. */
  | { go: string }
  /** Team Atomic : livrer une commande du jour, ou revendre un Pokemon de l'equipe (content/atomic.json). */
  | { order: true }
  | { sell: true }
  /** Maitre des capacites et Ressouvenir (content/tutors.json). */
  | { tutor: true }
  | { remind: true }
  | { if: Condition; then: Command[]; else?: Command[] };

export interface Quest {
  id: string;
  title: string;
  main?: boolean;
  /** Lancee d'office au debut d'une nouvelle partie. */
  auto?: boolean;
  requires?: Condition;
  /** `hint` : objectif en quelques mots, affiche en permanence a l'ecran. */
  steps: { text: string; hint?: string; done: Condition }[];
}

export interface TrainerMon {
  species: string;
  level: number;
  moves: string[];
  ability?: string;
  nature?: string;
  item?: string;
  gender?: 'M' | 'F' | 'N';
  shiny?: boolean;
  ivs?: Partial<Stats>;
  evs?: Partial<Stats>;
  /** Rival : remplace par son starter, evolue pour le niveau (src/game/rival.ts). */
  starter?: boolean;
}

export interface Trainer {
  id: string;
  name: string;
  class: string;
  char: string;
  money: number;
  /** Repliques : avant le combat, en perdant, puis quand on lui reparle. */
  lines?: { intro: string; lose: string; after: string };
  /** Suite de la victoire : badge, objets... */
  win?: Command[];
  /** Compteur qui le rend plus fort : 2 niveaux a chaque fois, 10 au plus. */
  grows?: string;
  /** Equipes completes par nombre de badges du joueur, dans l'ordre croissant. */
  tiers: { badges: number; team: TrainerMon[] }[];
}
