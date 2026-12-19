/**
 * Construit packs/hydrogen.pack depuis roms/ : `node tools/rom/build-pack.ts`.
 * Format : u32 (taille de l'index), index JSON { chemin: [position, taille] }, donnees.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { openRoms, program } from './nds.ts';
import { Image, readPng } from './image.ts';
import { Dex } from '@pkmn/sim';
import { backdrop, platform, readTextures, gen4Battle, gen5Battle, readPalette, tiled, type TextureSet } from './sprites.ts';
import { biomeTextures } from './biomes.ts';
import { allTracks } from '../../src/audio/soundtrack.ts';
import { decodeWave, Player } from '../../src/audio/synth.ts';
import { Sdat } from './sound.ts';
import { readLand, readModel, type Mesh } from './model.ts';

const root = path.resolve(import.meta.dirname, '../..');
const roms = openRoms(path.join(root, 'roms'));
const need = (g: 'platinum' | 'soulsilver' | 'white') => {
  const r = roms.get(g);
  if (!r) throw new Error(`ROM manquante dans roms/ : ${g}`);
  return r;
};
const pt = need('platinum'), ss = need('soulsilver'), wh = need('white');
const files = new Map<string, Buffer>();
// Numero lu par le jeu : toujours le dernier de content/pack.json, a augmenter des que le contenu du pack change.
const { version } = (JSON.parse(fs.readFileSync(path.join(root, 'content/pack.json'), 'utf8')) as { versions: { version: number }[] }).versions.at(-1)!;
files.set('data/pack.json', Buffer.from(JSON.stringify({ version })));
// Jeton d'envoi des resumes (tache 011) : seulement dans le pack, donne en prive. Ne jamais l'afficher.
const secret = path.join(root, 'packs/data/stats-token.txt'), token = fs.existsSync(secret) ? fs.readFileSync(secret, 'utf8').trim() : '';
if (!/^github_pat_\w+$/.test(token)) throw new Error('Jeton « joueurs » absent ou mal copié : packs/data/stats-token.txt (voir .work/tasks/011-stats-joueurs.md)');
files.set('data/stats-token.txt', Buffer.from(token));

/** Sols, falaises et arbres de chaque biome (voir biomes.ts). */
function terrain(): void {
  const sets = pt.narc('fielddata/areadata/area_map_tex/map_tex_set.narc').map(readTextures);
  const lands = pt.narc('fielddata/land_data/land_data.narc').map(b => readModel(readLand(b).model));
  // La palette d'une texture n'est connue que par les maps qui l'utilisent, et peut changer d'un jeu a l'autre.
  const palettes = new Map<string, string>();
  for (const meshes of lands) {
    const used = new Set(meshes.map(m => m.texture));
    sets.forEach((s, i) => {
      const own = new Set(s.textures.map(x => x.name));
      if ([...used].every(n => own.has(n))) for (const m of meshes) if (!palettes.has(`${i}/${m.texture}`)) palettes.set(`${i}/${m.texture}`, m.palette);
    });
    for (const m of meshes) if (!palettes.has(m.texture)) palettes.set(m.texture, m.palette);
  }
  const textures = biomeTextures((name, i) => {
    const t = sets[i].textures.find(x => x.name === name);
    if (!t) throw new Error(`Texture ${name} absente du jeu ${i}`);
    return t.image(palettes.get(`${i}/${name}`) ?? palettes.get(name) ?? 0);
  });
  for (const [name, img] of textures) files.set(`sol/${name}.png`, img.png());
}

/** Pieces d'origine de Platine : bloc de land_data et jeu de textures. */
function rooms(): void {
  const sets = pt.narc('fielddata/areadata/area_map_tex/map_tex_set.narc'), lands = pt.narc('fielddata/land_data/land_data.narc');
  for (const [name, [land, set]] of Object.entries({ centre: [191, 5], boutique: [190, 21] })) model(`interieur/${name}`, readLand(lands[land]).model, readTextures(sets[set]));
}

const round = (v: number[], k: number) => v.map(n => Math.round(n * k) / k);

function buildings(): void {
  pt.narc('fielddata/build_model/build_model.narc').forEach((b, id) => model(`building/${id}`, b, readTextures(b)));
}

