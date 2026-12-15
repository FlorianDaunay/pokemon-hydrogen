/**
 * Interieurs des maisons et des immeubles : content/interieurs/<ville>.json, un plan en lettres par etage.
 * `=` mur du fond, `.` et `,` les deux sols, espace : rien, `E` la sortie, chiffres : `people`. Les autres lettres sont des meubles
 * (content/furniture.json, ou `keys` de l'etage) : un meuble de deux cases s'ecrit avec deux fois sa lettre.
 */
import furnitureJson from '../../content/furniture.json';
import trainersJson from '../../content/trainers.json';
import type { Condition, Command, Dir, Trainer } from './types.ts';
import type { GameMap, Npc, Prop, PropKind } from '../world/map.ts';
import { followerSheet } from './followers.ts';
import { scriptFor } from './trainers.ts';

export const FURNITURE = furnitureJson as unknown as Record<string, PropKind & { key?: string }>;
const KEYS = Object.fromEntries(Object.entries(FURNITURE).flatMap(([id, k]) => k.key ? [[k.key, id]] : []));

/** Habitant, dresseur a qui l'on peut dire non, cadeau, ou objet au sol. */
export interface Resident extends Partial<Omit<Npc, 'x' | 'y' | 'trainer'>> {
  say?: string[];
  /** Un Pokemon plutot qu'une personne. */
  pokemon?: string;
  /** Offert une seule fois, apres `say`. `after` : ce qu'il dit ensuite. */
  gift?: { item: string; count?: number } | { mon: string; level: number }; after?: string[];
  /** Combat propose : question, et reponse si le joueur refuse. */
  duel?: string; ask?: string; no?: string;
  /** Objet ramasse une seule fois. */
  find?: string; count?: number;
  /** Dresseur hostile : il attaque qui passe devant lui. Vue de 4 cases sans `sight`. */
  foe?: string;
  /** Porte blindee (ou `char` : grille), ouverte quand la condition est remplie. `say` : ce qu'elle affiche avant. */
  door?: Condition;
}
export interface Floor {
  name?: string; floor: string; floor2?: string; wall: string; rows: string[];
  /** Lettres propres a cet etage. */
  keys?: Record<string, string>;
  /** Ce qu'on lit ou trouve en examinant un meuble, par lettre. */
  looks?: Record<string, string[] | Command[]>;
  people?: Resident[];
  /** Objets poses en plus, sur une table par exemple : [meuble, x, y, hauteur]. */
  extra?: [string, number, number, number][];
  /** Etage ferme a l'ascenseur tant que la condition n'est pas remplie. */
  needs?: Condition; refuse?: string;
  /** Salle obscure : seuls les meubles qui brillent (`glow`) et les abords des personnages sont eclaires. */
  dark?: boolean;
  /** Mecanismes d'arene dans la piece : voir world/puzzle.ts. */
  works?: Partial<Pick<GameMap, 'arcs' | 'coils' | 'sinks' | 'gates' | 'lamps' | 'decor'>>;
}
export interface Building { name: string; floors: Record<string, Floor> }

const lines = (say: string[]): Command[] => say.map(text => ({ say: text }));
const isFloor = (c: string | undefined) => c === '.' || c === ',';
export const floorId = (id: string, level: number): string => level ? `${id}/${level}` : id;
const label = (n: number) => n === 0 ? 'Rez-de-chaussée' : n < 0 ? n === -1 ? 'Sous-sol' : `Sous-sol ${-n}` : n === 1 ? '1er étage' : `${n}e étage`;

function person(map: string, key: string, r: Resident, x: number, y: number): Npc {
  const { say = [], gift, after, duel, ask, no, find, count, pokemon, foe, door, ...rest } = r, base = { id: `${map}.${key}`, char: pokemon ? followerSheet({ species: pokemon, gender: 'M', shiny: false }) : 'pl14', dir: 'down' as Dir, ...pokemon ? { cry: pokemon } : {}, ...rest, x, y };
  if (find) {
    const flag = `objet.${map}.${find}`;
    return { ...base, char: 'pl85', when: { not: { flag } }, script: [{ set: flag }, { find, ...count ? { count } : {} }] };
  }
  if (door) return { ...base, char: r.char ?? 'porte', when: { not: door }, script: lines(say) };
  if (foe) return { ...base, char: r.char ?? (trainersJson as Trainer[]).find(t => t.id === foe)?.char ?? 'template', trainer: foe, sight: r.sight ?? { range: 4 } };
  if (duel) {
    const t = (trainersJson as Trainer[]).find(o => o.id === duel), after = { flag: `battu.${duel}` };
    if (!t) throw new Error(`${map} : dresseur inconnu ${duel}`);
    return { ...base, char: r.char ?? t.char, script: [...lines(say), { if: after, then: scriptFor(t), else: [{ ask: ask ?? 'On fait un combat ?', options: [{ text: 'Relever le défi', then: scriptFor(t) }, { text: 'Pas maintenant', then: lines([no ?? 'Comme tu veux. Je ne bouge pas d’ici.']) }] }] }] };
  }
  if (gift) {
    const flag = `cadeau.${base.id}`;
    return { ...base, script: [{ if: { flag }, then: lines(after ?? say), else: [...lines(say), { set: flag }, 'mon' in gift ? { mon: gift.mon, level: gift.level } : { find: gift.item, ...gift.count ? { count: gift.count } : {} }] }] };
  }
  return { ...base, script: rest.script ?? lines(say) };
}

