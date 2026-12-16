/** Editeur de carte (content/maps/*.json). */
import { useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import type { Command, Dir, Trainer } from '../game/types.ts';
import type { Pack } from '../world/assets.ts';
import { BIOMES, validateMap, type GameMap, type Npc, type PlaceName, type Prop, type Spawn } from '../world/map.ts';
import { Chars } from './chars.tsx';
import { Bar, Find, load, Num, savedAt, SPECIES, store, Text, typing, unsaved } from './kit.tsx';
import { MapDoc, type Clip, type Layer, type Picked, type ThingKind } from './mapdoc.ts';
import { Painter, type View } from './paint.ts';
import { Preview } from './preview.tsx';
import { biomeName, KINDS } from './spawns.tsx';
import { slug } from './teams.tsx';

/** Toutes les cartes de content/maps, les grandes d'abord. */
const NAMES = import.meta.glob<string>('../../content/maps/*.json', { eager: true, import: 'name' }), FIRST = ['atomia', 'souterrain', 'fonds'];
const MAPS: Record<string, string> = Object.fromEntries(Object.entries(NAMES).map(([path, name]) => [path.replace(/^.*\/|\.json$/g, ''), name])
  .sort(([a, x], [b, y]) => (FIRST.indexOf(a) + 1 || 99) - (FIRST.indexOf(b) + 1 || 99) || x.localeCompare(y, 'fr')));
const TERRAIN_NAMES: Record<string, string> = {
  '.': 'Sol nu', ',': 'Chemin', t: 'Hautes herbes', f: 'Fleurs', '~': 'Eau', b: 'Plage', '=': 'Pont', l: 'Lave', o: 'Vide',
  '^': 'Escalier montant vers le haut', v: 'Escalier montant vers le bas', '<': 'Escalier montant vers la gauche', '>': 'Escalier montant vers la droite',
};
const COVER_NAMES: Record<string, string> = { '.': 'Rien (gomme)', A: 'Arbre', B: 'Grand arbre', R: 'Rocher', b: 'Buisson ou caillou', '#': 'Mur invisible' };
const LAYER_NAMES: Record<Layer, string> = { terrain: 'Terrain', cover: 'Obstacles', heights: 'Hauteur', biomes: 'Biome', areas: 'Lieu' };
const TOOLS = { brush: 'Pinceau', rect: 'Rectangle', fill: 'Remplir', select: 'Sélection', things: 'Objets' };
type Tool = keyof typeof TOOLS;
const DIR_NAMES: Record<Dir, string> = { up: 'haut', down: 'bas', left: 'gauche', right: 'droite' };
const THING_NAMES: Record<ThingKind, string> = { props: 'Bâtiment ou décor', npcs: 'Personnage', spawns: 'Point de départ', places: 'Nom sur la carte' };
const PLACE_KINDS: Record<PlaceName['kind'], string> = { town: 'Ville', gym: 'Ville avec arène', gate: 'Poste de passage', place: 'Lieu' };

type Drag = { kind: 'pan'; x: number; y: number; view: View; moved: boolean; pick: boolean } | { kind: 'paint'; last: [number, number]; done: Set<number> } | { kind: 'box'; from: [number, number] } | { kind: 'move'; dx: number; dy: number } | null;

export function MapEditor({ pack }: { pack: Pack }) {
  const [id, setId] = useState('atomia'), [doc, setDoc] = useState<MapDoc | null>(null), [trainers, setTrainers] = useState<Trainer[]>([]), [status, setStatus] = useState('Chargement...');
  const file = `maps/${id}.json`;
  useEffect(() => { load<Trainer[]>('trainers.json').then(setTrainers, () => undefined); }, []);
  useEffect(() => { setDoc(null); load<GameMap>(file).then(m => { setDoc(new MapDoc(m)); setStatus(''); }, e => setStatus(e.message)); }, [id]);
  const change = (next: string) => {
    if (unsaved.has(file) && !confirm('Cette carte a des modifications non enregistrées. Les abandonner ?')) return;
    unsaved.delete(file);
    setId(next);
  };
  const choose = <select aria-label="Carte" value={id} onChange={e => { change(e.currentTarget.value); e.currentTarget.value = id; }}>{Object.entries(MAPS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>;
  return doc ? <Editor key={id} {...{ pack, doc, file, id, trainers, choose }} /> : <p>{status}</p>;
}

function Editor({ pack, doc, file, id, trainers, choose }: { pack: Pack; doc: MapDoc; file: string; id: string; trainers: Trainer[]; choose: preact.ComponentChildren }) {
  const canvas = useRef<HTMLCanvasElement>(null), drag = useRef<Drag>(null), hover = useRef<[number, number] | null>(null), space = useRef(false);
  const start = doc.things.spawns[0] ?? { x: doc.w >> 1, y: doc.h >> 1 };
  const view = useRef<View>({ scale: 20, x: start.x - 20, y: start.y - 15 });
  const [layer, setLayer] = useState<Layer>('terrain'), [tool, setTool] = useState<Tool>('brush'), [size, setSize] = useState(1);
  const [value, setValue] = useState<Record<Layer, string>>({ terrain: ',', cover: 'A', heights: '+', biomes: 'g', areas: '.' });
  const [box, setBox] = useState<[number, number, number, number] | null>(null), [clip, setClip] = useState<Clip | null>(null), [pasting, setPasting] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null), [adding, setAdding] = useState<{ kind: ThingKind; model: string } | null>(null);
  const [at, setAt] = useState<[number, number]>([start.x, start.y]), [show3d, setShow3d] = useState(true), [status, setStatus] = useState(''), [errors, setErrors] = useState<string[] | null>(null);
  const [version, bump] = useReducer((n: number, _: void) => n + 1, 0), where = useRef<HTMLSpanElement>(null), frame = useRef(0);

  // Toujours la derniere version de l'etat, pour les gestes en cours.
  const now = useRef({ layer, tool, size, value, box, clip, pasting, picked, adding, version });
  now.current = { layer, tool, size, value, box, clip, pasting, picked, adding, version };
  const painter = useMemo(() => new Painter(pack, KINDS, () => redraw()), [pack]);
  const redraw = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const g = canvas.current?.getContext('2d'), s = now.current;
      if (g) painter.draw(g, doc, s.version, view.current, { layer: s.tool === 'things' || s.tool === 'select' ? null : s.layer, hover: hover.current, size: s.pasting || s.tool !== 'brush' ? 1 : s.size, box: s.box, clip: s.pasting ? s.clip : null, picked: s.picked });
    });
  };
  useEffect(redraw);
  useEffect(() => {
    const c = canvas.current!, o = new ResizeObserver(() => { c.width = c.clientWidth; c.height = c.clientHeight; redraw(); });
    o.observe(c);
    return () => { o.disconnect(); cancelAnimationFrame(frame.current); };
  }, []);

  /** A appeler apres toute modification. */
  const changed = (did = true) => { if (!did) return redraw(); unsaved.add(file); setStatus(''); setErrors(null); bump(); };
  const history = (f: () => boolean) => { setPicked(null); changed(f()); };
  const save = async () => {
    const map: GameMap = { ...doc.toMap(), edited: true };
    try { await store(file, map); doc.dirty = false; unsaved.delete(file); setStatus(savedAt()); } catch (e) { setStatus((e as Error).message); }
    bump();
    setTimeout(() => setErrors(check(map)), 30);
  };
  const check = (map: GameMap) => {
    const list = validateMap(map, KINDS), known = new Set(trainers.map(t => t.id));
    for (const n of map.npcs) if (n.trainer && trainers.length && !known.has(n.trainer)) list.push(`PNJ ${n.id} : dresseur « ${n.trainer} » inconnu`);
    return list;
  };
  const cell = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = canvas.current!.getBoundingClientRect(), v = view.current;
    return [Math.floor(v.x + (e.clientX - r.left) / v.scale), Math.floor(v.y + (e.clientY - r.top) / v.scale)];
  };
  const center = (x: number, y: number, scale = Math.max(view.current.scale, 16)) => {
    const c = canvas.current!;
    view.current = { scale, x: x - c.width / scale / 2, y: y - c.height / scale / 2 };
    setAt([x, y]);
    redraw();
  };

  const stamp = (x: number, y: number, done?: Set<number>) => {
    const { layer: l, value: v } = now.current, k = y * doc.w + x;
    if (!doc.inside(x, y) || done?.has(k)) return;
    done?.add(k);
    if (l === 'heights' && (v.heights === '+' || v.heights === '-')) doc.raise(x, y, v.heights === '+' ? 1 : -1); else doc.paint(l, x, y, v[l]);
  };
  const dab = (x: number, y: number, done: Set<number>) => { const s = now.current.size, o = s >> 1; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) stamp(x - o + i, y - o + j, done); };
  const sample = ([x, y]: [number, number]) => {
    if (!doc.inside(x, y)) return;
    const { layer: l, tool: t } = now.current;
    if (t === 'things') { setPicked(doc.thingAt(x, y, KINDS)); return; }
    setValue(v => ({ ...v, [l]: l === 'cover' ? doc.coverAt(x, y)?.c ?? '.' : doc.get(l, x, y) }));
  };
  const item = (p: Picked) => doc.things[p.kind][p.index] as { x: number; y: number };

  const add = (x: number, y: number) => {
    const { kind, model } = now.current.adding!, t = doc.things, name = (base: string, list: { id: string }[]) => { let n = 1; while (list.some(q => q.id === `${base}-${n}`)) n++; return `${base}-${n}`; };
    const made = kind === 'props' ? { model, x, y } satisfies Prop : kind === 'npcs' ? { id: name('habitant', t.npcs), char: 'pl2', x, y, dir: 'down', script: [{ say: 'Bonjour {joueur} !' }] } satisfies Npc
      : kind === 'spawns' ? { id: name('depart', t.spawns), name: 'Nouveau départ', description: '', x, y, dir: 'down' } satisfies Spawn : { name: 'Nouveau lieu', x, y, kind: 'place' } satisfies PlaceName;
    changed(doc.edit(() => { (t[kind] as unknown[]).push(made); }));
    setPicked({ kind, index: doc.things[kind].length - 1 });
    setAdding(null);
  };

  const down = (e: PointerEvent) => {
    (document.activeElement as HTMLElement | null)?.blur();
    canvas.current!.setPointerCapture(e.pointerId);
    const c = cell(e), s = now.current;
    if (e.button !== 0 || space.current) { drag.current = { kind: 'pan', x: e.clientX, y: e.clientY, view: { ...view.current }, moved: false, pick: e.button === 2 }; return; }
    if (!doc.inside(...c)) return;
    setAt(c);
    if (s.pasting && s.clip) { const clip = s.clip; changed(doc.edit(() => doc.paste(clip, ...c))); return; }
    if (s.tool === 'brush') { drag.current = { kind: 'paint', last: c, done: new Set() }; doc.begin(); dab(...c, drag.current.done); redraw(); }
    else if (s.tool === 'fill') {
      const cells = doc.region(s.layer, ...c);
      if (!cells.length) { setStatus('Zone trop grande pour être remplie d’un coup : utiliser le rectangle.'); return; }
      changed(doc.edit(() => cells.forEach(([x, y]) => stamp(x, y))));
    } else if (s.tool === 'things') {
      if (s.adding) return add(...c);
      const p = doc.thingAt(...c, KINDS);
      setPicked(p);
      if (p) { const t = item(p); drag.current = { kind: 'move', dx: t.x - c[0], dy: t.y - c[1] }; doc.begin(); }
    } else { drag.current = { kind: 'box', from: c }; setBox([...c, ...c]); }
  };
  const move = (e: PointerEvent) => {
    const c = cell(e), d = drag.current;
    hover.current = doc.inside(...c) ? c : null;
    if (where.current) where.current.textContent = hover.current ? `${c[0]}, ${c[1]} : ${doc.things.areaNames[doc.get('areas', ...c)] ?? ''}, niveau ${parseInt(doc.get('heights', ...c), 36)}` : '';
    if (d?.kind === 'pan') {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true;
      if (d.moved) view.current = { ...d.view, x: d.view.x - (e.clientX - d.x) / d.view.scale, y: d.view.y - (e.clientY - d.y) / d.view.scale };
    } else if (d?.kind === 'paint') {
      // Trait continu, meme si la souris va vite.
      const [x, y] = d.last, n = Math.max(Math.abs(c[0] - x), Math.abs(c[1] - y));
      for (let i = 1; i <= n; i++) dab(Math.round(x + (c[0] - x) * i / n), Math.round(y + (c[1] - y) * i / n), d.done);
      d.last = c;
    } else if (d?.kind === 'box') {
      const x = Math.max(0, Math.min(doc.w - 1, c[0])), y = Math.max(0, Math.min(doc.h - 1, c[1]));
      setBox([Math.min(x, d.from[0]), Math.min(y, d.from[1]), Math.max(x, d.from[0]), Math.max(y, d.from[1])]);
    } else if (d?.kind === 'move' && now.current.picked && doc.inside(...c)) {
      const t = item(now.current.picked);
      t.x = Math.max(0, Math.min(doc.w - 1, c[0] + d.dx)); t.y = Math.max(0, Math.min(doc.h - 1, c[1] + d.dy));
    }
    redraw();
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d?.kind === 'pan') { if (!d.moved && d.pick) sample(cell(e)); }
    else if (d?.kind === 'paint' || d?.kind === 'move') changed(doc.commit());
    else if (d?.kind === 'box' && now.current.tool === 'rect' && now.current.box) {
      const [x0, y0, x1, y1] = now.current.box;
      changed(doc.edit(() => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) stamp(x, y); }));
      setBox(null);
    }
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    const r = canvas.current!.getBoundingClientRect(), v = view.current, mx = (e.clientX - r.left) / v.scale + v.x, my = (e.clientY - r.top) / v.scale + v.y;
    const scale = Math.max(1, Math.min(64, v.scale * (e.deltaY < 0 ? 1.25 : 0.8)));
    view.current = { scale, x: mx - (e.clientX - r.left) / scale, y: my - (e.clientY - r.top) / scale };
    redraw();
  };

  const copy = () => { if (box) { setClip(doc.copy(...box)); setPasting(true); } };
  const remove = () => { if (picked) { changed(doc.edit(() => { doc.things[picked.kind].splice(picked.index, 1); })); setPicked(null); } };
  const shortcuts = useRef({ copy, remove });
  shortcuts.current = { copy, remove };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !typing(e)) { space.current = e.type === 'keydown'; e.preventDefault(); }
      if (e.type !== 'keydown' || typing(e)) return;
      const k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (k === 'c') shortcuts.current.copy();
        else if (k === 'v' && now.current.clip) setPasting(true);
      } else if (k === 'escape') { setPasting(false); setAdding(null); setBox(null); setPicked(null); }
      else if (k === 'delete') shortcuts.current.remove();
    };
    addEventListener('keydown', key); addEventListener('keyup', key);
    return () => { removeEventListener('keydown', key); removeEventListener('keyup', key); };
  }, []);

  const areas = Object.entries(doc.things.areaNames), choices: [string, string][] = layer === 'terrain' ? Object.entries(TERRAIN_NAMES) : layer === 'cover' ? Object.entries(COVER_NAMES)
    : layer === 'biomes' ? Object.entries(BIOMES).map(([k, b]) => [k, biomeName(b)]) : layer === 'areas' ? areas : [['+', 'Monter d’un niveau'], ['-', 'Descendre d’un niveau'], ...Array.from({ length: 13 }, (_, i): [string, string] => [i.toString(36), `Niveau ${i}`])];
  const painting = tool !== 'things' && tool !== 'select';
  const goto = [...doc.things.places.map(p => ({ name: p.name, x: p.x, y: p.y })), ...areas.filter(([, n]) => !doc.things.places.some(p => p.name === n)).flatMap(([c, name]) => {
    for (let y = 0, list: [number, number][] = []; y < doc.h; y++) { for (let x = 0; x < doc.w; x++) if (doc.get('areas', x, y) === c) list.push([x, y]); if (y === doc.h - 1 && list.length) { const [x, v] = list[list.length >> 1]; return [{ name, x, y: v }]; } }
    return [];
  })].sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }));

  return <><Bar doc={{ undo: () => history(() => doc.undo()), redo: () => history(() => doc.redo()), canUndo: doc.canUndo, canRedo: doc.canRedo, dirty: doc.dirty, save, status }}>
    {choose}<select aria-label="Aller à" value="" onChange={e => { const p = goto[Number(e.currentTarget.value)]; e.currentTarget.value = ''; if (p) center(p.x, p.y); }}><option value="">Aller à...</option>{goto.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}</select>
    <button onClick={() => setErrors(check(doc.toMap()))}>Vérifier</button>
    <a class="button" href={`/?ici=${id},${at[0]},${at[1]}`} target="hydrogen" onClick={e => { if (doc.dirty) { e.preventDefault(); const u = e.currentTarget.href, w = window.open('about:blank', 'hydrogen'); void save().then(() => { if (w) w.location.href = u; }); } }}>Jouer ici</a>
  </Bar>
  <div class="mapeditor"><nav>
    <div class="tools">{(Object.keys(TOOLS) as Tool[]).map(t => <button key={t} aria-pressed={tool === t} onClick={() => { setTool(t); setBox(null); setPasting(false); setAdding(null); if (t !== 'things') setPicked(null); }}>{TOOLS[t]}</button>)}</div>
    {painting && <><h3>Calque</h3><div class="tools">{(Object.keys(LAYER_NAMES) as Layer[]).map(l => <button key={l} aria-pressed={layer === l} onClick={() => setLayer(l)}>{LAYER_NAMES[l]}</button>)}</div>
      {tool === 'brush' && <label>Taille du pinceau : {size}<input type="range" aria-label="Taille du pinceau" min={1} max={15} value={size} onInput={e => setSize(Number(e.currentTarget.value))} /></label>}
      <h3>{LAYER_NAMES[layer]}</h3><div class="palette">{choices.map(([k, n]) => <button key={k} aria-pressed={value[layer] === k} onClick={() => setValue({ ...value, [layer]: k })}>{n}</button>)}</div>
      {layer === 'areas' && <><button onClick={() => { const n = prompt('Nom du nouveau lieu ?')?.trim(); if (n) { let c: string | null = null; changed(doc.edit(() => { c = doc.newArea(n); })); if (c) setValue({ ...value, areas: c }); else setStatus('62 lieux au maximum par carte.'); } }}>Nouveau lieu</button>
        <label>Renommer<Text label="Renommer le lieu" value={doc.things.areaNames[value.areas] ?? ''} onSet={v => { if (v.trim()) changed(doc.edit(() => { doc.things.areaNames[value.areas] = v.trim(); })); }} /></label><small>La musique et les taux d’apparition sont rangés par nom de lieu : après un changement de nom, les régler de nouveau.</small></>}
      {layer === 'cover' && <small>Arbres et rochers occupent 2 × 2 cases. Bâtiments et personnages se placent avec l’outil Objets.</small>}
      {layer === 'heights' && <small>Un escalier porte le niveau du bas. On saute d’un rebord d’un niveau, jamais de deux.</small>}
      <small>Clic droit : reprendre ce qui est sous la souris.</small></>}
    {tool === 'select' && <><p>Trace un rectangle, copie-le, puis clique là où le coller.</p><div class="tools"><button disabled={!box} onClick={copy}>Copier</button><button disabled={!clip} aria-pressed={pasting} onClick={() => setPasting(!pasting)}>Coller</button></div>
      <small>Copie le décor (terrain, obstacles, hauteur, biome), sans les bâtiments ni les personnages. Échap pour arrêter de coller.</small></>}
    {tool === 'things' && <><h3>Ajouter</h3><div class="tools">{(['npcs', 'places', 'spawns'] as const).map(k => <button key={k} aria-pressed={adding?.kind === k} onClick={() => setAdding({ kind: k, model: '' })}>{THING_NAMES[k]}</button>)}</div>
      <select aria-label="Ajouter un bâtiment" value={adding?.kind === 'props' ? adding.model : ''} onChange={e => setAdding(e.currentTarget.value ? { kind: 'props', model: e.currentTarget.value } : null)}><option value="">Bâtiment ou décor...</option>{Object.entries(KINDS).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}</select>
      <p>{adding ? 'Clique sur la carte pour le placer.' : 'Clique sur un objet pour le modifier, fais-le glisser pour le déplacer.'}</p>
      {picked && item(picked) && <Inspector key={`${picked.kind}${picked.index}`} {...{ pack, doc, picked, trainers, remove }} edit={f => changed(doc.edit(f))} />}</>}
  </nav>
    <div class="canvas"><canvas ref={canvas} aria-label="Carte" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { hover.current = null; redraw(); }} onWheel={wheel} onContextMenu={e => e.preventDefault()} /><span class="where" ref={where} />
      {errors && <div class="errors" role="alert"><button class="quiet" onClick={() => setErrors(null)}>Fermer</button>{errors.length ? <><b>{errors.length} problème{errors.length > 1 ? 's' : ''}</b><ul>{errors.slice(0, 40).map(e => { const p = /(\d+),(\d+)/.exec(e), n = /^PNJ ([^:]+?)(?: inaccessible| :)/.exec(e), who = n && doc.things.npcs.find(q => q.id === n[1]), xy = p ? [Number(p[1]), Number(p[2])] : who ? [who.x, who.y] : null;
        return <li key={e}>{xy ? <button class="quiet" onClick={() => center(xy[0], xy[1])}>{e}</button> : e}</li>; })}</ul></> : <b>Aucun problème : tout est accessible.</b>}</div>}</div>
    <aside><label class="check"><input type="checkbox" checked={show3d} onChange={e => setShow3d(e.currentTarget.checked)} />Aperçu du jeu</label>{show3d && <Preview pack={pack} doc={doc} kinds={KINDS} version={version} at={at} />}
      <small>L’aperçu montre la dernière case cliquée. Molette : zoom. Clic droit ou Espace enfoncé : déplacer la vue.</small></aside>
  </div></>;
}

