/**
 * Personnages dessines par le jeu a partir de choix simples (coupe, vetements, couleurs) : voir content/characters.json.
 * Aucune image importee : chaque vetement est un petit dessin en lettres, et le contour et les ombres sont calcules.
 * Le resultat suit le format des personnages du pack : 16 poses de 32x32, haut, bas, gauche, droite.
 */

/** Choix a faire pour un personnage, avec les noms affiches dans l'editeur. L'ordre est celui de la page. */
export const PARTS = {
  body: { label: 'Silhouette', group: 'Corps', of: { homme: 'Homme', femme: 'Femme', costaud: 'Costaud' } },
  size: { label: 'Taille', group: 'Corps', of: { petit: 'Petite', normal: 'Moyenne', grand: 'Grande' } },
  eyes: { label: 'Regard', group: 'Corps', of: { normal: 'Normal', vif: 'Vif', doux: 'Doux, avec cils', dur: 'Dur', fatigue: 'Fatigué', ferme: 'Yeux fermés' } },
  mark: { label: 'Signe', group: 'Corps', of: { aucun: 'Aucun', joues: 'Joues roses', rousseur: 'Taches de rousseur', balafre: 'Cicatrice', suie: 'Trace de suie' } },
  beard: { label: 'Barbe', group: 'Corps', of: { aucune: 'Aucune', moustache: 'Moustache', bouc: 'Bouc', courte: 'Barbe courte', longue: 'Barbe longue' } },
  hair: { label: 'Coupe', group: 'Cheveux', of: { chauve: 'Chauve', rase: 'Rasée', court: 'Courte', meche: 'Grande mèche', balayee: 'Mèche balayée', raie: 'Raie au milieu', frange: 'Frange droite', plaque: 'Plaqués en arrière', heriss: 'Hérissée', crete: 'Crête', boucles: 'Bouclée', afro: 'Afro', sauvage: 'En bataille' } },
  back: { label: 'Longueur', group: 'Cheveux', of: { court: 'Nuque courte', carre: 'Carré', long: 'Longs', tres: 'Très longs', queue: 'Queue-de-cheval', couettes: 'Couettes', tresse: 'Tresse', chignon: 'Chignon', macarons: 'Deux chignons' } },
  top: { label: 'Haut', group: 'Vêtements', of: { tshirt: 'T-shirt', debardeur: 'Débardeur', chemise: 'Chemise', pull: 'Pull', sweat: 'Sweat à capuche', blouson: 'Blouson fermé', veste: 'Veste ouverte', costume: 'Costume', uniforme: 'Uniforme', combi: 'Combinaison', manteau: 'Long manteau', blouse: 'Blouse ouverte', robe: 'Robe' } },
  bottom: { label: 'Bas', group: 'Vêtements', of: { pantalon: 'Pantalon', large: 'Pantalon large', short: 'Short', jupe: 'Jupe', longue: 'Jupe longue', collant: 'Jupe et collants' } },
  shoes: { label: 'Chaussures', group: 'Vêtements', of: { souliers: 'Souliers', baskets: 'Baskets', bottes: 'Bottes', palmes: 'Palmes' } },
  gloves: { label: 'Gants', group: 'Vêtements', of: { aucun: 'Aucun', gants: 'Gants', longs: 'Gants longs' } },
  shoulders: { label: 'Épaules', group: 'Vêtements', of: { rien: 'Rien', galons: 'Galons', epaulettes: 'Épaulettes', fourrure: 'Col de fourrure', brassard: 'Brassard' } },
  badge: { label: 'Insigne', group: 'Vêtements', of: { aucun: 'Aucun', atome: 'Atome', eclair: 'Éclair', bande: 'Bande en travers', ceinture: 'Ceinture', sac: 'Sac à dos', bouteille: 'Bouteille de plongée' } },
  cape: { label: 'Cape', group: 'Vêtements', of: { aucune: 'Aucune', courte: 'Courte', longue: 'Longue' } },
  hat: { label: 'Sur la tête', group: 'Accessoires', of: { rien: 'Rien', casquette: 'Casquette', bonnet: 'Bonnet', beret: 'Béret', kepi: 'Képi', casque: 'Casque de chantier', capuche: 'Capuche', chapeau: 'Chapeau', paille: 'Grand chapeau', bandeau: 'Bandeau', lunettes: 'Lunettes relevées', ecouteurs: 'Casque audio', noeud: 'Nœud', fleur: 'Fleur', cagoule: 'Cagoule de plongée' } },
  face: { label: 'Sur le visage', group: 'Accessoires', of: { rien: 'Rien', lunettes: 'Lunettes', noires: 'Lunettes noires', visiere: 'Visière', masque: 'Masque filtrant', cache: 'Cache-œil', bouche: 'Foulard remonté', plongee: 'Masque de plongée' } },
  neck: { label: 'Au cou', group: 'Accessoires', of: { rien: 'Rien', cravate: 'Cravate', echarpe: 'Écharpe', foulard: 'Foulard', collier: 'Collier', papillon: 'Nœud papillon' } },
} as const;
/** Couleurs, avec les propositions de l'editeur et du tirage au sort. */
const HAIRS = ['#2b2730', '#4a3528', '#7a4a2a', '#a8672f', '#d9a441', '#f0d58a', '#e8e4da', '#9a9aa6', '#b23b2e', '#e0672f', '#d96a9c', '#7c4fa8', '#3c5fb0', '#3f9fb5', '#4f9a5a'];
const CLOTHES = ['#2c2f38', '#4a4f5c', '#8b909c', '#f2efe6', '#c9b28a', '#7b5336', '#a83232', '#e2622b', '#f0b429', '#6b9a3a', '#2f6f4f', '#2f8f9d', '#3a66b0', '#2b3a67', '#6f4a9c', '#d06a94'];
export const COLORS = {
  skin: { label: 'Peau', group: 'Corps', of: ['#ffe3cc', '#ffd6b5', '#f2bd94', '#d99a6c', '#b0744a', '#8a5636', '#633c28'] },
  iris: { label: 'Yeux', group: 'Corps', of: ['#2b2730', '#5a3a24', '#2f6f4f', '#3a66b0', '#3f9fb5', '#7c4fa8', '#a83232', '#b8862b'] },
  hair1: { label: 'Cheveux', group: 'Cheveux', of: HAIRS },
  hair2: { label: 'Mèches et pointes', group: 'Cheveux', of: HAIRS },
  top1: { label: 'Haut', group: 'Vêtements', of: CLOTHES },
  top2: { label: 'Haut, détails', group: 'Vêtements', of: CLOTHES },
  bottom1: { label: 'Bas', group: 'Vêtements', of: CLOTHES },
  shoes1: { label: 'Chaussures', group: 'Vêtements', of: CLOTHES },
  gloves1: { label: 'Gants', group: 'Vêtements', of: CLOTHES },
  badge1: { label: 'Insigne et épaules', group: 'Vêtements', of: CLOTHES },
  cape1: { label: 'Cape', group: 'Vêtements', of: CLOTHES },
  hat1: { label: 'Coiffe', group: 'Accessoires', of: CLOTHES },
  hat2: { label: 'Coiffe, détails', group: 'Accessoires', of: CLOTHES },
  face1: { label: 'Visage', group: 'Accessoires', of: CLOTHES },
  neck1: { label: 'Cou', group: 'Accessoires', of: CLOTHES },
} as const;

type Parts = typeof PARTS;
export type Part = keyof Parts;
export type Colour = keyof typeof COLORS;
export type Look = { [K in Part]: keyof Parts[K]['of'] } & { [K in Colour]: string };
export interface Character { name: string; look: Partial<Look> }

export const PLAIN: Look = {
  body: 'homme', size: 'normal', eyes: 'normal', mark: 'aucun', beard: 'aucune', hair: 'court', back: 'court', top: 'tshirt', bottom: 'pantalon', shoes: 'souliers', gloves: 'aucun', shoulders: 'rien', badge: 'aucun', cape: 'aucune', hat: 'rien', face: 'rien', neck: 'rien',
  skin: '#ffd6b5', iris: '#2b2730', hair1: '#7a4a2a', hair2: '#7a4a2a', top1: '#3a66b0', top2: '#f2efe6', bottom1: '#4a4f5c', shoes1: '#2c2f38', gloves1: '#2c2f38', badge1: '#f0b429', cape1: '#a83232', hat1: '#a83232', hat2: '#f2efe6', face1: '#2c2f38', neck1: '#a83232',
};