function model(dir: string, b: Buffer, set: TextureSet): void {
    const done = new Set<string>();
    const meshes = readModel(b).filter(m => m.pos.length).map((m: Mesh) => {
      const tex = set.textures.find(t => t.name === m.texture);
      const key = `${m.texture}-${m.palette}`;
      if (tex && !done.has(key)) { files.set(`${dir}/${key}.png`, tex.image(m.palette).png()); done.add(key); }
      return { ...m, texture: tex ? key : '', palette: undefined, size: tex ? [tex.w, tex.h] : [1, 1],
        pos: round(m.pos, 100), uv: round(m.uv, 100), color: round(m.color, 100) };
    });
    files.set(`${dir}/model.json`, zlib.gzipSync(JSON.stringify(meshes)));
}

/** Toutes les poses d'un personnage, cote a cote. */
const frameNo = (name: string) => Number(/\.(\d+)$/.exec(name)?.[1] ?? 0);

function strip(set: TextureSet, palette: number): Image {
  // Le dictionnaire est alphabetique (.1, .10, .2) : on retablit l'ordre des poses.
  set.textures.sort((a, b) => frameNo(a.name) - frameNo(b.name));
  const w = Math.max(...set.textures.map(t => t.w)), h = Math.max(...set.textures.map(t => t.h));
  const img = new Image(w * set.textures.length, h);
  set.textures.forEach((t, i) => img.blit(t.image(Math.min(palette, set.palettes.length - 1)), i * w, 0));
  return img;
}

/** Sprite de combat reduit a la taille d'un suiveur : chaque pixel prend la couleur la plus presente dans sa zone. */
function shrink(src: Image): Image {
  const solid = (x: number, y: number) => src.px[(y * src.w + x) * 4 + 3] > 0;
  let [x0, y0, x1, y1] = [src.w, src.h, 0, 0];
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) if (solid(x, y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
  const k = Math.min(0.5, 31 / Math.max(x1 - x0, y1 - y0)), out = new Image(Math.max(1, Math.round((x1 - x0) * k)), Math.max(1, Math.round((y1 - y0) * k)));
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) {
    const votes = new Map<number, number>();
    let n = 0, full = 0;
    for (let v = Math.floor(y0 + y / k); v < y0 + (y + 1) / k; v++) for (let u = Math.floor(x0 + x / k); u < x0 + (x + 1) / k; u++) {
      n++;
      if (u >= src.w || v >= src.h || !solid(u, v)) continue;
      full++;
      const i = (v * src.w + u) * 4, c = src.px[i] << 16 | src.px[i + 1] << 8 | src.px[i + 2];
      // Les contours sombres comptent un peu plus : ils gardent le dessin lisible.
      votes.set(c, (votes.get(c) ?? 0) + (src.px[i] + src.px[i + 1] + src.px[i + 2] < 200 ? 1.3 : 1));
    }
    if (full * 2 < n) continue;
    const [c] = [...votes].sort((a, b) => b[1] - a[1])[0];
    out.set(x, y, [c >> 16, c >> 8 & 255, c & 255]);
  }
  return out;
}
function flip(src: Image): Image {
  const out = new Image(src.w, src.h);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const i = (y * src.w + x) * 4; if (src.px[i + 3]) out.set(src.w - 1 - x, y, [src.px[i], src.px[i + 1], src.px[i + 2]]); }
  return out;
}

/** Personnages de Blanche retenus : metiers et dresseurs absents de Platine, Champions, musiciens. */
const WHITE = [13, 14, 20, 21, 30, 34, 35, 36, 37, 40, 41, 42, 43, 44, 47, 48, 51, 53, 54, 57, 58, 59, 60, 61, 62, 64, 65, 67, 68, 69, 70, 71, 72, 75, 76, 77, 78, 79, 82, 88, 89,
  90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 103, 104, 106, 109, 110, 111, 112, 133, 134, 144, 146, 147, 148, 149, 151, 158, 159, 160, 163, 166, 171, 180];
/** Objets de SoulSilver ranges parmi les personnages. */
const THINGS = new Set([111, 183, 186, 195, 196, 197, 198, 199, 200, 224, 228, 229, 230, 231]);