function Inspector({ pack, doc, picked, trainers, edit, remove }: { pack: Pack; doc: MapDoc; picked: Picked; trainers: Trainer[]; edit: (f: () => void) => void; remove: () => void }) {
  const { kind, index } = picked, t = doc.things, get = () => doc.things[kind][index];
  const set = (k: string, v: unknown) => edit(() => { const o = get() as unknown as Record<string, unknown>; if (v === undefined || v === '') delete o[k]; else o[k] = v; });
  const dir = (o: { dir: Dir }) => <label>Regarde vers<select value={o.dir} onChange={e => set('dir', e.currentTarget.value)}>{Object.entries(DIR_NAMES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>;
  let body;
  if (kind === 'props') {
    const p = t.props[index], k = KINDS[p.model];
    body = <><label>Modèle<select value={p.model} onChange={e => set('model', e.currentTarget.value)}>{Object.entries(KINDS).map(([m, q]) => <option key={m} value={m}>{q.name}</option>)}</select></label>
      {(k.interior || k.passage) && <label>{k.passage ? 'Passage (même nom sur les deux cartes)' : k.interior === 'maison' ? 'Bâtiment' : k.interior === 'donjon' ? 'Donjon' : 'Ville'}<Text label="Identifiant" value={p.id ?? ''} onSet={v => set('id', slug(v))} /><small>{k.passage ? '' : k.interior === 'donjon' ? 'Mène à donjon-<identifiant> (tools/donjons.ts).' : k.interior === 'maison' ? 'Nom du bâtiment dans content/interieurs.' : 'Donne accès à l’intérieur. Un seul bâtiment de ce type par ville.'}</small></label>}
      {k.interior && <details open={!!p.when}><summary>Porte fermée tant que…</summary><Json label="Condition d’ouverture" value={p.when} onSet={v => set('when', v)} /><small>Exemple : {'{"flag":"chant.fin"}'}. Fermée, la porte lit le texte ci-dessous. Vide : toujours ouverte.</small></details>}
      <details open={!!p.script}><summary>Quand on l’examine</summary><Script value={p.script ?? []} onSet={v => set('script', v.length ? v : undefined)} /></details></>;
  } else if (kind === 'npcs') {
    const n = t.npcs[index];
    body = <><Chars pack={pack} value={n.char} onPick={c => set('char', c)} /><label>Identifiant<Text label="Identifiant" value={n.id} onSet={v => { const s = v.trim(); if (s && !t.npcs.some(q => q.id === s)) set('id', s); }} /></label>{dir(n)}
      <label>Rôle<select value={n.trainer ?? ''} onChange={e => { const id = e.currentTarget.value, tr = trainers.find(q => q.id === id); edit(() => { const o = get() as Npc; if (id) { o.trainer = id; o.char = tr!.char; delete o.script; } else { delete o.trainer; delete o.sight; o.script = [{ say: 'Bonjour {joueur} !' }]; } }); }}>
        <option value="">Habitant</option>{trainers.map(q => <option key={q.id} value={q.id}>Dresseur : {q.class} {q.name} ({q.id})</option>)}</select></label>
      {n.trainer ? <label>Repère le joueur à<Num label="Distance de vue" max={10} value={n.sight?.range ?? 0} onSet={v => set('sight', v ? { ...n.sight, range: v } : undefined)} /> cases<small>0 : il faut lui parler.</small></label> : <Script value={n.script ?? []} onSet={v => set('script', v)} />}
      <label>Porté par (nageur)<Find label="Monture" empty="à pied" options={SPECIES()} value={n.ride ?? ''} onPick={v => set('ride', v || undefined)} /><small>Sous l’eau : le personnage est assis sur ce Pokémon.</small></label>
      <details><summary>Conditions d’apparition</summary><Json label="Condition" value={n.when} onSet={v => set('when', v)} /><small>Exemple : {'{"badges":4}'} ou {'{"not":{"badges":4}}'}. Vide : toujours là.</small></details></>;
  } else if (kind === 'spawns') {
    const s = t.spawns[index];
    body = <><label>Nom<Text label="Nom" value={s.name} onSet={v => set('name', v)} /></label><label>Description<Text label="Description" rows={2} value={s.description} onSet={v => edit(() => { (get() as Spawn).description = v; })} /></label>{dir(s)}</>;
  } else {
    const p = t.places[index];
    body = <><label>Nom<Text label="Nom" value={p.name} onSet={v => set('name', v || p.name)} /></label><label>Genre<select value={p.kind} onChange={e => set('kind', e.currentTarget.value)}>{Object.entries(PLACE_KINDS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label></>;
  }
  return <section class="inspector"><h3>{THING_NAMES[kind]}</h3>{body}<button onClick={remove}>Supprimer</button></section>;
}

/** Repliques simples, une par paragraphe, ou script complet en JSON. */
function Script({ value, onSet }: { value: Command[]; onSet: (s: Command[]) => void }) {
  const simple = value.every(c => 'say' in c), [raw, setRaw] = useState(!simple);
  return <>{raw || !simple ? <Json label="Script" rows={10} value={value} onSet={v => onSet((v ?? []) as Command[])} /> : <label>Répliques<Text label="Répliques" rows={5} value={value.map(c => 'say' in c ? c.say : '').join('\n\n')} onSet={v => onSet(v.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean).map(say => ({ say })))} /><small>Une ligne vide sépare deux bulles.</small></label>}
    {simple && <label class="check"><input type="checkbox" checked={raw} onChange={e => setRaw(e.currentTarget.checked)} />Script complet (cadeaux, quêtes, conditions)</label>}</>;
}

function Json({ value, onSet, label, rows = 4 }: { value: unknown; onSet: (v: unknown) => void; label: string; rows?: number }) {
  const [error, setError] = useState('');
  return <><textarea class="code" aria-label={label} rows={rows} spellcheck={false} value={value === undefined ? '' : JSON.stringify(value, null, 1)} onChange={e => {
    const t = e.currentTarget.value.trim();
    try { const v = t ? JSON.parse(t) as unknown : undefined; setError(''); onSet(v); } catch (x) { setError((x as Error).message); }
  }} />{error && <small class="warn">Non enregistré : {error}</small>}</>;
}