/** Choix qui n'existent pas, pour les tests et l'editeur. */
export function faults(look: Partial<Look>): string[] {
  return Object.entries(look).flatMap(([k, v]) => k in PARTS ? (v as string) in PARTS[k as Part].of ? [] : [`${k} : ${v}`] : k in COLORS ? /^#[0-9a-f]{6}$/.test(v as string) ? [] : [`${k} : ${v}`] : [k]);
}

/** Tirage au sort. Les choix de `keep` ne bougent pas. Les accessoires restent rares et les couleurs s'accordent. */
export function shuffle(from: Look, keep: ReadonlySet<string> = new Set(), random: () => number = Math.random): Look {
  const any = <T>(a: readonly T[]): T => a[Math.floor(random() * a.length)], out: Record<string, string> = { ...from };
  /** Chance de ne rien porter : le premier choix de la liste. */
  const bare: Partial<Record<Part, number>> = { mark: 0.75, gloves: 0.75, shoulders: 0.8, badge: 0.75, cape: 0.93, hat: 0.6, face: 0.72, neck: 0.65, beard: 0.6, size: 0 };
  for (const k of Object.keys(PARTS) as Part[]) if (!keep.has(k)) {
    const ids = Object.keys(PARTS[k].of);
    out[k] = random() < (bare[k] ?? 0) ? ids[0] : any(ids);
  }
  if (!keep.has('beard') && out.body === 'femme') out.beard = 'aucune';
  if (!keep.has('bottom') && out.body !== 'femme' && ['jupe', 'longue', 'collant'].includes(out.bottom)) out.bottom = 'pantalon';
  if (!keep.has('top') && out.body !== 'femme' && out.top === 'robe') out.top = 'chemise';
  if (!keep.has('hair') && out.hair === 'chauve' && random() < 0.7) out.hair = 'court';
  for (const [k, gear, plain] of [['shoes', 'palmes', 'baskets'], ['badge', 'bouteille', 'sac'], ['face', 'plongee', 'lunettes'], ['hat', 'cagoule', 'bonnet']] as const) if (!keep.has(k) && out[k] === gear) out[k] = plain;
  for (const k of Object.keys(COLORS) as Colour[]) if (!keep.has(k)) out[k] = any(COLORS[k].of);
  // Une tenue se lit mieux avec deux couleurs qu'avec huit.
  if (!keep.has('hair2') && random() < 0.75) out.hair2 = out.hair1;
  const accent = out.top2;
  for (const k of ['gloves1', 'neck1', 'badge1', 'hat2'] as const) if (!keep.has(k) && random() < 0.6) out[k] = accent;
  for (const k of ['hat1', 'cape1'] as const) if (!keep.has(k) && random() < 0.6) out[k] = out.top1;
  return out as Look;
}

// --- Couleurs ---

/** Clair, base, sombre, trait. */
export type Ink = readonly [number, number, number, number];
const rgb = (c: string): [number, number, number] => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) as [number, number, number];
const pack = (c: number[]): number => c.reduce((n, v) => n * 256 + Math.max(0, Math.min(255, Math.round(v))), 0);
const mix = (a: number[], b: number[], t: number): number[] => a.map((v, i) => v + (b[i] - v) * t);
const NIGHT = [28, 22, 48], SUN = [255, 246, 214];
export function ink(c: string): Ink {
  const base = rgb(c), glow = (base[0] * 3 + base[1] * 6 + base[2]) / 2550;
  // Un vetement noir garde un reflet, un vetement blanc garde une ombre.
  return [pack(mix(base, SUN, glow < 0.25 ? 0.2 : 0.34)), pack(base), pack(mix(base, NIGHT, glow > 0.8 ? 0.26 : 0.36)), pack(mix(base, NIGHT, glow > 0.8 ? 0.6 : 0.72))];
}
export const WHITE: Ink = [0xffffff, 0xf4f4fa, 0xc9cbe0, 0x6a6c86], LINE = 0x17131f;

// --- Dessin ---

const SIZE = 32, EMPTY = -1;
type View = 'up' | 'down' | 'side';

/** Une pose en cours de dessin. */
class Cel {
  readonly px = new Int32Array(SIZE * SIZE).fill(EMPTY);
  /** Decalage de tout ce qui suit. */
  dy = 0;
  /** Retourne autour du milieu du corps, pour l'autre pas. */
  flip = false;
  dot(x: number, y: number, c: number): void {
    const X = this.flip ? 30 - x : x, Y = y + this.dy;
    if (X >= 0 && Y >= 0 && X < SIZE && Y < SIZE) this.px[Y * SIZE + X] = c;
  }
  /** Bande de x0 a x1, bords compris. */
  row(y: number, x0: number, x1: number, c: number): void { for (let x = x0; x <= x1; x++) this.dot(x, y, c); }
  box(x0: number, y0: number, x1: number, y1: number, c: number): void { for (let y = y0; y <= y1; y++) this.row(y, x0, x1, c); }
  /** Dessin en lettres : 1 a 4 du clair au trait, a a d de meme dans la seconde couleur, # noir. */
  art(x: number, y: number, rows: readonly string[], one: Ink, two: Ink = one): void {
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = r[i], a = '1234'.indexOf(c), b = 'abcd'.indexOf(c); if (a >= 0) this.dot(x + i, y + j, one[a]); else if (b >= 0) this.dot(x + i, y + j, two[b]); else if (c === '#') this.dot(x + i, y + j, LINE); } });
  }
  /** Moitie gauche seulement, colonne du milieu (x = 15) comprise. */
  sym(y: number, rows: readonly string[], one: Ink, two: Ink = one): void { this.art(16 - rows[0].length, y, rows.map(r => r + [...r].reverse().join('').slice(1)), one, two); }
  /** Contour sombre, teinte par ce qu'il borde. */
  outline(): void {
    const from = this.px.slice(), at = (x: number, y: number) => x < 0 || y < 0 || x >= SIZE || y >= SIZE ? EMPTY : from[y * SIZE + x];
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      if (at(x, y) !== EMPTY) continue;
      const near = [at(x, y + 1), at(x, y - 1), at(x - 1, y), at(x + 1, y)].find(c => c !== EMPTY);
      if (near === undefined) continue;
      this.px[y * SIZE + x] = pack(mix([near >> 16, near >> 8 & 255, near & 255].map(v => v * 0.3), [20, 14, 28], 0.6));
    }
  }
}

// --- Cheveux : x = 9 a 21 de face et de dos (moitie gauche), x = 10 a 22 de profil. Premiere ligne a y = 6. ---

const CAP = ['...2222', '..22111', '.221111', '.221112', '2221122', '2222222', '2222222', '3222222'];
const CAP_SIDE = ['....222222...', '..2221111222.', '.222111111222', '.222111211223', '2222211222223', '2222222222223', '2222222222233', '2222222222333'];
const CAP_BACK = ['...2222', '..22111', '.221111', '.221122', '2221122', '2222222', '2222222', '3222222', '3322222', '3332232', '3333333', '3333333', '.333333'];

/** Haut de la coiffure : bombe, puis frange a partir de y = 14. `down` et `left` couvrent tout ; sinon la coiffe ordinaire sert de bombe. */
interface Cut { down?: readonly string[]; left?: readonly string[]; up?: readonly string[]; at?: number; fringe: readonly string[]; side: readonly string[] }
const CUTS: Record<Exclude<Look['hair'], 'chauve'>, Cut> = {
  rase: { down: ['', '...3333333...', '..333333333..', '.33333333333.', '.33333333333.', '3333333333333', '3333333333333', '333.......333'], left: ['', '....333333...', '..3333333333.', '.333333333333', '.333333333333', '..33333333333', '....333333333', '.....33333333'], up: ['', '...3333333...', '..333333333..', '.33333333333.', '.33333333333.', '3333333333333', '3333333333333', '3333333333333', '3333333333333', '3333333333333', '.33333333333.'], fringe: ['3...........3', '3...........3'], side: ['......3333333', '......3..333.', '.........333.'] },
  court: { fringe: ['2222222222222', '3232232232323', '3.3..3..3..33'], side: ['2222222222233', '3232222222233', '.3..32..22333', '........2333.', '.........33..'] },
  meche: { fringe: ['2222222222222', '2222222222233', '222222233..33', '3222223.....3', '.32223.......', '..33.........'], side: ['2222222222233', '2222222222333', '.32..22223333', '.....32..333.', '.....3...33..'] },
  balayee: { fringe: ['2222222222333', '222223.....33', '223........23', '23..........3', '3............'], side: ['2222222222233', '3322222222333', '....322223333', '.....32..333.', '.....3...33..'] },
  raie: { fringe: ['2222234322222', '222233.332222', '22233...33222', '223.......322', '23.........32', '3...........3'], side: ['2222222222223', '3222222222223', '.322222222233', '..3222222233.', '...32..22333.', '....3...333..'] },
  frange: { fringe: ['2222222222222', '3232323232323', '33.........33', '3...........3'], side: ['2222222222233', '3232222222333', '....322223333', '....32..3333.', '.....3...33..'] },
  plaque: { fringe: ['2232222222322', '33.........33', '3...........3'], side: ['..32222222223', '....322222223', '.....32222233', '......3.2233.', '........333..'] },
  heriss: { at: 5, down: ['..2..2...2..2', '.222.22.222.2', '2222222222222', '2222211122222', '2221111112222', '2221121112222', '2222122222222', '2222222222222', '3222222222223'], left: ['..2..2..2..2.', '2222.22.222.2', '2222222222222', '2222211122222', '2221111112222', '2221121112223', '2222122222223', '2222222222233', '2222222222333'], up: ['..2..2...2..2', '.222.22.222.2', '2222222222222', '2222211122222', '2221111112222', '2221121112222', '2222122222222', '2222222222222', '3222222222223', '3322222222233', '3332232223333', '3333333333333', '3333333333333', '.333.333.333.'], fringe: ['2232222322322', '3.32.3.3.2323', '3..3......3.3'], side: ['2322222222233', '.3.3222223333', '....32..33333', '....3...3333.', '.........3.3.'] },
  crete: { at: 3, down: ['.....222.....', '....22122....', '....21112....', '....21112....', '..3.22122.3..', '.33.22122.33.', '333.22222.333', '333.22222.333', '333.32223.333', '333..323..333'], left: ['....222222...', '..2221111222.', '..22111111222', '..22111111222', '..2222222222.', '....33322222.', '...3333333322', '...3333333332', '....33333333.', '....333333333'], up: ['.....222.....', '....22122....', '....21112....', '....21112....', '..3.22122.3..', '.33.22122.33.', '333.22222.333', '333.22222.333', '333.32223.333', '333..323..333', '333..222..333', '333..222..333', '333..323..333', '.33..323..33.', '..3...3...3..'], fringe: ['33....3....33', '3...........3'], side: ['......3333333', '......3..333.', '.........333.'] },
  boucles: { at: 5, down: ['....22.222.22..', '..221122112222.', '.2211221122112.', '.2112222112222.', '222221122221122', '221122112211222', '222112222221123', '322222112222223', '332232222322233'], left: ['....22.222.22..', '..221122112222.', '.2211221122112.', '.2112222112222.', '222221122221122', '221122112211222', '222112222221123', '322222112222223', '332232222322233'], up: ['....22.222.22..', '..221122112222.', '.2211221122112.', '.2112222112222.', '222221122221122', '221122112211222', '222112222221123', '322222112222223', '322221122221133', '332222222222333', '333223322332333', '333332233223333', '.33333333333333', '..33..333..33..'], fringe: ['223223222322322', '232.32.23.23232', '33...........33'], side: ['.23222322232233', '..32.2322322333', '......32.233333', '.........3.333.'] },
  afro: { at: 3, down: ['.....2222222.....', '...22211111222...', '..2221111111222..', '.222111111111222.', '.221111211111122.', '22221111111211222', '22221121111112222', '22222111122122222', '32222222222222223', '33222222222222233', '33322222222222333'], left: ['.....2222222.....', '...22211111222...', '..2221111111222..', '.222111111111222.', '.221111211111122.', '22221111111211222', '22221121111112222', '22222111122122222', '32222222222222223', '33222222222222233', '33322222222222333'], up: ['.....2222222.....', '...22211111222...', '..2221111111222..', '.222111111111222.', '.221111211111122.', '22221111111211222', '22221121111112222', '22222111122122222', '32222222222222223', '33222222222222233', '33322222222222333', '33332222222223333', '.333333322333333.', '.333333333333333.', '..3333333333333..'], fringe: ['33323222222232333', '333...........333', '333...........333', '.3.............3.'], side: ['.3222222222222333', '....3222222223333', '.....322222333333', '.......3333333333', '.........333333..'] },
  sauvage: { at: 4, down: ['...22..22..2.', '.2222.2222.22', '2222222222222', '.222221111222', '2222111111122', '.222112111222', '2222212222222', '.222222222222', '2222222222222', '.322222222222'], left: ['...22..22..2.', '.2222.2222.22', '2222222222222', '.222221111222', '2222111111122', '.222112111222', '2222212222222', '.222222222222', '2222222222222', '.322222222222'], up: ['...22..22..2.', '.2222.2222.22', '2222222222222', '.222221111222', '2222111111122', '.222112111222', '2222212222222', '.222222222222', '2222222222222', '3222222222223', '3322222222233', '3332232223333', '3333333333333', '3333333333333', '.3.33.33.3.33'], fringe: ['2222222222222', '2322322232232', '232.32.23.233', '33...3.....33', '3...........3'], side: ['2222222222233', '2322222222333', '.32.322223333', '....3222.3333', '....3..33333.', '.......3.33.3'] },
};

