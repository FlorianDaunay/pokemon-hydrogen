/**
 * Format des maps : des couches superposees, une ligne de texte par rangee de cases.
 * Lisible, modifiable a la main et par l'editeur.
 */
import type { Command, Condition, Dir } from '../game/types.ts';
import { CLIMATE, type Season } from './climate.ts';

export type Terrain = 'ground' | 'path' | 'tall' | 'flower' | 'water' | 'beach' | 'bridge' | 'lava' | 'void' | 'up' | 'down' | 'left' | 'right';
/** ^ v < > : escaliers, nommes d'apres le cote qui monte. Un escalier porte le niveau du bas. */
export const TERRAINS: Record<string, Terrain> = {
  '.': 'ground', ',': 'path', t: 'tall', f: 'flower', '~': 'water', b: 'beach', '=': 'bridge', l: 'lava', o: 'void',
  '^': 'up', v: 'down', '<': 'left', '>': 'right',
};
/** L'ordre donne la priorite : un biome deborde sur ceux qui le precedent. Memes noms dans tools/rom/biomes.ts. */
export const BIOMES: Record<string, string> = {
  g: 'prairie', a: 'automne', l: 'calcaire', m: 'marais', r: 'gorge', d: 'dorsale', k: 'cristal', c: 'canyon', v: 'volcan', n: 'neige', C: 'ville', o: 'arene-roche', s: 'arene-ciel',
  Q: 'sylve', W: 'cerisaie', Z: 'lueur', I: 'salar', $: 'jungle', '%': 'mangrove', '&': 'savane', '*': 'bambous',
  w: 'souterrain-roc', E: 'egouts-roc', K: 'cristal-roc', H: 'glaciere-roc', X: 'mine-roc', L: 'magma-roc', T: 'racines-roc', B: 'bunker-roc',
  u: 'souterrain', e: 'egouts', h: 'glaciere', x: 'mine', i: 'magma', t: 'racines', b: 'bunker',
  q: 'fonds-roc', R: 'recif-roc', V: 'varech-roc', A: 'abysses-roc', F: 'fumeurs-roc', G: 'glaces-roc', D: 'geode-roc', M: 'vase-roc',
  1: 'arene-dojo-roc', 2: 'arene-dojo', 3: 'arene-centrale-roc', 4: 'arene-centrale', 5: 'arene-aimants', 6: 'arene-glaciale-roc', 7: 'arene-glaciale',
  U: 'arene-serre-roc', P: 'arene-maree', Y: 'arene-serre', O: 'arene-reflets',
  p: 'fonds', j: 'recif', y: 'varech', z: 'abysses', f: 'fumeurs', N: 'glaces', J: 'geode', S: 'vase',
  // Temples sous-marins. Les chiffres passent toujours en tete : leur paroi avant leur sol.
  8: 'temple-argent-roc', 9: 'temple-argent', 0: 'temple-abysses-roc', '!': 'temple-abysses',
};
const RANK = Object.keys(BIOMES);