/** Une map par etage. Le rez-de-chaussee porte le nom du batiment. */
export function build(id: string, b: Building): GameMap[] {
  const levels = Object.keys(b.floors).map(Number).sort((a, c) => a - c);
  return levels.map(level => {
    const f = b.floors[level], map = floorId(id, level), width = Math.max(...f.rows.map(r => r.length)), height = f.rows.length, rows = f.rows.map(r => [...r.padEnd(width)]);
    const fail = (why: string): never => { throw new Error(`${map} : ${why}`); };
    const props: Prop[] = [], npcs: Npc[] = [], exits: { x: number; y: number }[] = [], plan = rows.map(r => r.map(c => '=., '.includes(c) ? c : ''));
    const used = new Set<string>();
    rows.forEach((r, y) => r.forEach((c, x) => {
      if ('=., '.includes(c) || used.has(`${x},${y}`)) return;
      if (c === 'E') { exits.push({ x, y }); return; }
      if (c >= '1' && c <= '9') { npcs.push(person(map, c, f.people?.[+c - 1] ?? fail(`personne ${c} inconnue`), x, y)); return; }
      const model = f.keys?.[c] ?? KEYS[c], k = FURNITURE[model] ?? fail(`lettre « ${c} » inconnue en ${x},${y}`), look = f.looks?.[c];
      for (let b = y; b < y + k.h; b++) for (let a = x; a < x + k.w; a++) {
        if (rows[b]?.[a] !== c) fail(`${k.name} (${c}) incomplet en ${x},${y}`);
        used.add(`${a},${b}`);
        plan[b][a] = k.lift ? 'A' : k.way === 'up' ? 'P' : k.wall ? '=' : k.stairs === -1 ? ' ' : '';
      }
      props.push({ model, x, y, ...look ? { script: typeof look[0] === 'string' ? lines(look as string[]) : look as Command[] } : {} });
    }));
    if (f.people && npcs.length !== f.people.length) fail(`${npcs.length} personnes placées sur ${f.people.length}`);
    for (const [model, x, y, z] of f.extra ?? []) { const s = (FURNITURE[model] ?? fail(`meuble ${model} inconnu`)).shift ?? [0, 0, 0]; props.push({ model, x, y, shift: [s[0], s[1] + z, s[2]], top: true }); }
    // Sous un meuble ou un habitant, le sol de la case voisine.
    plan.forEach((r, y) => r.forEach((c, x) => { if (!c) { const near = [r[x - 1], plan[y - 1]?.[x], rows[y][x + 1], rows[y + 1]?.[x]].filter(isFloor); r[x] = near.filter(n => n === ',').length * 2 > near.length ? ',' : near.length ? near.includes('.') ? '.' : ',' : '.'; } }));
    const same = (c: string) => Array<string>(height).fill(c.repeat(width)), up = props.find(p => FURNITURE[p.model].stairs === -1) ?? props.find(p => FURNITURE[p.model].stairs), lift = props.find(p => FURNITURE[p.model].lift);
    const start = level === 0 ? exits[0] && { ...exits[0], dir: 'up' as Dir } : up ? landing(up) : lift && landing(lift);
    if (!start) return fail('aucune entrée');
    const out: GameMap = {
      id: map, name: f.name ?? (levels.length > 1 && level ? `${b.name}, ${label(level).toLowerCase()}` : b.name), width, height, terrain: plan.map(r => r.map(c => isFloor(c) ? '.' : 'o').join('')), heights: same('0'), biomes: same('C'), cover: same('.'), areas: same('.'), areaNames: {}, places: [],
      props, npcs, exits, spawns: [{ id: 'entree', name: 'Entrée', description: '', ...start }], arena: 'interieur', house: { floor: f.floor, floor2: f.floor2 ?? f.floor, wall: f.wall, rows: plan.map(r => r.join('')) },
      ...f.works,
    };
    if (f.dark) out.lamps = [...f.works?.lamps ?? [], ...props.flatMap(p => { const g = FURNITURE[p.model].glow; return g ? [{ x: p.x, y: p.y, r: g }] : []; })];
    // L'ascenseur dessert tous les etages qui en ont un. Une piece peut en avoir deux, de part et d'autre.
    const stops = levels.filter(n => n !== level && b.floors[n].rows.some(r => r.includes('A')));
    for (const lift of props.filter(p => FURNITURE[p.model].lift)) {
      lift.script = [{ ask: 'Quel étage ?', options: [...stops.map(n => { const { needs, refuse } = b.floors[n], go: Command[] = [{ go: floorId(id, n) }]; return { text: label(n), then: needs ? [{ if: needs, then: go, else: lines([refuse ?? 'Cet étage est fermé.']) }] : go }; }), { text: 'Rester ici', then: [] }] }];
    }
    return out;
  });
}

/** Case ou l'on arrive par un escalier ou un ascenseur. */
export function landing(p: Prop): { x: number; y: number; dir: Dir } {
  const { stairs, way, w, h } = FURNITURE[p.model];
  // Portail du fond : on arrive devant, face a la piece. Escalier d'honneur du bas : juste au-dessus, face au fond.
  if (way) return way === 'up' ? { x: p.x + (w - 1 >> 1), y: p.y + h, dir: 'down' } : { x: p.x + (w - 1 >> 1), y: p.y - 1, dir: 'up' };
  return stairs === 1 ? { x: p.x - 1, y: p.y + 1, dir: 'left' } : stairs ? { x: p.x + 2, y: p.y + 1, dir: 'right' } : { x: p.x, y: p.y + 1, dir: 'down' };
}