// --- Pieces du corps ---

const ROOMY: Record<Look['body'], number> = { homme: 0, femme: 1, costaud: -1 };
const LIFT: Record<Look['size'], number> = { petit: 1, normal: 0, grand: -1 };
const LONG = new Set<Look['top']>(['manteau', 'blouse']);
const COVERS = new Set<Look['hat']>(['casquette', 'bonnet', 'beret', 'kepi', 'casque', 'capuche', 'chapeau', 'paille']);

export interface Inks { [k: string]: Ink }

/** Jambes, de face ou de dos. `y` : ligne des hanches. */
function legs(c: Cel, l: Look, k: Inks, step: boolean, up: number): void {
  const w = ROOMY[l.body], x0 = 11 + w, x1 = 19 - w, y = 24 + up - (step ? 1 : 0), skirt = l.top === 'robe' || l.bottom === 'jupe' || l.bottom === 'longue' || l.bottom === 'collant';
  const cloth = l.top === 'robe' ? k.top : l.top === 'combi' ? k.top : k.bottom, leg = l.top === 'robe' || l.bottom === 'jupe' || l.bottom === 'short' ? k.skin : l.bottom === 'collant' ? k.dark : cloth, long = l.bottom === 'longue' && l.top !== 'robe';
  const boots = l.shoes === 'bottes', foot = (a: number, b: number, at: number, dark = false) => {
    c.row(at, a, b, k.shoes[dark ? 2 : 1]);
    if (l.shoes === 'baskets') c.row(at, a, b, dark ? WHITE[2] : WHITE[1]), c.row(at - 1, a, b, k.shoes[dark ? 2 : 1]);
    if (boots) c.row(at - 1, a, b, k.shoes[dark ? 2 : 1]), c.row(at - 1, a + 1, a + 1, k.shoes[dark ? 1 : 0]);
    if (l.shoes === 'palmes') { c.row(at, a - 1, b + 1, k.shoes[dark ? 2 : 1]); c.row(at + 1, a - 1, b + 1, k.shoes[dark ? 3 : 2]); c.dot(a, at, k.shoes[0]); }
  };
  const fat = l.bottom === 'large' && !skirt ? 1 : 0;
  c.box(x0, y, x1, 25, cloth[1]);
  if (!step) {
    for (const [a, b] of [[x0 - fat, 14], [16, x1 + fat]]) { c.box(a, 26, b, 27, leg[1]); foot(a + fat, b - fat, 27); }
    c.dot(15, 25, cloth[2]);
    c.row(26, 15, 15, skirt ? EMPTY : cloth[3]);
    c.dot(15, 26, LINE); c.dot(15, 27, LINE);
  } else {
    // Jambe levee derriere, jambe posee devant.
    c.box(x0, 25, 14, 25, leg[2]);
    foot(x0, 14, 26, true);
    c.box(15, 25, x1 + fat, 27, leg[1]);
    c.dot(15, 26, LINE);
    foot(16, x1, 28);
  }
  if (skirt) {
    const end = long ? (step ? 27 : 26) : 25;
    for (let j = y; j <= end; j++) { const o = Math.min(2, Math.max(0, j - y)) + (long ? 0 : 0); c.row(j, x0 - Math.min(1, o), x1 + Math.min(1, o), cloth[j === end ? 2 : 1]); }
    c.dot(13, end - 1, cloth[2]); c.dot(17, end - 1, cloth[2]); c.dot(15, end, cloth[2]);
  } else if (l.bottom === 'short' && l.top !== 'combi') c.row(25, x0, x1, cloth[2]);
}

function legsSide(c: Cel, l: Look, k: Inks, pose: number, up: number): void {
  const thin = l.body === 'femme' ? 1 : 0, y = 24 + up, skirt = l.top === 'robe' || l.bottom === 'jupe' || l.bottom === 'longue' || l.bottom === 'collant', long = l.bottom === 'longue' && l.top !== 'robe';
  const cloth = l.top === 'robe' || l.top === 'combi' ? k.top : k.bottom, leg = l.top === 'robe' || l.bottom === 'jupe' || l.bottom === 'short' ? k.skin : l.bottom === 'collant' ? k.dark : cloth, boots = l.shoes === 'bottes';
  const foot = (a: number, b: number, at: number, dark = false) => {
    if (boots) c.row(at - 1, a + 1, b, k.shoes[dark ? 2 : 1]);
    c.row(at, a, b, l.shoes === 'baskets' ? WHITE[dark ? 2 : 1] : k.shoes[dark ? 2 : 1]);
    if (l.shoes === 'baskets') c.row(at - 1, a + 1, b, k.shoes[dark ? 2 : 1]);
    if (l.shoes === 'palmes') { c.row(at, a - 3, b, k.shoes[dark ? 2 : 1]); c.row(at - 1, a - 1, a, k.shoes[dark ? 2 : 1]); c.dot(a - 3, at, k.shoes[dark ? 3 : 2]); }
  };
  c.box(13, y - 1, 18 - thin, 25, cloth[1]);
  if (!pose) {
    c.box(14, 25, 17, 26, leg[1]); c.dot(17, 26, leg[2]);
    foot(13, 17, 27);
  } else {
    // Un pas : la jambe du fond est plus sombre, et change d'un pas a l'autre.
    const front = pose === 1, a = leg[front ? 1 : 2], b = leg[front ? 2 : 1];
    c.box(16, 25, 18, 25, b); c.box(17, 26, 19, 26, b); foot(17, 20, 27, front);
    c.box(12, 25, 15, 25, a); c.box(11, 26, 13, 26, a); foot(9, 12, 27, !front);
  }
  if (skirt) {
    const end = long ? 26 : 25;
    for (let j = y; j <= end; j++) c.row(j, 12 - (j > y ? 1 : 0) + (pose ? 0 : 0), 18 - thin + (j > y ? 1 : 0), cloth[j === end ? 2 : 1]);
    c.dot(15, end - 1, cloth[2]);
  } else if (l.bottom === 'short' && l.top !== 'combi') c.row(25, pose ? 12 : 14, 17, cloth[2]);
}

const SLEEVELESS = new Set<Look['top']>(['debardeur', 'robe']), SHORT = new Set<Look['top']>(['tshirt']);