/** x, y = coin haut gauche de l'emprise, en cases. */
export interface Prop { model: string; x: number; y: number; /** Ville du batiment, ou nom de la maison : relie sa porte a son interieur. */ id?: string; /** Ce qu'il se passe en l'examinant. */ script?: Command[]; /** Decalage du modele, en unites, a la place de celui de son genre. */ shift?: [number, number, number]; /** Pose sur un autre meuble : ni obstacle, ni a examiner. */ top?: boolean; /** Porte ouverte seulement a cette condition ; fermee, on lit son script. */ when?: Condition }
export interface Npc {
  id: string; char: string; x: number; y: number; dir: Dir; when?: Condition;
  script?: Command[];
  /** Dresseur de content/trainers.json, avec ses repliques. Sans `script`. */
  trainer?: string;
  /** Defie le joueur qui passe devant lui. `turns` : il regarde tour a tour dans ces directions. */
  sight?: { range: number; turns?: Dir[] };
  /** Pokemon : son cri quand on lui parle. */
  cry?: string;
  /** Nage sur ce Pokemon (espece), comme le joueur sous l'eau. */
  ride?: string;
}
/** Pont suspendu au-dessus du terrain, dans le sens de sa longueur : on passe dessus ou dessous. `level` : niveau des deux bords qu'il relie. */
export interface Deck { x: number; y: number; w: number; h: number; level: number }
export interface Spawn { id: string; name: string; description: string; x: number; y: number; dir: Dir }
export interface PlaceName { name: string; x: number; y: number; kind: 'town' | 'gym' | 'gate' | 'place' }
export interface GameMap {
  id: string; name: string; width: number; height: number;
  terrain: string[];
  /** Niveau de chaque case, en base 36. */
  heights: string[];
  biomes: string[];
  /** Obstacles poses par leur coin haut gauche : A et B arbres, R rocher (2x2 cases), b buisson ou caillou, # mur invisible (1 case). */
  cover: string[];
  /** Lieu de chaque case, nomme dans `areaNames`. */
  areas: string[];
  areaNames: Record<string, string>;
  places: PlaceName[];
  props: Prop[]; npcs: Npc[]; spawns: Spawn[];
  /** Interieur : cases d'ou l'on sort en marchant vers le bas. On y entre par `spawns[0]`. */
  exits?: { x: number; y: number }[];
  /** Modifiee dans l'editeur : les generateurs de tools/ ne l'ecrasent plus, sauf avec --force. */
  edited?: boolean;
  /** Centre Pokemon : y entrer en fait le lieu de reveil apres une defaite. Place du joueur, et soignant qui lui parle. */
  wake?: { npc: string; x: number; y: number; dir: Dir; script: Command[] };
  /** Decor de combat, si ce n'est pas celui du biome. */
  arena?: string;
  decks?: Deck[];
  /** Chance de rencontre a chaque pas, hors des hautes herbes. */
  wild?: number;
  /** Piece d'origine de Platine (interieur/<nom> dans le pack) et ses meubles : [modele, x, y, z]. Remplace le terrain. */
  room?: string;
  furniture?: [number, number, number, number][];
  /** Piece dessinee par le jeu (voir game/rooms.ts) : sols, mur, et plan (`=` mur, `.` et `,` sols). */
  house?: { floor: string; floor2: string; wall: string; rows: string[] };
  /** Rochers a pousser et courants d'air (voir puzzle.ts). */
  boulders?: { x: number; y: number }[];
  winds?: Wind[];
  /** Vannes qui font monter et descendre l'eau : radeaux a flot a maree haute, bancs de sel decouverts a maree basse. */
  tide?: { levers: Spot[]; rafts: Area[]; banks: Area[]; /** Dessins propres a ce lieu : radeau-<look>, sel-<look>, vanne-haute-<look>... */ look?: string };
  /** Vase toxique : on y passe, mais chaque pas abime l'equipe. */
  toxic?: Area[];
  /** Parterres a faire fleurir en un seul passage. */
  beds?: { id: string; cells: Spot[] }[];
  /** Reflets du joueur. `flip` : axe inverse. Les deux dalles enfoncees ensemble resolvent la salle. */
  twins?: { id: string; zone: Area; x: number; y: number; flip: 'x' | 'y'; mine: Spot; its: Spot }[];
  /** Cloisons que l'on brise en arrivant dessus apres `run` pas en ligne droite. */
  screens?: { x: number; y: number; run: number }[];
  /** Generateurs : un arc part dans `dir`, tourne sur les bobines et barre la route. Il resout l'enigme du recepteur qu'il touche. */
  arcs?: { x: number; y: number; dir: Dir }[];
  coils?: { x: number; y: number; tilt: '/' | '\\' }[];
  sinks?: { x: number; y: number; id: string }[];
  /** Rails magnetiques au-dessus du vide, `dir` vers l'aimant : il attire l'autre couleur et repousse la sienne. */
  lanes?: { x: number; y: number; dir: Dir; length: number; pole: Pole }[];
  /** Portails jumeaux : ils changent la polarite du joueur. */
  portals?: [Spot, Spot][];
  /** Glace, ou l'on glisse jusqu'a un obstacle. */
  ice?: Area[];
  /** Dragons de pierre qu'on oriente : leur souffle fait fondre la glace devant eux, et l'on s'y arrete. */
  dragons?: { x: number; y: number; dirs: Dir[] }[];
  /** Grilles, levees quand l'enigme du meme nom est resolue. */
  gates?: { x: number; y: number; id: string }[];
  /** Salle obscure : seules ces lampes et les abords du joueur sont eclaires. Rayon en pixels. */
  lamps?: { x: number; y: number; r: number }[];
  /** Dalles et objets dessines par src/world/tiles.ts. `solid` : debout, et infranchissable. */
  decor?: { x: number; y: number; tile: string; solid?: boolean }[];
  /** Courants marins : rectangles d'eau infranchissables sans ce nombre de badges. */
  currents?: { x: number; y: number; w: number; h: number; badges: number }[];
  /** Eaux profondes : on plonge vers le rectangle du meme nom, sur une autre map. */
  dives?: Dive[];
  /** Cases des PC, ou l'on range ses Pokemon. */
  pcs?: Spot[];
  /** Fonds marins : tout s'y fait sur le dos d'un Pokemon. */
  sea?: boolean;
}
export type Pole = 'rouge' | 'bleu';
export interface Spot { x: number; y: number }
export interface Area { x: number; y: number; w: number; h: number }
/** `until` : s'arrete quand l'enigme de ce nom est resolue. `sand` : coulee de sable, au lieu d'un courant d'air. */
export interface Wind { x: number; y: number; dir: Dir; length: number; until?: string; sand?: boolean; pole?: Pole }
export const within = (a: Area, x: number, y: number): boolean => x >= a.x && y >= a.y && x < a.x + a.w && y < a.y + a.h;
/** Salle a mecanismes : rien n'en est sauvegarde, on la reprend toujours a l'entree. */
export const isPuzzle = (m: GameMap): boolean => !!(m.boulders || m.winds || m.tide || m.beds || m.twins || m.screens || m.arcs || m.lanes || m.ice);
export interface Dive { id: string; x: number; y: number; w: number; h: number }
/** Ce que sait faire celui qui nage. */
export interface Swim { badges: number; /** Sait remonter les cascades. */ climb?: boolean; /** Deja sur l'eau : passe sous les ponts au lieu de monter dessus. */ afloat?: boolean; /** Protege de la lave. */ suit?: boolean }
export type Move = 'walk' | 'jump' | 'fall' | 'climb';