/** Personnages des deux autres jeux, remis dans l'ordre de Platine : haut, bas, gauche, droite, quatre poses chacun. */
function outsiders(add: (key: string, b: Buffer, palette: number) => void): void {
  const known = new Set([...files].filter(([k]) => k.startsWith('char/pl')).map(([, b]) => b.toString('base64')));
  ss.narc('a/0/8/1').slice(0, 297).forEach((b, i) => {
    if (THINGS.has(i) || b.toString('latin1', 0, 4) !== 'BTX0') return;
    const set = readTextures(b), img = strip(set, 0).png().toString('base64');
    if (set.textures.length < 16 || set.textures[0].w !== 32 || known.has(img)) return;
    known.add(img);
    add(`ss${i}`, b, 0);
  });
  // Monture des heros de SoulSilver : quatre images seulement, ecartees par le filtre ci-dessus.
  for (const i of [73, 74]) add(`ss${i}`, ss.narc('a/0/8/1')[i], 0);
  const people = wh.narc('a/0/4/9');
  for (const i of [...WHITE, ...HEROES]) add(`bl${i}`, people[i], 0);
}

/** Protagonistes de Blanche : marche et course, velo, surf, peche. */
const HEROES = [6, 7, 8, 9, 10, 11, 156, 157];
const STRIDE = (at: number) => [0, 3, 6, 9].flatMap(d => [at + d, at + d + 1, at + d, at + d + 2]);
const HERO_POSES: Record<number, number[]> = {
  6: [...STRIDE(0), ...STRIDE(12)], 9: [...STRIDE(0), ...STRIDE(12)], 7: STRIDE(0), 10: STRIDE(0),
  156: [0, 9, 10, 11, 1, 2, 3, 4, 5, 6, 7, 8, -5, -6, -7, -8], 157: [0, 9, 10, 11, 1, 2, 3, 4, 5, 6, 7, 8, -5, -6, -7, -8],
};

/** Poses de Blanche. A 7 images, la droite est le miroir de la gauche, comme un pas sur deux de face et de dos. Negatif : miroir. */
const POSES: Record<number, number[]> = {
  7: [0, 1, 0, -1, 2, 3, 2, -3, 4, 5, 4, 6, -4, -5, -4, -6],
  12: [0, 1, 0, 2, 3, 4, 3, 5, 6, 7, 6, 8, 9, 10, 9, 11],
};

function characters(): void {
  const index: Record<string, { name: string; w: number; h: number; frames: number }> = {};
  const add = (key: string, b: Buffer, palette: number) => {
    if (b.toString('latin1', 0, 4) !== 'BTX0') return;
    const set = readTextures(b), raw = strip(set, palette), n = set.textures.length, w = raw.w / n, hero = key.startsWith('bl') && HEROES.includes(+key.slice(2)), poses = hero ? HERO_POSES[+key.slice(2)] ?? null : key.startsWith('bl') ? POSES[n === 9 ? 7 : n] : null;
    if (key.startsWith('bl') && !poses && !hero) throw new Error(`Personnage ${key} : ${n} poses`);
    let img = raw;
    if (poses) {
      img = new Image(w * poses.length, raw.h);
      // Les images de peche font 64 de haut : on retire le vide sous les pieds.
      if (raw.h === 64) img = new Image(w * poses.length, 51);
      poses.forEach((p, i) => { const one = new Image(w, raw.h); one.blit(raw, -Math.abs(p) * w, 0); img.blit(p < 0 ? flip(one) : one, i * w, 0); });
    }
    files.set(`char/${key}.png`, img.png());
    index[key] = { name: set.textures[0].name.replace(/\.\d+$/, ''), w, h: img.h, frames: img.w / w };
  };
  pt.narc('data/mmodel/mmodel.narc').forEach((b, i) => add(`pl${i}`, b, 0));
  outsiders(add);
  ss.narc('a/0/8/1').forEach((b, i) => {
    if (i < 297 || b.toString('latin1', 0, 4) !== 'BTX0') return;
    add(`follow${i - 296}`, b, 0); add(`follow${i - 296}s`, b, 1);
  });
  const g5 = wh.narc('a/0/0/4');
  for (let id = 494; id <= 649; id++) for (const shiny of [0, 1]) {
    const f = g5.slice(id * 20, id * 20 + 20), pal = readPalette(f[18 + shiny]), pick = (...n: number[]) => gen5Battle(f[n.find(k => f[k].length >= 64)!], pal);
    const front = shrink(pick(0, 1)), back = shrink(pick(9, 10)), side = flip(front), img = new Image(32 * 8, 32), key = `follow5-${id}${shiny ? 's' : ''}`;
    // Haut, bas, gauche, droite ; deux poses, la seconde un pixel plus haut.
    [back, front, front, side].forEach((p, d) => [0, 1].forEach(n => img.blit(p, (d * 2 + n) * 32 + (32 - p.w >> 1), 32 - p.h - n)));
    files.set(`char/${key}.png`, img.png());
    index[key] = { name: key, w: 32, h: 32, frames: 8 };
  }
  // Silhouette grise marquee d'un point d'interrogation : personnages importants pas encore dessines.
  const base = readTextures(pt.narc('data/mmodel/mmodel.narc')[66]), shape = strip(base, 0), w = shape.w / base.textures.length;
  const MARK = ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'];
  for (let i = 0; i < shape.w * shape.h; i++) if (shape.px[i * 4 + 3]) {
    const l = (shape.px[i * 4] + shape.px[i * 4 + 1] + shape.px[i * 4 + 2]) / 765;
    shape.set(i % shape.w, i / shape.w | 0, [70 + l * 90, 74 + l * 92, 88 + l * 100]);
  }
  for (let n = 0; n < base.textures.length; n++) MARK.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') shape.set(n * w + (w >> 1) - 3 + x, shape.h - 15 + y, [255, 226, 96]); }));
  files.set('char/template.png', shape.png());
  index.template = { name: 'template', w, h: shape.h, frames: base.textures.length };
  files.set('char/index.json', Buffer.from(JSON.stringify(index)));
}