/** Bras gauche a l'ecran. `swing` : -1 recule et leve, 1 avance devant le corps, 0 au repos. */
function arm(c: Cel, l: Look, k: Inks, swing: number): void {
  const w = ROOMY[l.body], s = SLEEVELESS.has(l.top) ? k.skin : k.top, cuff = SLEEVELESS.has(l.top) || SHORT.has(l.top) ? k.skin : k.top, hand = l.gloves === 'aucun' ? k.skin : k.gloves, fore = l.gloves === 'longs' ? k.gloves : cuff;
  c.dot(10 + w, 20, s[1]);
  c.dot(9 + w, 21, s[0]); c.dot(10 + w, 21, s[1]); c.dot(11 + w, 21, s[3]);
  if (swing > 0) {
    c.dot(9 + w, 22, fore[1]); c.dot(10 + w, 22, fore[1]); c.dot(11 + w, 22, fore[2]);
    c.dot(10 + w, 23, hand[1]); c.dot(11 + w, 23, hand[1]); c.dot(12 + w, 23, hand[2]); c.dot(12 + w, 22, s[3]);
  } else if (swing < 0) {
    c.dot(8 + w, 21, fore[1]); c.dot(8 + w, 22, hand[1]); c.dot(9 + w, 22, fore[2]); c.dot(7 + w, 22, hand[1]); c.dot(8 + w, 23, hand[2]);
  } else {
    c.dot(8 + w, 22, fore[1]); c.dot(9 + w, 22, fore[1]); c.dot(10 + w, 22, fore[2]); c.dot(11 + w, 22, s[3]);
    c.dot(8 + w, 23, hand[1]); c.dot(9 + w, 23, hand[1]); c.dot(8 + w, 24, hand[2]); c.dot(9 + w, 24, hand[2]);
  }
  if (l.shoulders === 'epaulettes') { c.row(20, 9 + w, 11 + w, k.badge[0]); c.row(21, 8 + w, 9 + w, k.badge[1]); }
  if (l.shoulders === 'galons') { c.row(20, 10 + w, 11 + w, k.badge[0]); }
  if (l.shoulders === 'brassard' && !c.flip === swing >= 0) { c.row(21, 9 + w, 10 + w, k.badge[0]); if (!swing) c.row(22, 9 + w, 10 + w, k.badge[1]); }
}

/** Buste de face ou de dos, sans les bras. */
function torso(c: Cel, l: Look, k: Inks, back: boolean): void {
  const w = Math.max(0, ROOMY[l.body]), x0 = 12 - (l.body === 'costaud' ? 1 : 0), x1 = 30 - x0, t = k.top, u = k.trim;
  c.row(20, 11 + w, 19 - w, t[1]);
  c.box(x0, 21, x1, 24, t[1]);
  if (l.body === 'femme') { c.dot(12, 22, EMPTY); c.dot(18, 22, EMPTY); c.dot(12, 23, t[2]); c.dot(18, 23, t[2]); c.row(22, 13, 13, t[2]); c.row(22, 17, 17, t[2]); }
  c.row(24, x0, x1, t[2]);
  if (!back) {
    c.row(20, 14, 16, k.skin[2]);
    switch (l.top) {
      case 'tshirt': c.row(21, 14, 16, t[0]); if (l.badge === 'aucun') c.row(22, 13, 17, u[1]); break;
      case 'debardeur': c.row(20, 13, 17, k.skin[1]); c.dot(12, 20, t[1]); c.dot(18, 20, t[1]); c.row(21, 14, 16, k.skin[2]); break;
      case 'chemise': c.dot(13, 20, t[0]); c.dot(17, 20, t[0]); c.dot(14, 21, t[0]); c.dot(16, 21, t[0]); c.box(15, 21, 15, 23, t[2]); break;
      case 'pull': c.row(20, 13, 17, t[0]); c.row(22, x0 + 1, x1 - 1, u[1]); break;
      case 'sweat': c.row(20, 12, 13, t[0]); c.row(20, 17, 18, t[0]); c.dot(14, 21, u[0]); c.dot(16, 21, u[0]); c.dot(14, 22, u[1]); c.dot(16, 22, u[1]); c.row(23, 13, 17, t[2]); break;
      case 'blouson': c.row(20, 13, 17, t[2]); c.box(15, 21, 15, 24, u[1]); c.row(24, x0, 14, u[2]); c.row(24, 16, x1, u[2]); break;
      case 'veste': c.row(20, 14, 16, k.skin[1]); c.box(14, 21, 16, 24, u[1]); c.row(24, 14, 16, u[2]); c.dot(13, 21, t[0]); c.dot(17, 21, t[0]); c.box(13, 22, 13, 23, t[3]); c.box(17, 22, 17, 23, t[3]); break;
      case 'costume': c.row(20, 14, 16, u[0]); c.row(21, 14, 16, u[1]); c.dot(15, 22, u[1]); c.dot(13, 20, t[0]); c.dot(17, 20, t[0]); c.dot(13, 21, t[3]); c.dot(17, 21, t[3]); c.dot(14, 22, t[3]); c.dot(16, 22, t[3]); c.dot(15, 23, t[3]); break;
      case 'uniforme': c.row(20, 13, 17, u[1]); c.dot(15, 20, u[3]); c.dot(14, 21, u[0]); c.dot(16, 21, u[0]); c.dot(14, 22, u[1]); c.dot(16, 22, u[1]); c.box(15, 21, 15, 23, t[2]); c.row(24, x0, x1, u[2]); c.dot(15, 24, u[0]); break;
      case 'combi': c.row(20, 13, 17, u[1]); c.box(15, 21, 15, 24, u[1]); c.row(23, x0, x1, t[2]); c.dot(15, 23, u[1]); break;
      case 'manteau': c.row(20, 13, 17, t[0]); c.row(20, 14, 16, k.skin[2]); c.dot(14, 21, t[0]); c.dot(16, 21, t[0]); c.dot(15, 21, u[1]); c.box(15, 22, 15, 24, t[3]); c.dot(14, 22, u[1]); c.dot(14, 24, u[1]); break;
      case 'blouse': c.row(20, 14, 16, k.skin[1]); c.box(14, 21, 16, 24, u[1]); c.dot(14, 24, u[2]); c.dot(16, 24, u[2]); c.dot(13, 21, t[0]); c.dot(17, 21, t[0]); c.box(13, 22, 13, 24, t[2]); c.box(17, 22, 17, 24, t[2]); break;
      case 'robe': c.row(20, 13, 17, k.skin[1]); c.row(21, 14, 16, u[1]); c.row(23, 13, 17, u[1]); break;
    }
  } else {
    c.row(21, 13, 17, t[0]);
    if (l.top === 'sweat') { c.row(20, 12, 18, t[0]); c.row(21, 13, 17, t[2]); c.row(22, 14, 16, t[2]); }
    if (l.top === 'uniforme' || l.top === 'combi') c.row(24, x0, x1, u[2]);
    if (l.top === 'blouson') c.row(24, x0, x1, u[2]);
    if (l.top === 'pull') c.row(22, x0 + 1, x1 - 1, u[1]);
  }
  if (l.badge === 'ceinture') { c.row(24, x0, x1, k.badge[1]); if (!back) c.dot(15, 24, k.badge[0]); }
}

/** Pans d'un long vetement, par-dessus les jambes. */
function skirts(c: Cel, l: Look, k: Inks, back: boolean, up: number, step: boolean): void {
  if (!LONG.has(l.top)) return;
  const w = Math.max(0, ROOMY[l.body]), t = k.top, end = step ? 27 : 26;
  for (let y = 24 + up; y <= end; y++) {
    const o = y > 25 ? 1 : 0, a = 11 + w - o, b = 19 - w + o;
    if (back) c.row(y, a, b, t[y === end ? 2 : 1]);
    else { c.row(y, a, l.top === 'blouse' ? 13 : 14, t[y === end ? 2 : 1]); c.row(y, l.top === 'blouse' ? 17 : 16, b, t[y === end ? 2 : 1]); if (l.top === 'manteau') c.dot(14, y, k.trim[y === end ? 2 : 1]); }
  }
  if (back) c.box(15, 25, 15, end, t[3]);
}