/** Emprise au sol des modeles, en cases. `building` : numero dans build_model de Platine. */
export interface PropKind {
  name: string; w: number; h: number; offsetY?: number;
  /** Modele de Platine. Absent : bouche de grotte creusee dans la paroi au nord de l'entree. */
  building?: number;
  /** Dessin dresse (voir nature.ts), a la place d'un modele. */
  tile?: string;
  /** Ne brille pas la nuit. */
  dim?: boolean;
  /** Flotte : pose a la surface de l'eau. */
  afloat?: boolean;
  /** Texture de la bouche, si ce n'est pas la roche du biome. */
  texture?: string;
  /** Interieur et colonnes de la porte, depuis la gauche. `arene` : interieur propre a chaque ville (arene-<ville>) ; `donjon` : donjon-<id>. */
  interior?: string; entry?: number[];
  /** Mene au passage du meme nom, sur l'autre map. */
  passage?: boolean;
  /** Mobilier bas : ne cache personne. */
  low?: boolean;
  /** Porte, modele separe : numero puis decalage x, y, z. */
  door?: number[];
  /** Meuble : decalage du modele en unites, pose a plat, accroche au mur, escalier (1 monte, -1 descend), ascenseur, repliques quand on l'examine. */
  shift?: [number, number, number]; flat?: boolean; wall?: boolean; /** Meuble uni : faces assombries selon leur orientation. */ shaded?: boolean; stairs?: 1 | -1; lift?: boolean; say?: string[];
  /** Escalier qu'on prend en marchant dans cette direction (sinon : a droite pour monter, a gauche pour descendre). Dessin pose a plat. */
  way?: Dir; lie?: boolean;
  /** Eclaire autour de lui dans une salle obscure : rayon en pixels. */
  glow?: number;
}