/** Lignes vides sous les pieds, pour poser le Pokemon sur sa plateforme. */
function padOf(img: Image): number {
  let pad = 0;
  while (pad < img.h && !Array.from({ length: img.w }, (_, x) => img.px[((img.h - 1 - pad) * img.w + x) * 4 + 3]).some(Boolean)) pad++;
  return pad;
}

/** Mega-Evolutions : dessins de la communaute, ranges a la main dans packs/megas/ (voir .work/tasks/035). Sans eux, le jeu montre la forme de base. */
function megas(pads: Record<string, number>): void {
  const dir = path.join(root, 'packs/megas'), dex = Dex.forGen(6);
  if (!fs.existsSync(dir)) { console.warn('packs/megas absent : pas de Mega-Evolutions dans ce pack'); return; }
  for (const s of dex.species.all().filter(s => s.isMega && s.num <= 649 && s.gen === 6 && s.num > 0)) for (const view of ['front', 'back']) for (const shiny of ['', '-s']) {
    const from = readPng(fs.readFileSync(path.join(dir, `gen5${view === 'back' ? '-back' : ''}${shiny && '-shiny'}/${s.spriteid}.png`))), img = new Image(96, 96);
    img.blit(from, (96 - from.w) >> 1, 96 - from.h);
    files.set(`battle/mega-${s.id}-${view}${shiny}.png`, img.png());
    if (shiny) continue;
    // Les plus grands descendent un peu sur leur plateforme : sinon leur tete sort de l'ecran.
    const pad = padOf(img), top = img.px.findIndex((v, i) => i % 4 === 3 && v > 0) / 4 / img.w | 0;
    pads[`mega-${s.id}-${view}`] = pad + (view === 'front' ? Math.max(0, Math.min(16, 96 - top - pad - 64)) : 0);
  }
  for (const [id, it] of Object.entries(JSON.parse(fs.readFileSync(path.join(root, 'content/items.json'), 'utf8')) as Record<string, { num: number; mega?: string }>))
    if (it.mega || id === 'megaring') files.set(`icone/objet/${it.num}.png`, fs.readFileSync(path.join(dir, `objets/${id}.png`)));
}