function side(c: Cel, l: Look, k: Inks, pose: number): void {
  const thin = l.body === 'femme' ? 1 : 0, fat = l.body === 'costaud' ? 1 : 0, x0 = 13 - fat, x1 = 18 - thin, t = k.top, u = k.trim;
  c.row(20, 13, 17, t[1]); c.box(x0, 21, x1, 24, t[1]); c.box(x1, 21, x1, 24, t[2]); c.row(24, x0, x1, t[2]);
  if (['blouson', 'veste', 'blouse', 'combi', 'costume'].includes(l.top)) { c.box(x0, 21, x0, 23, u[1]); c.dot(x0, 24, u[2]); }
  if (l.top === 'manteau') c.box(x0, 21, x0, 24, t[3]);
  if (l.top === 'pull') c.row(22, x0, x1, u[1]);
  if (l.top === 'tshirt' && l.badge === 'aucun') c.row(22, x0, x1, u[1]);
  if (l.top === 'uniforme') { c.row(20, 13, 16, u[1]); c.row(24, x0, x1, u[2]); c.dot(x0, 22, u[0]); }
  if (l.top === 'robe') c.row(23, x0, x1, u[1]);
  if (l.top === 'sweat') { c.row(20, 16, 19, t[0]); c.row(21, 17, 19, t[2]); }
  if (l.top === 'blouson') c.row(24, x0, x1, u[2]);
  if (l.badge === 'ceinture') { c.row(24, x0, x1, k.badge[1]); c.dot(x0, 24, k.badge[0]); }
  if (l.badge === 'bande') { c.dot(14, 21, k.badge[1]); c.dot(15, 22, k.badge[1]); c.dot(16, 23, k.badge[1]); }
  if (l.badge === 'bouteille') { c.box(x1 + 1, 18, x1 + 3, 25, k.badge[1]); c.box(x1 + 1, 19, x1 + 1, 24, k.badge[0]); c.box(x1 + 3, 19, x1 + 3, 25, k.badge[2]); c.dot(x1 + 2, 17, k.badge[3]); c.dot(x1 + 2, 16, LINE); c.row(21, x0, x1, k.badge[3]); }
  if (l.badge === 'sac') { c.box(x1 + 1, 20, x1 + 3, 24, k.badge[1]); c.box(x1 + 1, 24, x1 + 3, 24, k.badge[2]); c.box(x1 + 2, 21, x1 + 2, 21, k.badge[0]); }
  if (LONG.has(l.top)) {
    const end = 26, spread = pose ? 1 : 0;
    for (let y = 25; y <= end; y++) c.row(y, x0 - spread * (y > 25 ? 1 : 0) + (l.top === 'blouse' ? 1 : 0), x1 + (y - 24) * spread, t[y === end ? 2 : 1]);
    if (l.top === 'manteau') c.dot(x0, 25, u[1]);
  }
  // Bras du cote du joueur.
  const s = SLEEVELESS.has(l.top) ? k.skin : t, cuff = SLEEVELESS.has(l.top) || SHORT.has(l.top) ? k.skin : t, hand = l.gloves === 'aucun' ? k.skin : k.gloves, fore = l.gloves === 'longs' ? k.gloves : cuff;
  const at = pose === 1 ? [[15, 21], [13, 22], [11, 23]] : pose === 2 ? [[16, 21], [17, 22], [19, 23]] : [[15, 21], [15, 22], [15, 23]];
  c.dot(at[0][0] - 1, 21, t[2]); c.row(21, at[0][0], at[0][0] + 1, s[0]); c.dot(at[0][0] + 2, 21, t[2]);
  c.dot(at[1][0] - 1, 22, t[3]); c.row(22, at[1][0], at[1][0] + 1, fore[1]); c.dot(at[1][0] + 2, 22, t[3]);
  c.row(23, at[2][0], at[2][0] + 1, hand[1]);
  if (!pose) { c.dot(14, 23, t[3]); c.dot(17, 23, t[3]); c.row(24, 15, 16, hand[2]); }
  if (l.shoulders === 'epaulettes') { c.row(20, at[0][0] - 1, at[0][0] + 2, k.badge[0]); c.row(21, at[0][0], at[0][0] + 1, k.badge[1]); }
  if (l.shoulders === 'galons') c.row(20, at[0][0], at[0][0] + 1, k.badge[0]);
  if (l.shoulders === 'brassard') { c.row(21, at[0][0], at[0][0] + 1, k.badge[0]); if (!pose) c.row(22, 15, 16, k.badge[1]); }
}

// --- Tete ---

function skull(c: Cel, view: View, k: Inks): void {
  const s = k.skin;
  if (view === 'side') {
    const span = [[13, 19], [12, 20], [11, 21], [11, 21], [10, 21], [10, 21], [10, 21], [10, 21], [11, 21], [11, 21], [10, 20], [11, 19], [12, 17]];
    span.forEach(([a, b], i) => c.row(7 + i, a, b, s[1]));
    c.row(8, 14, 17, s[0]); c.row(9, 13, 17, s[0]);
    c.row(19, 12, 17, s[2]); c.row(18, 17, 19, s[2]); c.box(20, 15, 21, 16, s[2]); c.dot(20, 17, s[2]);
    return;
  }
  const half = [3, 4, 5, 5, 6, 6, 6, 6, 6, 6, 6, 5, 4];
  half.forEach((h, i) => c.row(7 + i, 15 - h, 15 + h, s[1]));
  c.row(8, 13, 17, s[0]); c.row(9, 12, 18, s[0]);
  c.row(19, 11, 19, s[2]); c.dot(10, 18, s[2]); c.dot(20, 18, s[2]);
  for (const x of [8, 22]) { c.dot(x, 15, s[1]); c.dot(x, 16, s[2]); c.dot(x, 17, s[2]); }
  if (view === 'up') { c.row(18, 10, 20, s[2]); c.row(17, 9, 21, s[2]); }
  else c.row(19, 13, 17, s[1]);
}

function face(c: Cel, view: View, l: Look, k: Inks): void {
  if (view === 'up') return;
  const s = k.skin, eye = k.iris, lid = LINE;
  const sideways = view === 'side', each = (f: (x: number, out: number) => void) => { if (sideways) f(12, 1); else { f(13, -1); f(17, 1); } };
  each((x, out) => {
    if (l.eyes === 'ferme') { c.dot(x, 17, lid); c.dot(x + out, 17, lid); return; }
    c.dot(x, 16, lid); c.dot(x, 17, eye[1]);
    c.dot(x + out, 16, WHITE[1]); c.dot(x + out, 17, WHITE[1]);
    if (l.eyes === 'vif') c.dot(x, 17, eye[0]);
    if (l.eyes === 'doux') { c.dot(x + out, 16, lid); c.dot(x + out * 2, 16, lid); }
    if (l.eyes === 'dur') { c.dot(x + out, 16, lid); c.dot(x, 15, lid); }
    if (l.eyes === 'fatigue') { c.dot(x + out, 16, lid); c.dot(x, 18, s[2]); c.dot(x + out, 18, s[2]); }
  });
  if (l.mark === 'joues') { if (sideways) c.dot(14, 18, 0xf08a80); else { c.row(18, 11, 12, 0xf08a80); c.row(18, 18, 19, 0xf08a80); } }
  if (l.mark === 'rousseur') { if (sideways) { c.dot(13, 18, s[2]); c.dot(15, 18, s[2]); } else for (const x of [11, 13, 17, 19]) c.dot(x, 18, s[2]); }
  if (l.mark === 'balafre') for (const [x, y] of sideways ? [[14, 15], [14, 16], [14, 17], [13, 18]] : [[19, 15], [19, 16], [19, 17], [18, 18]]) c.dot(x, y, 0xb0584c);
  if (l.mark === 'suie') for (const [x, y] of sideways ? [[14, 18], [15, 18], [15, 17]] : [[11, 17], [11, 18], [12, 18]]) c.dot(x, y, 0x5a5560);
  const h = k.hair;
  if (l.beard !== 'aucune') {
    const full = l.beard === 'courte' || l.beard === 'longue';
    if (sideways) {
      if (l.beard !== 'bouc') c.row(18, 11, 12, h[1]);
      if (l.beard === 'bouc') c.row(19, 12, 13, h[1]);
      if (full) { c.dot(16, 17, h[1]); c.row(18, 14, 18, h[1]); c.dot(13, 18, h[1]); c.row(19, 12, 17, h[2]); }
      if (l.beard === 'longue') { c.row(20, 12, 16, h[1]); c.row(21, 12, 15, h[1]); c.row(22, 12, 14, h[2]); }
    } else {
      if (l.beard !== 'bouc') { c.row(18, 13, 17, h[1]); c.dot(15, 18, full ? s[2] : h[2]); }
      if (l.beard === 'bouc') { c.row(19, 14, 16, h[1]); c.dot(15, 20, h[2]); }
      if (full) { c.dot(9, 17, h[1]); c.dot(21, 17, h[1]); c.row(18, 10, 12, h[1]); c.row(18, 18, 20, h[1]); c.row(19, 11, 19, h[2]); c.row(19, 13, 17, h[1]); }
      if (l.beard === 'longue') { c.row(20, 12, 18, h[1]); c.row(21, 13, 17, h[1]); c.row(22, 14, 16, h[2]); }
    }
  }
}