export const DELTA: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };
export const DIRS = Object.keys(DELTA) as Dir[];
const STAIRS = new Set<Terrain | null>(DIRS);
/** Hauteur minimale d'un pont au-dessus de l'eau, en niveaux, pour passer dessous en nageant. Plus bas, c'est un ponton : on monte dessus. */
const BRIDGE_CLEARANCE = 1;

export class World {
  readonly map: GameMap;
  private solid: Uint8Array;
  private kinds: Record<string, PropKind>;
  /** Vides combles par un rocher. */
  readonly filled = new Set<number>();
  /** Etat des mecanismes d'arene, tenu par Puzzle : terrains changes, cases fermees, dessins. */
  readonly over = new Map<number, Terrain>();
  readonly shut = new Set<number>();
  readonly decor = new Map<number, { tile: string; up: boolean }>();
  /** Profondeur de l'eau sous le sol, en unites. */
  drop = 6;
  /** Saison : certains biomes changent d'apparence. Nulle a l'abri. */
  season: Season | null = null;

  constructor(map: GameMap, kinds: Record<string, PropKind>) {
    this.map = map;
    this.kinds = kinds;
    this.solid = new Uint8Array(map.width * map.height);
    const block = (x0: number, y0: number, w: number, h: number) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (this.inside(x, y)) this.solid[y * map.width + x] = 1;
    };
    for (const p of map.props) {
      const k = kinds[p.model];
      if (!k) throw new Error(`Décor inconnu : ${p.model}`);
      if (!k.flat && !p.top) block(p.x, p.y, k.w, k.h);
    }
    map.cover.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] !== '.') { const size = 'b#'.includes(row[x]) ? 1 : 2; block(x, y, size, size); } });
  }

  inside(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.map.width && y < this.map.height; }
  terrain(x: number, y: number): Terrain | null {
    if (!this.inside(x, y)) return null;
    const t = this.over.get(y * this.map.width + x) ?? TERRAINS[this.map.terrain[y][x]] ?? 'ground';
    return t === 'void' && this.filled.has(y * this.map.width + x) ? 'ground' : t;
  }
  level(x: number, y: number): number { return this.inside(x, y) ? parseInt(this.map.heights[y][x], 36) : 0; }
  biome(x: number, y: number): string { return BIOMES[this.map.biomes[y]?.[x]] ?? 'prairie'; }
  /** Biome dont on emprunte les textures. */
  skin(x: number, y: number): string { const b = this.biome(x, y); return this.season && CLIMATE.skins[b]?.[this.season] || b; }
  /** A ciel ouvert : soleil, pluie et saisons. */
  get outdoors(): boolean { return !this.map.exits && !this.map.wild && !this.map.sea; }
  biomeRank(x: number, y: number): number { return RANK.indexOf(this.map.biomes[y]?.[x]); }
  stairs(x: number, y: number): Dir | null { const t = this.terrain(x, y); return STAIRS.has(t) ? t as Dir : null; }

  /** Hauteur affichee au centre de la case, en niveaux. */
  standing(x: number, y: number): number { return this.level(x, y) + (this.stairs(x, y) ? 0.5 : 0); }

  open(x: number, y: number): boolean {
    const t = this.terrain(x, y);
    return t !== null && t !== 'water' && t !== 'lava' && t !== 'void' && !this.solid[y * this.map.width + x] && !this.shut.has(y * this.map.width + x);
  }
  /** Case d'eau libre, ou l'on peut surfer. La lave en fait partie, sauf dans les arenes et au fond de la mer. */
  wet(x: number, y: number): boolean { return (this.terrain(x, y) === 'water' || this.hot(x, y)) && !this.solid[y * this.map.width + x]; }
  /** Lave sur laquelle on peut surfer avec la bonne tenue. */
  hot(x: number, y: number): boolean { return this.terrain(x, y) === 'lava' && !this.map.exits && !this.map.sea; }
  /** Niveau de l'eau d'une case, y compris sous un pont, ou null. */
  water(x: number, y: number): number | null {
    if (this.wet(x, y)) return this.level(x, y);
    if (this.terrain(x, y) !== 'bridge') return null;
    let low: number | null = null;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.terrain(x + dx, y + dy) === 'water') low = Math.min(low ?? 99, this.level(x + dx, y + dy));
    return low;
  }
  /** Celui qui nage est-il encore sur l'eau dans cette case ? */
  afloat(x: number, y: number, before: boolean): boolean { const w = this.water(x, y); return this.wet(x, y) || (before && w !== null && this.level(x, y) - w >= BRIDGE_CLEARANCE); }
  /** Badges exiges par le courant de cette case. */
  current(x: number, y: number): number {
    let n = 0;
    for (const c of this.map.currents ?? []) if (x >= c.x && y >= c.y && x < c.x + c.w && y < c.y + c.h) n = Math.max(n, c.badges);
    return n;
  }
  /** Eau profonde d'une case. */
  dive(x: number, y: number): Dive | undefined { return this.map.dives?.find(d => x >= d.x && y >= d.y && x < d.x + d.w && y < d.y + d.h); }

  /** Pont suspendu au-dessus d'une case. */
  deck(x: number, y: number): Deck | undefined { return this.map.decks?.find(d => x >= d.x && y >= d.y && x < d.x + d.w && y < d.y + d.h); }
  /** En passant de (x, y) a (nx, ny), se retrouve-t-on sur le pont suspendu ? `up` : on y est deja. */
  raised(nx: number, ny: number, x: number, y: number, up: boolean): boolean {
    const d = this.map.decks && this.deck(nx, ny);
    return !!d && (up || (!this.deck(x, y) && this.level(x, y) === d.level && !this.stairs(x, y) && (d.w > d.h ? ny === y : nx === x)));
  }
  /** Hauteur du tablier, en niveaux : il pend un peu au milieu. `t` : place dans la case, de 0 a 1. */
  span(d: Deck, x: number, y: number, t = 0.5): number { const k = d.w > d.h ? (x + t - d.x) / d.w : (y + t - d.y) / d.h; return d.level - 2 * k * (1 - k); }

  /**
   * Deplacement d'une case, ou null s'il est impossible. On peut sauter d'un rebord d'un niveau, jamais le remonter.
   * `busy` : cases occupees par les PNJ du joueur. Les autres joueurs ne bloquent jamais.
   * `swim` : sait surfer. L'eau s'aborde et se quitte de plain-pied ; on descend toujours une cascade, on ne la remonte qu'avec `climb`.
   */
  move(x: number, y: number, dir: Dir, busy: (x: number, y: number) => boolean = () => false, swim?: Swim, up = false): Move | null {
    const [dx, dy] = DELTA[dir], nx = x + dx, ny = y + dy;
    // Sur un pont suspendu, rien de ce qui est en dessous ne compte.
    if (this.raised(nx, ny, x, y, up)) return 'walk';
    if (up) return !busy(nx, ny) && this.open(nx, ny) && !this.stairs(nx, ny) && this.level(nx, ny) === this.deck(x, y)?.level ? 'walk' : null;
    if (busy(nx, ny) || ((this.map.sea || this.wet(nx, ny)) && this.current(nx, ny) > (swim?.badges ?? 0))) return null;
    if (this.hot(nx, ny) && !swim?.suit) return null;
    if (swim && this.afloat(x, y, !!swim.afloat)) {
      const from = this.water(x, y)!, to = this.water(nx, ny);
      if (to === null) return this.wet(x, y) && this.open(nx, ny) && this.edge(nx, ny, OPPOSITE[dir]) === from ? 'walk' : null;
      return to === from ? 'walk' : to < from ? 'fall' : swim.climb ? 'climb' : null;
    }
    // D'un ponton au niveau de l'eau, on repart a la nage ; d'un pont plus haut, jamais.
    if (swim && this.wet(nx, ny)) return this.edge(x, y, dir) === this.level(nx, ny) ? 'walk' : null;
    if (!this.open(nx, ny)) return null;
    const drop = this.edge(x, y, dir) - this.edge(nx, ny, OPPOSITE[dir]);
    if (drop === 0) return 'walk';
    return drop === 1 && !this.stairs(x, y) && !this.stairs(nx, ny) ? 'jump' : null;
  }

  /** Niveau du bord de la case dans une direction. Lateralement, un escalier ne communique qu'avec son jumeau. */
  private edge(x: number, y: number, dir: Dir): number {
    const l = this.level(x, y), s = this.stairs(x, y);
    if (!s) return l;
    return dir === s ? l + 1 : dir === OPPOSITE[s] ? l : l + 0.5;
  }

  /** Batiment sur une case. */
  propAt(x: number, y: number): Prop | null {
    return this.map.props.find(q => { const k = this.kinds[q.model]; return !k.flat && !q.top && x >= q.x && y >= q.y && x < q.x + k.w && y < q.y + k.h; }) ?? null;
  }

  area(x: number, y: number): string { return this.map.areaNames[this.map.areas[y]?.[x]] ?? this.map.name; }
}