function battlers(): void {
  const pads: Record<string, number> = {};
  const g4 = pt.narc('poketool/pokegra/pl_pokegra.narc'), g5 = wh.narc('a/0/0/4');
  for (let id = 1; id <= 649; id++) {
    const g = id <= 493 ? g4.slice(id * 6, id * 6 + 6) : g5.slice(id * 20, id * 20 + 20);
    // [image male, image femelle] pour la face et le dos ; l'une des deux peut etre absente.
    const views = id <= 493 ? { front: [3, 2], back: [1, 0] } : { front: [0, 1], back: [9, 10] };
    const pals = id <= 493 ? [4, 5] : [18, 19];
    for (const [view, sexes] of Object.entries(views)) sexes.forEach((f, sex) => {
      if (g[f].length < 64) return;
      pals.forEach((p, shiny) => {
        const pal = readPalette(g[p]);
        const img = id <= 493 ? gen4Battle(g[f], pal) : gen5Battle(g[f], pal);
        files.set(`battle/${id}-${view}${sex ? '-f' : ''}${shiny ? '-s' : ''}.png`, img.png());
        // Vide sous les pieds, pour poser le Pokemon sur sa plateforme.
        let pad = 0;
        while (pad < img.h && !Array.from({ length: img.h }, (_, x) => img.px[((img.h - 1 - pad) * img.w + x) * 4 + 3]).some(Boolean)) pad++;
        if (!shiny) pads[`${id}-${view}${sex ? '-f' : ''}`] = pad;
      });
    });
  }
  megas(pads);
  files.set('battle/pads.json', Buffer.from(JSON.stringify(pads)));
}

/** Petites icones des menus : Pokemon (deux poses, l'une sous l'autre) et objets, rangees par numero. */
function icons(): void {
  // Ou chaque jeu range la palette des icones de Pokemon, et les images des objets.
  const MONS_PT = 985096, MONS_WH = 631820, ITEMS = 986444;
  const code = program(pt), code5 = program(wh);
  const g4 = pt.narc('poketool/icongra/pl_poke_icon.narc'), g5 = wh.narc('a/0/0/7'), pal4 = readPalette(g4[0]), pal5 = readPalette(g5[0]);
  for (let id = 1; id <= 649; id++) {
    const old = id <= 493, p = (old ? code[MONS_PT + id] : code5[MONS_WH + id] & 15) * 16;
    if (p > 32) throw new Error(`Palette d'icone ${id}`);
    files.set(`icone/mon/${id}.png`, tiled(old ? g4[7 + id] : g5[7 + id * 2], (old ? pal4 : pal5).slice(p, p + 16), 4).png());
  }
  const art = pt.narc('itemtool/itemdata/item_icon.narc');
  for (let num = 1; num <= 467; num++) {
    const at = ITEMS + num * 8, image = code.readUInt16LE(at + 2), palette = code.readUInt16LE(at + 4);
    // Le dessin occupe le coin de 24x24 d'un bloc de 32.
    const icon = new Image(24, 24);
    icon.blit(tiled(art[image], readPalette(art[palette]), 4), 0, 0);
    files.set(`icone/objet/${num}.png`, icon.png());
  }
}

/** Decors et plateformes de combat : [image, premiere palette], puis jour, soir, nuit. */
function arenas(): void {
  const bg = pt.narc('battle/graphic/pl_batt_bg.narc'), obj = pt.narc('resource/fra/battle_graphic/pl_batt_obj.narc');
  const FONDS = { prairie: [3, 172], mer: [4, 175], ville: [5, 178], foret: [6, 181], montagne: [7, 184], neige: [8, 187], salle: [9, 190], grotte: [12, 199] };
  const SOLS = { herbe: [130, 1], eau: [134, 4], terre: [136, 7], glace: [138, 10], roche: [140, 13], neige: [142, 16], uni: [144, 19], sable: [146, 22], grotte: [150, 28], marais: [152, 31] };
  for (let h = 0; h < 3; h++) {
    for (const [k, [i, p]] of Object.entries(FONDS)) files.set(`arene/fond-${k}-${h}.png`, backdrop(bg[i], readPalette(bg[p + h])).png());
    for (const [k, [i, p]] of Object.entries(SOLS)) files.set(`arene/sol-${k}-${h}.png`, platform(obj[i], readPalette(obj[p + h])).png());
  }
}