/** Ce qui se porte sur le visage, par-dessus la frange. */
function mask(c: Cel, view: View, l: Look, k: Inks): void {
  if (view === 'up' || l.face === 'rien') return;
  const f = k.face, sideways = view === 'side';
  switch (l.face) {
    case 'lunettes':
      if (sideways) { for (const [x, y] of [[11, 15], [12, 15], [13, 15], [14, 16], [11, 18], [12, 18], [13, 18], [14, 17], [15, 16], [16, 16]]) c.dot(x, y, f[1]); }
      else for (const x of [11, 16]) { c.row(15, x, x + 3, f[1]); c.row(18, x, x + 3, f[1]); c.box(x - (x === 11 ? 1 : 0), 16, x - (x === 11 ? 1 : 0), 17, f[1]); if (x === 16) c.box(20, 16, 20, 17, f[1]); c.dot(15, 16, f[1]); }
      break;
    case 'noires':
      if (sideways) { c.row(16, 11, 16, f[2]); c.box(11, 16, 13, 17, f[2]); c.dot(12, 16, f[0]); }
      else { c.row(16, 10, 20, f[2]); c.row(17, 11, 14, f[2]); c.row(17, 16, 19, f[2]); c.dot(12, 16, f[0]); c.dot(17, 16, f[0]); }
      break;
    case 'visiere':
      if (sideways) { c.box(10, 15, 15, 17, f[1]); c.row(15, 10, 14, f[0]); c.row(17, 10, 14, f[2]); c.row(16, 16, 18, f[3]); }
      else { c.box(10, 15, 20, 17, f[1]); c.row(15, 11, 16, f[0]); c.row(17, 10, 20, f[2]); }
      break;
    case 'masque':
      if (sideways) { c.box(9, 18, 14, 19, f[1]); c.row(18, 10, 12, f[0]); c.row(19, 9, 10, f[3]); c.row(18, 15, 17, f[3]); c.box(9, 20, 12, 20, f[2]); }
      else { c.box(12, 18, 18, 19, f[1]); c.row(18, 13, 17, f[0]); c.dot(11, 18, f[3]); c.dot(19, 18, f[3]); c.dot(10, 17, f[3]); c.dot(20, 17, f[3]); c.box(13, 20, 17, 20, f[2]); c.dot(15, 19, f[3]); c.box(11, 19, 12, 20, f[2]); c.box(18, 19, 19, 20, f[2]); }
      break;
    case 'cache':
      if (sideways) { c.box(11, 16, 13, 17, f[2]); c.dot(14, 15, f[2]); c.dot(15, 14, f[2]); }
      else { c.box(16, 15, 18, 17, f[2]); c.dot(17, 18, f[2]); c.dot(15, 15, f[2]); c.dot(14, 14, f[2]); c.dot(19, 15, f[2]); c.dot(20, 14, f[2]); }
      break;
    case 'plongee': {
      const glass = [0xe4f6ff, 0xa9dcf2];
      if (sideways) { c.box(9, 15, 14, 18, f[2]); c.box(9, 16, 13, 17, glass[1]); c.dot(9, 16, glass[0]); c.dot(12, 16, LINE); c.dot(12, 17, k.iris[1]); c.row(15, 15, 21, f[3]); c.box(20, 9, 21, 15, k.hat2[1]); c.dot(20, 9, k.hat2[0]); }
      else { c.box(10, 15, 20, 18, f[2]); c.box(11, 16, 19, 17, glass[1]); c.row(16, 11, 12, glass[0]); c.dot(15, 16, f[2]); c.dot(15, 17, f[2]); for (const x of [13, 17]) { c.dot(x, 16, LINE); c.dot(x, 17, k.iris[1]); } c.row(18, 14, 16, f[3]); c.box(21, 8, 22, 16, k.hat2[1]); c.dot(21, 8, k.hat2[0]); }
      break;
    }
    case 'bouche':
      if (sideways) { c.box(10, 18, 18, 19, f[1]); c.row(19, 11, 19, f[2]); c.row(20, 12, 18, f[2]); c.row(18, 11, 14, f[0]); }
      else { c.row(18, 10, 20, f[1]); c.row(19, 11, 19, f[1]); c.row(20, 12, 18, f[2]); c.row(18, 12, 18, f[0]); }
      break;
  }
}

/** Longueurs, devant le corps de dos et de profil, derriere lui de face. */
function mane(c: Cel, view: View, l: Look, k: Inks, sway: number): void {
  const h = k.hair, d = k.dye;
  if (l.hair === 'chauve' || l.hat === 'capuche' || l.hat === 'cagoule') return;
  if (view === 'down') switch (l.back) {
    case 'carre': c.sym(15, ['.22', '222', '222', '222', '223', '.3.'].map(r => r + '.....'), h, d); break;
    case 'long': c.sym(15, ['.22', '222', '222', '222', '222', '222', '2bb', 'bbc', '.c.'].map(r => r + '.....'), h, d); break;
    case 'tres': c.sym(15, ['.22', '222', '222', '222', '222', '222', '222', '222', '22b', 'bbb', 'bbc', '.c.'].map(r => r + '.....'), h, d); break;
    case 'couettes': c.sym(11, ['..22..', '.2222.', '21122.', '2122..', '222...', '222...', '2223..', '.222..', '.22b..', '.bbb..', '.bb...', '..c...'].map(r => r + '......'), h, d); for (const x of [8, 22]) c.box(x, 13, x, 14, k.hat[1]); break;
    case 'queue': if (sway) c.sym(20, ['3.......'], h); break;
    case 'tresse': c.art(18 + sway, 18, ['22', '23', '32', '22', '23', 'cc', 'bb', '.b'], h, d); break;
  } else if (view === 'up') switch (l.back) {
    case 'carre': c.sym(14, ['22222222', '22222222', '22222222', '22222222', '22222222', '32222222', '.3323323'], h, d); break;
    case 'long': c.sym(14, ['22222222', '22222223', '22322223', '22322322', '23222322', '23223222', '23223223', '.3b22b23', '.bb.bbcb', '..b..b.b'], h, d); break;
    case 'tres': c.sym(14, ['22222222', '22222223', '22322223', '22322322', '23222322', '23223222', '23223223', '22322223', '.2322323', '.23b2b23', '.bcbbbcb', '..b.bb.b', '.....b.b'], h, d); break;
    case 'queue': c.art(14 + sway, 10, ['.222.', '22122', '21122', '22122', '22222', '22222', '22222', '22222', '22222', '.222.', '.2b2.', '.bbb.', '.bbb.', '..c..'], h, d); c.row(10, 14 + sway, 18 + sway, k.hat[1]); c.row(9, 14 + sway, 18 + sway, h[3]); break;
    case 'couettes': c.sym(11, ['..22..', '.2222.', '21122.', '2122..', '222...', '222...', '2223..', '.222..', '.22b..', '.bbb..', '.bb...', '..c...'].map(r => r + '......'), h, d); for (const x of [8, 22]) c.box(x, 13, x, 14, k.hat[1]); break;
    case 'tresse': c.art(13 + sway, 18, ['22122', '.232.', '.323.', '.232.', '.323.', '.bcb.', '.cbc.', '..b..'], h, d); break;
    case 'chignon': c.art(12, 4, ['..222..', '.21122.', '2211222', '2222223', '.22233.'], h, d); c.row(9, 12, 18, h[3]); break;
    case 'macarons': c.sym(4, ['.222....', '21122...', '22222...', '.333....'], h, d); break;
  } else switch (l.back) {
    case 'carre': c.art(14, 14, ['222222222', '222222222', '222222222', '222222222', '322222222', '.32222223', '...33333.'], h, d); break;
    case 'long': c.art(14, 14, ['2222222222', '2222222222', '2222222222', '2222222222', '3222232222', '.322322232', '..32322322', '..3223bb3b', '...3bb.bb.', '....b..b..'], h, d); break;
    case 'tres': c.art(14, 14, ['2222222222', '2222222222', '2222222222', '2222222222', '3222232222', '.322322232', '..32322322', '..32232322', '..32232232', '...2322bb3', '...3bbcbb.', '....bb.bb.', '.....b..b.'], h, d); break;
    case 'queue': c.art(21, 9, ['.22...', '22122.', '222122', '.22222', '..2222', '..2222', '..2222', '.22222', '.2222.', '.2222.', '.bbb..', '.bbb..', '..c...'].map(r => (sway ? ' ' : '') + r), h, d); c.box(21, 9, 21, 11, k.hat[1]); break;
    case 'couettes': c.art(16, 12, ['.222..', '22112.', '21122.', '221222', '.22222', '.22222', '..2222', '..2222', '..2bb.', '..bbb.', '...bc.'].map(r => (sway ? ' ' : '') + r), h, d); c.row(12, 16, 17, k.hat[1]); break;
    case 'tresse': c.art(19, 17, ['222.', '2322', '.232', '.323', '.232', '.bcb', '.cbc', '..b.'].map(r => (sway ? ' ' : '') + r), h, d); break;
    case 'chignon': c.art(19, 4, ['.222.', '21122', '22122', '22223', '.333.'], h, d); break;
    case 'macarons': c.art(15, 4, ['.222.', '21122', '22222', '.333.'], h, d); break;
  }
  if (view !== 'up' && l.back === 'chignon' && view === 'down') c.art(12, 3, ['..222..', '.21122.', '2211222'], h, d);
  if (view === 'down' && l.back === 'macarons') c.sym(4, ['.222....', '21122...', '22222...'], h, d);
}

function mop(c: Cel, view: View, l: Look, k: Inks): void {
  if (l.hair === 'chauve' || l.hat === 'cagoule') return;
  // Sous un chapeau, les coiffures en volume s'aplatissent.
  const cut = CUTS[l.hair], flat = COVERS.has(l.hat), h = k.hair, d = k.dye, loose = view !== 'up' && (cut.down !== undefined) && !flat;
  const y = cut.at ?? 6, full = (a: readonly string[]) => Math.floor(Math.max(...a.map(r => r.length)) / 2);
  if (view === 'up') {
    if (cut.up && !flat) c.art(15 - full(cut.up), y, cut.up, h, d);
    else if (l.hair === 'rase' || l.hair === 'crete') c.art(9, 12, ['3333333333333', '3333333333333', '3333333333333', '3333333333333', '.33333333333.'], h);
    else c.sym(6, CAP_BACK, h, d);
    return;
  }
  const rows = view === 'down' ? cut.fringe : cut.side, w = Math.max(...rows.map(r => r.length));
  if (loose) { const a = view === 'down' ? cut.down! : cut.left!; c.art((view === 'down' ? 15 : 16) - full(a), y, a, h, d); }
  else if (l.hair !== 'rase' && l.hair !== 'crete') { if (view === 'down') c.sym(6, CAP, h, d); else c.art(10, 6, CAP_SIDE, h, d); }
  const top = loose ? y + (view === 'down' ? cut.down! : cut.left!).length : 14;
  c.art((view === 'down' ? 15 : 16) - Math.floor(w / 2), top, rows, h, d);
  // Une meche d'une autre couleur.
  if (l.hair2 !== l.hair1) for (const [x, j] of view === 'down' ? [[11, 10], [11, 11], [11, 12], [11, 13], [10, 13], [10, 14]] : [[12, 10], [12, 11], [11, 12], [11, 13]]) if (c.px[(j + c.dy) * SIZE + x] !== EMPTY && l.hair !== 'rase') c.dot(x, j, d[1]);
}