/** Case libre la plus proche, reliee au reste de la map : quand un batiment a ete pose la ou le joueur s'etait arrete. */
export function nearest(w: World, x: number, y: number, badges: number, far = 15): { x: number; y: number } | null {
  const s = w.map.spawns[0], ok = reachable(w, s.x, s.y, undefined, false, { badges, climb: true });
  let best: { x: number; y: number } | null = null, d = far * far + 1;
  for (let b = y - far; b <= y + far; b++) for (let a = x - far; a <= x + far; a++) {
    const n = (a - x) ** 2 + (b - y) ** 2;
    if (n < d && w.inside(a, b) && ok[b * w.map.width + a] && w.open(a, b)) { d = n; best = { x: a, y: b }; }
  }
  return best;
}

/**
 * Cases accessibles depuis un point, sauts compris : sert a verifier qu'une map est jouable.
 * `back` : a l'inverse, cases d'ou l'on peut rejoindre ce point.
 */
export function reachable(w: World, x: number, y: number, busy?: (x: number, y: number) => boolean, back = false, swim?: Swim): Uint8Array {
  // Trois etages par case : au sol, sur l'eau (meme sous un pont), sur un pont suspendu.
  const W = w.map.width, N = W * w.map.height, seen = new Uint8Array(N * 3), todo = [y * W + x + (swim && w.wet(x, y) ? N : 0)];
  const steps = swim ? { on: { ...swim, afloat: true }, off: { ...swim, afloat: false } } : null;
  const go = (ax: number, ay: number, layer: number, dir: Dir) => w.move(ax, ay, dir, busy, steps ? layer === 1 ? steps.on : steps.off : undefined, layer === 2);
  const layerOf = (ax: number, ay: number, from: number, bx: number, by: number) => w.raised(bx, by, ax, ay, from === 2) ? 2 : steps && w.afloat(bx, by, from === 1) ? 1 : 0;
  seen[todo[0]] = 1;
  for (let s = todo.pop(); s !== undefined; s = todo.pop()) {
    const c = s % N, layer = (s / N) | 0, cx = c % W, cy = (c / W) | 0;
    for (const dir of DIRS) {
      const [dx, dy] = DELTA[dir], nx = back ? cx - dx : cx + dx, ny = back ? cy - dy : cy + dy, n = ny * W + nx;
      if (!w.inside(nx, ny)) continue;
      if (!back) {
        const to = n + layerOf(cx, cy, layer, nx, ny) * N;
        if (!seen[to] && go(cx, cy, layer, dir)) { seen[to] = 1; todo.push(to); }
      } else for (const was of [0, 1, 2]) {
        const from = n + was * N;
        if (seen[from] || (was === 2 ? !w.deck(nx, ny) : was ? !steps || w.water(nx, ny) === null : !w.open(nx, ny)) || layerOf(nx, ny, was, cx, cy) !== layer || !go(nx, ny, was, dir)) continue;
        seen[from] = 1; todo.push(from);
      }
    }
  }
  return seen.slice(0, N).map((v, i) => v || seen[N + i] || seen[N * 2 + i]);
}