/** Musiques de content/music.json : partitions, instruments et echantillons d'origine, joues par src/audio/synth.ts. */
function music(): void {
  const sources: Record<string, Sdat> = { pl: new Sdat(pt.read('data/sound/pl_sound_data.sdat')), ss: new Sdat(ss.read('data/sound/gs_sound_data.sdat')) };
  const table = JSON.parse(fs.readFileSync(path.join(root, 'content/music.json'), 'utf8')), waves = new Map<string, Buffer>();
  // Bruitages des attaques : ceux de Platine portent le numero de l'attaque.
  const moveSounds = sources.pl.list(0).filter(n => /^SEQ_SE_DP_W\d{3}$/.test(n)).map(n => `pl.${n.slice(4)}`);
  const songs = [...new Set([...allTracks(table), ...moveSounds])].flatMap(id => {
    const [game, name] = id.split('.');
    try { return [[id, sources[game].song(`SEQ_${name}`, waves)] as const]; } catch (e) { if (!id.includes('.SE_')) throw e; console.warn(`Bruitage ignore : ${id} (${(e as Error).message})`); return []; }
  });
  const bytes = [...waves.values()], decoded = bytes.map(decodeWave), kept: number[] = [];
  for (const [id, s] of songs) {
    // Les deux jeux n'ont pas le meme volume : on rapproche les morceaux d'un niveau commun. Un bruitage est court.
    const effect = id.includes('.SE_'), p = new Player({ ...s, seq: Buffer.from(s.seq, 'base64'), waves: decoded }, 16000), l = new Float32Array(16000 * (effect ? 4 : 40)), r = new Float32Array(l.length);
    p.render(l, r);
    let sum = 0, n = 0;
    for (let i = 0; i < l.length; i++) { const e = l[i] ** 2 + r[i] ** 2; if (e > 1e-6) { sum += e / 2; n++; } }
    if (!n || sum / n < 0.0004) { if (effect) { console.warn(`Bruitage muet : ${id}`); continue; } throw new Error(`Musique presque muette : ${id}`); }
    files.set(`son/${id}.json`, Buffer.from(JSON.stringify({ ...s, gain: Math.round((effect ? 0.16 : 0.1) / Math.sqrt(sum / n) * 100) / 100 })));
    if (/W\d{3}$/.test(id) && moveSounds.includes(id)) kept.push(Number(id.slice(-3)));
  }
  files.set('data/move-sounds.json', Buffer.from(JSON.stringify(kept)));
  bytes.forEach((b, i) => files.set(`son/onde/${i}`, b));
  // Tous les morceaux que l'editeur peut proposer.
  files.set('data/songs.json', Buffer.from(JSON.stringify(Object.entries(sources).flatMap(([g, s]) => s.songs.map(n => `${g}.${n}`)))));
}

/** Cris des 649 Pokemon, tires de Blanche : une archive d'ondes par espece, dans l'ordre du Pokedex national. */
function cries(): void {
  const s = new Sdat(wh.read('wb_sound_data.sdat')), first = s.list(3).indexOf('WAVE_ARC_PV001'), gains: number[] = [0];
  for (let id = 1; id <= 649; id++) {
    const b = s.firstWave(first + id - 1), w = decodeWave(b);
    if (w.data.length < 500) throw new Error(`Cri trop court : ${id}`);
    let sum = 0;
    for (const v of w.data) sum += (v / 32768) ** 2;
    gains.push(Math.round(0.2 / Math.sqrt(sum / w.data.length) * 100) / 100);
    files.set(`son/cri/${id}`, b);
  }
  files.set('son/cris.json', Buffer.from(JSON.stringify(gains)));
}

function names(): void {
  const f = path.join(root, 'packs/data/names-fr.json');
  if (!fs.existsSync(f)) throw new Error('Lancer d\'abord tools/rom/extract-names.ts (ou `npm run pack`)');
  files.set('data/names-fr.json', fs.readFileSync(f));
}

for (const step of [names, terrain, rooms, buildings, characters, battlers, icons, arenas, music, cries]) {
  const before = files.size;
  step();
  console.log(`${step.name} : ${files.size - before} fichiers`);
}
for (let id = 1; id <= 649; id++) for (const v of ['front', 'back']) for (const s of ['', '-s'])
  if (!files.has(`battle/${id}-${v}${s}.png`) && !files.has(`battle/${id}-${v}-f${s}.png`)) console.warn(`Manquant : ${id} ${v}${s}`);

let at = 0;
const index: Record<string, [number, number]> = {};
for (const [name, b] of files) { index[name] = [at, b.length]; at += b.length; }
const head = Buffer.from(JSON.stringify(index)), size = Buffer.alloc(4);
size.writeUInt32LE(head.length);
fs.mkdirSync(path.join(root, 'packs'), { recursive: true });
fs.writeFileSync(path.join(root, 'packs/hydrogen.pack'), Buffer.concat([size, head, ...files.values()]));
console.log(`packs/hydrogen.pack, version ${version} : ${files.size} fichiers, ${(at / 1048576).toFixed(1)} Mio`);