function hat(c: Cel, view: View, l: Look, k: Inks): void {
  const a = k.hat, b = k.hat2, s = view === 'side', u = view === 'up';
  // Rien ne depasse au-dessus d'un chapeau.
  if (COVERS.has(l.hat)) c.box(0, 0, SIZE - 1, 9, EMPTY);
  switch (l.hat) {
    case 'casquette':
      if (s) c.art(8, 5, ['......222222...', '....22111122...', '...2211112222..', '...2211122222..', '..2bb1122222222', '..bbbb222222222', '..bbbb222222222', '333333333332222', '.3333..........'], a, b);
      else { c.sym(5, ['....2222', '..221111', '.2211111', ...u ? ['.2211111', '22222222', '22222222', '22222222', '33333333'] : ['.221111b', '22222bbb', '22222bbb', '22222bbb', '.3333333', '..222222']], a, b); if (u) c.row(11, 13, 17, a[3]); }
      break;
    case 'bonnet':
      if (s) c.art(9, 3, ['......bb......', '.....bbbb.....', '.....2222.....', '...22111122...', '..2211112222..', '..2211222222..', '.222122222222.', '.222222222222.', 'bbcbbcbbcbbcbb', 'bbcbbcbbcbbcbb'], a, b);
      else c.sym(3, ['.......b', '......bb', '.....222', '...22111', '..221111', '..221122', '.2221222', '.2222222', 'bbcbbcbb', 'bbcbbcbb'], a, b);
      break;
    case 'beret':
      if (s) c.art(9, 5, ['.....22222222...', '...2211111222222', '..22111112222222', '.222112222222222', '.22222222222233.', '.bbbbbbbbbbbb...'], a, b);
      else { c.art(7, 5, ['....222222222...', '..221111112222..', '.22111111122222.', '2221112222222222', '3322222222222233', '..bbbbbbbbbbbbb.'], a, b); if (!u) { c.dot(11, 8, b[0]); c.dot(11, 9, b[1]); c.dot(10, 8, b[1]); } }
      break;
    case 'kepi':
      if (s) c.art(8, 4, ['....2222222222..', '..22211111122222', '..22211111222222', '..33222222222233', '..bbbbbbbbbbbbb.', '..22222222222222', '..22222222222222', '33333333........', '.3333...........'], a, b);
      else c.sym(4, ['...22222', '..221111', ...u ? ['.2221111', '.2222222', '..333333'] : ['.22211bb', '.22222bb', '..33333b'], '..bbbbbb', '..222222', '..222222', '..333333', ...u ? [] : ['...33333']], a, b);
      break;
    case 'casque':
      if (s) c.art(8, 4, ['.....222222....', '...2211111222..', '..221111111222.', '..2211111122222', '.22211111222222', '.22222222222222', '.222bb222222222', '.222bb222222222', '3333333333333333'], a, b);
      else { c.sym(4, ['....2222', '..222111', '.2221111', '.2221111', '22211111', '22211111', '22222222', '22222222', '33333333'], a, b); c.box(15, 4, 15, 9, a[0]); if (!u) { c.box(14, 9, 16, 11, b[1]); c.dot(14, 9, b[0]); c.dot(15, 9, b[0]); } }
      break;
    case 'capuche':
      if (s) c.art(9, 4, ['......2222222..', '....2221111222.', '...222111111222', '..2221111111222', '..2221111112222', '.22221111122222', '.32222222222222', '..b322222222222', '...b32222222222', '....b3222222222', '....b3222222222', '....b3222222222', '....b3222222222', '....b322222222.', '....b322222223.', '.....b3222233..'], a, b);
      else if (u) c.sym(4, ['.....222', '...22211', '..222111', '..221111', '.2221111', '.2221111', '22221111', '22222111', '22222222', '22222222', '22222222', '22222222', '22222222', '22222222', '.2222222', '.3222222', '..333222'], a, b);
      else { c.sym(4, ['.....222', '...22211', '..222111', '..221111', '.2221111', '.2222111', '22222222', '22233333', '223bbbbb', '23b.....', '23b.....', '23b.....', '23b.....', '23b.....', '.23b....', '.223....', '..222...'], a, b); }
      break;
    case 'chapeau':
      if (s) c.art(7, 3, ['.....22222222....', '....2211112222...', '....2211122222...', '....2211222222...', '....2222222222...', '....bbbbbbbbbb...', '....cccccccccc...', '2222222222222222.', '.333333333333333.'], a, b);
      else c.sym(3, ['....22222', '...221111', '...221111', '...221112', '...222222', '...bbbbbb', '...cccccc', '222222222', '.33333333'], a, b);
      break;
    case 'paille':
      if (s) c.art(5, 4, ['.......22222222......', '......2211112222.....', '......2211122222.....', '......2222222222.....', '......bbbbbbbbbb.....', '.22222222222222222222', '22211111111122222222.', '.3333333333333333333.'], a, b);
      else c.sym(4, ['......22222', '.....221111', '.....221111', '.....222222', '.....bbbbbb', '.2222222222', '22211111111', '.3333333333'], a, b);
      break;
    case 'bandeau':
      if (s) { c.row(12, 10, 22, a[1]); c.row(13, 10, 22, a[2]); c.box(23, 13, 24, 15, a[1]); c.dot(24, 16, a[2]); }
      else { c.row(12, 9, 21, a[1]); c.row(13, 9, 21, a[2]); c.row(12, 12, 16, a[0]); if (u) { c.box(14, 13, 16, 15, a[1]); c.dot(14, 16, a[1]); c.dot(17, 16, a[1]); c.dot(17, 17, a[2]); } }
      break;
    case 'lunettes':
      if (s) { c.row(12, 10, 22, a[3]); c.box(10, 10, 13, 13, a[2]); c.box(10, 11, 12, 12, b[1]); c.dot(10, 11, b[0]); }
      else if (u) { c.row(12, 9, 21, a[3]); }
      else { c.row(12, 9, 21, a[3]); for (const x of [10, 16]) { c.box(x, 10, x + 4, 13, a[2]); c.box(x + 1, 11, x + 3, 12, b[1]); c.dot(x + 1, 11, b[0]); } }
      break;
    case 'ecouteurs':
      if (s) { c.box(15, 5, 16, 13, a[2]); c.box(14, 13, 18, 17, a[1]); c.box(15, 14, 17, 16, b[1]); c.dot(15, 14, b[0]); }
      else { for (let i = 0; i < 4; i++) { c.dot(8 + i, 8 - i + 0, a[2]); c.dot(22 - i, 8 - i, a[2]); } c.row(5, 11, 19, a[1]); c.box(8, 9, 8, 12, a[2]); c.box(22, 9, 22, 12, a[2]); c.box(6, 12, 8, 17, a[1]); c.box(22, 12, 24, 17, a[1]); c.box(6, 13, 6, 16, b[1]); c.box(24, 13, 24, 16, b[1]); }
      break;
    case 'cagoule':
      // Neoprene ajuste : le crane, les joues et le cou, le visage reste a l'air.
      if (s) { c.art(10, 6, CAP_SIDE, a); c.box(16, 13, 21, 19, a[1]); c.box(20, 13, 21, 19, a[2]); c.row(20, 13, 18, a[2]); }
      else if (u) { c.sym(6, CAP_BACK, a); c.row(19, 11, 19, a[2]); }
      else { c.sym(6, CAP, a); c.box(8, 13, 9, 19, a[1]); c.box(21, 13, 22, 19, a[2]); c.row(19, 10, 20, a[2]); c.row(14, 10, 20, a[2]); }
      break;
    case 'noeud':
      if (s) c.art(15, 4, ['22.22', '21212', '22322', '2...2'], a, b); else c.art(17, 4, ['22..22', '212312', '222322', '22..22'], a, b);
      break;
    case 'fleur':
      if (s) c.art(16, 10, ['.22.', '2bb2', '2bb2', '.22.'], a, b); else if (!u) c.art(19, 9, ['.22.', '2bb2', '2bb2', '.22.'], a, b);
      break;
  }
}

function collar(c: Cel, view: View, l: Look, k: Inks, sway: number): void {
  const n = k.neck, f = k.badge;
  if (l.shoulders === 'fourrure') {
    if (view === 'side') { c.art(12, 19, ['.2121212', '21212122', '.323232.'], f); }
    else c.sym(19, view === 'up' ? ['.2121212', '21212121', '.3232323'] : ['.212....', '2121212.', '.323232.'], f);
  }
  if (view === 'side') {
    if (l.neck === 'echarpe') { c.row(19, 12, 19, n[1]); c.row(20, 12, 19, n[2]); c.box(19, 20, 20 + sway, 23, n[1]); c.row(24, 19 + sway, 20 + sway, n[2]); }
    if (l.neck === 'foulard') { c.row(20, 12, 18, n[1]); c.dot(12, 21, n[1]); c.dot(13, 21, n[2]); }
    if (l.neck === 'cravate') c.box(13, 20, 13, 23, n[1]);
    if (l.neck === 'papillon') c.row(20, 12, 13, n[1]);
    if (l.neck === 'collier') c.row(20, 13, 17, n[0]);
  } else if (view === 'down') {
    if (l.neck === 'echarpe') { c.row(19, 12, 18, n[0]); c.row(20, 11, 19, n[1]); c.row(21, 12, 18, n[2]); c.box(17, 21, 18, 23, n[1]); c.row(24, 17, 18, n[2]); }
    if (l.neck === 'foulard') { c.row(20, 12, 18, n[1]); c.row(21, 13, 17, n[1]); c.row(22, 14, 16, n[2]); c.dot(15, 23, n[2]); c.dot(14, 20, n[0]); }
    if (l.neck === 'cravate') { c.dot(15, 20, n[0]); c.box(15, 21, 15, 23, n[1]); }
    if (l.neck === 'papillon') { c.dot(13, 20, n[1]); c.dot(14, 20, n[0]); c.dot(15, 20, n[3]); c.dot(16, 20, n[0]); c.dot(17, 20, n[1]); }
    if (l.neck === 'collier') { c.dot(13, 20, n[1]); c.dot(17, 20, n[1]); c.dot(14, 21, n[1]); c.dot(16, 21, n[1]); c.dot(15, 22, n[0]); }
  } else if (l.neck === 'echarpe') { c.row(19, 11, 19, n[1]); c.row(20, 11, 19, n[2]); }
  else if (l.neck === 'foulard') { c.row(20, 12, 18, n[1]); c.row(21, 13, 17, n[1]); c.row(22, 14, 16, n[2]); }
}