export function validateMap(map: GameMap, kinds: Record<string, PropKind>): string[] {
  const errors: string[] = [];
  const layers = { terrain: map.terrain, heights: map.heights, biomes: map.biomes, cover: map.cover, areas: map.areas };
  for (const [key, rows] of Object.entries(layers)) {
    if (rows.length !== map.height) errors.push(`${key} : ${rows.length} rangées au lieu de ${map.height}`);
    rows.forEach((r, y) => { if (r.length !== map.width) errors.push(`${key}, rangée ${y} : ${r.length} cases au lieu de ${map.width}`); });
  }
  if (errors.length) return errors;
  map.terrain.forEach((r, y) => [...r].forEach((c, x) => { if (!TERRAINS[c]) errors.push(`terrain « ${c} » inconnu en ${x},${y}`); }));
  map.biomes.forEach((r, y) => [...r].forEach((c, x) => { if (!BIOMES[c]) errors.push(`biome « ${c} » inconnu en ${x},${y}`); }));
  const unknown = map.props.filter(p => !kinds[p.model]);
  if (unknown.length) return [...errors, ...unknown.map(p => `décor inconnu : ${p.model}`)];
  const w = new World(map, kinds);
  for (const s of map.spawns) if (!w.open(s.x, s.y)) errors.push(`départ ${s.id} sur une case bloquée`);
  for (const d of map.decks ?? []) for (const [a, b] of d.w > d.h ? [[d.x - 1, d.y], [d.x + d.w, d.y]] : [[d.x, d.y - 1], [d.x, d.y + d.h]]) if (!w.open(a, b) || w.level(a, b) !== d.level) errors.push(`pont suspendu ${d.x},${d.y} : pas de rebord au niveau ${d.level} en ${a},${b}`);
  if (errors.length) return errors;
  const reach = map.spawns.map(s => reachable(w, s.x, s.y)), swum = map.spawns.map(s => reachable(w, s.x, s.y, undefined, false, { badges: 99, climb: true, suit: true }));
  map.spawns.forEach((s, k) => {
    const back = reachable(w, s.x, s.y, undefined, true), traps = reach[k].reduce((n, v, i) => n + (v && !back[i] ? 1 : 0), 0);
    if (traps) errors.push(`depuis ${s.id} : ${traps} cases sans retour possible après un saut`);
  });
  for (const n of map.npcs)
    if (!swum.some(r => Object.values(DELTA).some(([dx, dy]) => r[(n.y + dy) * map.width + n.x + dx]))) errors.push(`PNJ ${n.id} inaccessible`);
  return errors;
}