function emblem(c: Cel, view: View, l: Look, k: Inks): void {
  const b = k.badge;
  if (view === 'down') {
    if (l.badge === 'atome') { c.dot(17, 21, b[0]); c.dot(16, 22, b[0]); c.dot(18, 22, b[1]); c.dot(17, 22, b[3]); c.dot(17, 23, b[1]); }
    if (l.badge === 'eclair') { c.dot(16, 21, b[0]); c.dot(15, 22, b[0]); c.dot(16, 22, b[1]); c.dot(15, 23, b[1]); c.dot(14, 24, b[1]); }
    if (l.badge === 'bande') { c.dot(13, 20, b[1]); c.dot(13, 21, b[1]); c.dot(14, 21, b[0]); c.dot(15, 22, b[1]); c.dot(14, 22, b[1]); c.dot(16, 23, b[1]); c.dot(17, 24, b[2]); c.dot(16, 22, b[0]); c.dot(17, 23, b[1]); }
    if (l.badge === 'sac') { c.box(12, 20, 12, 23, b[1]); c.box(18, 20, 18, 23, b[1]); }
    if (l.badge === 'bouteille') { c.box(13, 20, 13, 23, b[3]); c.box(17, 20, 17, 23, b[3]); c.row(23, 13, 17, b[3]); c.dot(15, 23, WHITE[1]); }
  } else if (view === 'up') {
    // Dans le dos, l'atome est grand : c'est lui qu'on voit de loin.
    if (l.badge === 'atome') { for (const [x, y] of [[15, 21], [13, 22], [17, 22], [14, 24], [16, 24]]) c.dot(x, y, b[1]); c.dot(14, 21, b[2]); c.dot(16, 21, b[2]); c.box(13, 23, 13, 23, b[2]); c.dot(17, 23, b[2]); c.dot(15, 23, b[0]); c.dot(15, 22, b[0]); }
    if (l.badge === 'eclair') { c.row(21, 15, 16, b[0]); c.row(22, 14, 16, b[1]); c.dot(15, 23, b[1]); c.dot(14, 24, b[1]); }
    if (l.badge === 'bande') { c.dot(17, 20, b[1]); c.dot(16, 21, b[1]); c.dot(15, 22, b[1]); c.dot(14, 23, b[1]); c.dot(13, 24, b[2]); }
    if (l.badge === 'bouteille') { c.box(13, 19, 17, 26, b[1]); c.box(14, 20, 14, 25, b[0]); c.box(17, 19, 17, 26, b[2]); c.row(26, 13, 17, b[2]); c.row(18, 14, 16, b[3]); c.dot(15, 17, LINE); c.dot(16, 17, 0x8b909c); }
    if (l.badge === 'sac') { c.box(12, 20, 18, 24, b[1]); c.row(20, 13, 17, b[0]); c.row(22, 13, 17, b[2]); c.row(24, 12, 18, b[2]); }
  }
}

function cloak(c: Cel, view: View, l: Look, k: Inks, step: boolean, up: number): void {
  if (l.cape === 'aucune') return;
  const a = k.cape, end = (l.cape === 'longue' ? 26 : 23) - (step ? 0 : 0);
  const y0 = 20 + up - (step ? 1 : 0);
  for (let y = y0; y <= end; y++) {
    const o = Math.min(2, Math.floor((y - y0) / 2)), shade = y === end ? 2 : 1;
    if (view === 'side') c.row(y, 16, 19 + o + (step ? 1 : 0), a[y === y0 ? 0 : shade]);
    else { c.row(y, 10 - o + (view === 'down' ? 0 : 0), 20 + o, a[y === y0 ? 0 : shade]); if (view === 'up' && y > y0) { c.dot(12, y, a[2]); c.dot(18, y, a[2]); c.dot(15, y, a[0]); } }
  }
}

/** Une pose. `pose` : 0 debout, 1 et 2 les deux pas. */
function cel(l: Look, k: Inks, view: View, pose: number, seated = false): Cel {
  const c = new Cel(), up = LIFT[l.size], step = pose > 0, sway = pose === 1 ? 1 : pose === 2 ? -1 : 0;
  const upper = () => { c.dy = up - (step ? 1 : 0); }, ground = () => { c.dy = 0; c.flip = pose === 2 && view !== 'side'; };
  if (view === 'side') {
    ground(); if (!seated) legsSide(c, l, k, pose, up);
    upper(); side(c, l, k, pose);
    c.dy = 0; cloak(c, view, l, k, step, up);
    upper();
    skull(c, view, k); face(c, view, l, k); if (l.hair !== 'chauve') mop(c, view, l, k);
    mane(c, view, l, k, sway); collar(c, view, l, k, Math.max(0, sway)); mask(c, view, l, k); hat(c, view, l, k);
  } else {
    if (view === 'down') { c.dy = 0; cloak(c, view, l, k, step, up); upper(); mane(c, view, l, k, 0); }
    ground(); if (!seated) legs(c, l, k, step, up);
    upper(); torso(c, l, k, view === 'up');
    ground(); if (!seated) skirts(c, l, k, view === 'up', up, step);
    upper();
    for (const flip of [false, true]) { c.flip = flip; arm(c, l, k, !step ? 0 : flip === (pose === 2) ? 1 : -1); }
    c.flip = false;
    emblem(c, view, l, k);
    if (view === 'up') { c.dy = 0; cloak(c, view, l, k, step, up); upper(); }
    collar(c, view, l, k, 0);
    skull(c, view, k);
    if (view === 'down' && l.shoulders === 'fourrure') collar(c, view, { ...l, neck: 'rien' }, k, 0);
    if (view === 'down' && l.neck === 'echarpe') c.row(19, 11, 19, k.neck[0]);
    face(c, view, l, k); mop(c, view, l, k);
    // Des cheveux longs passent devant les oreilles.
    if (view === 'down' && ['carre', 'long', 'tres'].includes(l.back) && l.hair !== 'chauve' && l.hat !== 'capuche') for (const x of [8, 22]) { c.box(x, 14, x, 18, k.hair[1]); c.dot(x === 8 ? 9 : 21, 18, k.hair[2]); c.box(x === 8 ? 9 : 21, 15, x === 8 ? 9 : 21, 17, k.hair[2]); }
    if (view === 'up') mane(c, view, l, k, sway); else if (l.back === 'tresse') mane(c, view, l, k, 0);
    mask(c, view, l, k); hat(c, view, l, k);
    if (view === 'up' && l.badge === 'bouteille') emblem(c, view, l, k);
  }
  c.outline();
  return c;
}

/** Teintes de chaque couleur d'une allure : clair, base, sombre, trait. Servent aussi aux portraits. */
export function inks(l: Look): Inks {
  const k: Inks = { skin: ink(l.skin), iris: ink(l.iris), hair: ink(l.hair1), dye: ink(l.hair2), top: ink(l.top1), trim: ink(l.top2), bottom: ink(l.bottom1), shoes: ink(l.shoes1), gloves: ink(l.gloves1), badge: ink(l.badge1), cape: ink(l.cape1), hat: ink(l.hat1), hat2: ink(l.hat2), face: ink(l.face1), neck: ink(l.neck1), dark: ink('#3a3642') };
  // La peau s'ombre en chaud, jamais en gris.
  const s = rgb(l.skin);
  k.skin = [pack(mix(s, [255, 255, 255], 0.25)), pack(s), pack([s[0] * 0.86, s[1] * 0.72, s[2] * 0.66]), pack([s[0] * 0.5, s[1] * 0.34, s[2] * 0.32])];
  return k;
}

export const FRAMES = 16;
/** Planche de 16 poses, en RGBA. Meme ordre que les personnages du pack. `seated` : assis sur une monture, sans jambes et plus bas. */
export function render(look: Partial<Look>, seated = false): Uint8ClampedArray<ArrayBuffer> {
  const l: Look = { ...PLAIN, ...look }, W = SIZE * FRAMES, out = new Uint8ClampedArray(W * SIZE * 4), k = inks(l);
  const put = (c: Cel, frame: number, mirror: boolean) => {
    const low = seated ? 4 : 0;
    for (let y = 0; y + low < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const v = c.px[y * SIZE + (mirror ? SIZE - 1 - x : x)];
      if (v !== EMPTY) out.set([v >> 16, v >> 8 & 255, v & 255, 255], ((y + low) * W + frame * SIZE + x) * 4);
    }
  };
  (['up', 'down', 'side', 'side'] as const).forEach((view, d) => [0, 1, 0, 2].forEach((pose, i) => put(cel(l, k, view, seated ? 0 : pose, seated), d * 4 + i, d === 3)));
  return out;
}
