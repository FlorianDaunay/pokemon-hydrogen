import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Game } from '../game/game.ts';
import { Icon, MonIcon } from './icons.tsx';
import { runaways, runEnd } from '../game/legends.ts';
import { speciesName } from './names.ts';
import type { Pack } from '../world/assets.ts';
import type { Position } from '../game/types.ts';
import { KINDS, MAPS } from '../game/places.ts';
import { World, type PlaceName } from '../world/map.ts';
import { grain, isLit, stops, visited, zoneAt, zoneCells, ZONES, type Stop } from '../game/zones.ts';
import type { Save } from '../game/types.ts';

export const GROUND: Record<string, number[]> = {
  prairie: [104, 200, 120], automne: [214, 140, 62], calcaire: [206, 218, 140], marais: [112, 150, 140], gorge: [186, 160, 120], dorsale: [128, 132, 146],
  cristal: [200, 192, 228], canyon: [206, 148, 102], volcan: [98, 86, 84], neige: [238, 244, 252], ville: [176, 182, 206], sylve: [40, 104, 74], cerisaie: [250, 176, 204], lueur: [64, 150, 160], salar: [236, 228, 220], jungle: [28, 138, 66], mangrove: [104, 122, 70], savane: [226, 188, 92], bambous: [158, 206, 84],
  souterrain: [196, 168, 140], egouts: [132, 176, 160], fonds: [92, 158, 196], 'fonds-roc': [22, 52, 88], 'souterrain-roc': [52, 46, 56],
  recif: [150, 214, 204], varech: [70, 140, 108], abysses: [62, 66, 132], fumeurs: [150, 84, 74], glaces: [190, 226, 244], geode: [146, 136, 214], vase: [124, 128, 90],
  glaciere: [196, 226, 246], mine: [172, 126, 84], magma: [176, 82, 58], racines: [116, 150, 88], bunker: [146, 152, 178],
  'temple-argent': [214, 226, 238], 'temple-argent-roc': [120, 142, 172], 'temple-abysses': [36, 44, 64], 'temple-abysses-roc': [16, 20, 30],
};

/** Vue d'ensemble : un pixel par case, ombree selon le relief. */
export function drawMap(w: World): ImageData {
  const { width: W, height: H } = w.map, img = new ImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = w.terrain(x, y), l = w.level(x, y);
    let c = GROUND[w.biome(x, y)] ?? [128, 128, 136], shade = 1 + (l - w.level(x + 1, y + 1)) * 0.09 + (w.level(x - 1, y - 1) ? (l - w.level(x - 1, y - 1)) * 0.07 : 0);
    if (t === 'water') { c = [72, 158, 214]; shade = 1; }
    else if (t === 'lava') { c = [240, 92, 30]; shade = 1; }
    else if (t === 'path' || t === 'bridge' || w.deck(x, y) || w.stairs(x, y)) c = [255, 240, 190];
    else if (t === 'beach') c = [246, 236, 196];
    else if (!w.open(x, y)) shade *= 0.78;
    else shade *= 1.06;
    shade = Math.max(0.5, Math.min(1.35, shade));
    img.data.set([c[0] * shade, c[1] * shade, c[2] * shade, 255], (y * W + x) * 4);
  }
  return img;
}

/** Reseau souterrain ou fonds marins, a l'echelle 1/2, pose sur la region assombrie. */
function drawUnder(surface: ImageData, w: World): ImageData {
  const { width: W, height: H } = surface, img = new ImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, u = x >> 1, v = y >> 1, t = w.terrain(u, v), sea = surface.data[i + 2] > 200 && surface.data[i] < 80;
    const c = w.map.cover[v]?.[u] !== '#' && t ? (t === 'water' ? [72, 158, 214] : GROUND[w.biome(u, v)] ?? [128, 128, 136]) : sea ? [24, 34, 48] : [46, 44, 54].map((n, k) => n + surface.data[i + k] * 0.08);
    img.data.set([...c, 255], i);
  }
  return img;
}

/** Zones dont la veilleuse dort encore : parchemin sombre, sans rien laisser deviner du terrain. */
function fog(img: ImageData, save: Save): ImageData {
  const { width: W, height: H } = img, out = new ImageData(new Uint8ClampedArray(img.data), W, H), cells = zoneCells(W, H), open = ZONES.map(z => isLit(save, z));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const z = cells[y * W + x];
    if (open[z]) continue;
    const edge = (x + 1 < W && cells[y * W + x + 1] !== z) || (y + 1 < H && cells[(y + 1) * W + x] !== z), n = grain(x >> 1, y >> 1) * 9 + ((x + y) % 14 < 1 ? 7 : 0) + (edge ? 34 : 0);
    out.data.set([44 + n, 58 + n, 74 + n, 255], (y * W + x) * 4);
  }
  return out;
}

/** Nom de chaque route, au milieu de son trace. */
function routes(w: World): PlaceName[] {
  const { areas, areaNames, width, height } = w.map, named = new Set(w.map.places.map(p => p.name)), cells = new Map<string, [number, number][]>();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const c = areas[y][x];
    if (c !== '.' && w.terrain(x, y) === 'path') cells.set(c, [...cells.get(c) ?? [], [x, y]]);
  }
  return [...cells].filter(([c]) => !named.has(areaNames[c])).map(([c, list]) => {
    const mx = list.reduce((n, [x]) => n + x, 0) / list.length, my = list.reduce((n, [, y]) => n + y, 0) / list.length;
    const [x, y] = list.reduce((best, p) => Math.hypot(p[0] - mx, p[1] - my) < Math.hypot(best[0] - mx, best[1] - my) ? p : best);
    return { name: areaNames[c], x, y, kind: 'place' };
  });
}

/** Niveaux sous la region, a l'echelle 1/2. */
const ZOOMS = [1, 2, 4, 8], DEEP = { souterrain: 'Souterrain', fonds: 'Fonds marins' };
type Deep = keyof typeof DEEP;
const deepOf = (map: string): Deep | null => map in DEEP ? map as Deep : null;

export function MapPanel({ game, pack, onClose }: { game: Game; pack: Pack; onClose: () => void }) {
  const me = game.outside(), region = deepOf(me.map) ? 'atomia' : me.map, m = MAPS[region];
  const [under, setUnder] = useState(deepOf(me.map)), [zoom, setZoom] = useState(() => innerHeight > innerWidth ? 4 : 1); // En portrait, la region entiere serait minuscule.
  const canvas = useRef<HTMLCanvasElement>(null), view = useRef<HTMLDivElement>(null);
  /** Point de la carte a garder au centre, de 0 a 1. */
  const focus = useRef<[number, number] | null>([me.x / m.width, me.y / m.height]), drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const world = useMemo(() => new World(m, KINDS), [m]), below = useMemo(() => new World(MAPS[under ?? 'souterrain'], KINDS), [under]);
  const surface = useMemo(() => drawMap(world), [world]), depths = useMemo(() => region === 'atomia' ? drawUnder(surface, below) : null, [surface, below]);
  const roads = useMemo(() => routes(world), [world]);
  const { save } = game, hidden = region === 'atomia', lit = hidden ? ZONES.filter(z => isLit(save, z)) : [];
  const shown = (x: number, y: number) => !hidden || isLit(save, zoneAt(x, y));
  useEffect(() => { const img = under && depths ? depths : surface; canvas.current!.getContext('2d')!.putImageData(hidden ? fog(img, save) : img, 0, 0); }, [surface, depths, under, lit.length]);
  const [target, setTarget] = useState<Stop | null>(null), why = game.grounded, flights = hidden && !under && !why ? stops(save, m.places) : [];

  /** Position dans le repere de la region, ou null si elle est sur l'autre niveau. */
  const spot = (p: Position | { map: string; x: number; y: number }) => {
    const q = game.outside({ dir: 'down', ...p }), deep = deepOf(q.map);
    return deep !== under || (!deep && q.map !== m.id) ? null : deep ? { x: q.x * 2, y: q.y * 2 } : { x: q.x, y: q.y };
  };
  // Fuyards : leur lieu change pendant que la carte est ouverte.
  const [now, setNow] = useState(Date.now()), beasts = hidden ? runaways(save, now) : [], minutes = Math.max(1, Math.ceil((runEnd(now) - now) / 60_000));
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(id); }, []);
  const scale = under ? 2 : 1, here = spot(me);
  const names = (under ? below.map.places : zoom > 1 ? [...m.places, ...roads] : m.places).filter(p => shown(p.x * scale, p.y * scale) || (!under && visited(save, p.name)));
  const change = (z: number, at?: [number, number]) => {
    const v = view.current!;
    if (z === zoom || !ZOOMS.includes(z)) return;
    // Au bouton : on vise le joueur s'il est a l'ecran, sinon le centre de la vue.
    const px = here ? here.x / m.width * v.scrollWidth - v.scrollLeft : -1, py = here ? here.y / m.height * v.scrollHeight - v.scrollTop : -1;
    focus.current = at ?? (here && px >= 0 && py >= 0 && px <= v.clientWidth && py <= v.clientHeight ? [here.x / m.width, here.y / m.height] : [(v.scrollLeft + v.clientWidth / 2) / v.scrollWidth, (v.scrollTop + v.clientHeight / 2) / v.scrollHeight]);
    setZoom(z);
  };
  useLayoutEffect(() => {
    const v = view.current!, f = focus.current;
    if (f) { v.scrollLeft = f[0] * v.scrollWidth - v.clientWidth / 2; v.scrollTop = f[1] * v.scrollHeight - v.clientHeight / 2; }
  }, [zoom]);
  const step = (by: number, at?: [number, number]) => change(ZOOMS[ZOOMS.indexOf(zoom) + by], at);
  const pin = (x: number, y: number) => ({ left: `${x / m.width * 100}%`, top: `${y / m.height * 100}%` });

  return <div class="modal map"><div class="window">
    <header><Icon name="map" /><h2>{under ? below.map.name : m.name}</h2><span class="area"><Icon name="pin" size={16} />{game.world.area(game.save.pos.x, game.save.pos.y)}</span>
      {depths && <div class="tabs" role="group" aria-label="Niveau"><button aria-pressed={!under} onClick={() => setUnder(null)}>Surface</button>{(Object.keys(DEEP) as Deep[]).map(d => <button key={d} aria-pressed={under === d} onClick={() => setUnder(d)}>{DEEP[d]}</button>)}</div>}
      <div class="tabs" role="group" aria-label="Zoom"><button aria-label="Dézoomer" disabled={zoom === 1} onClick={() => step(-1)}><Icon name="minus" size={16} /></button><output>×{zoom}</output><button aria-label="Zoomer" disabled={zoom === ZOOMS.at(-1)} onClick={() => step(1)}><Icon name="plus" size={16} /></button></div>
      <button class="shut" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button></header>
    <div class="mapview" ref={view} style={{ aspectRatio: `${m.width} / ${m.height}` }}
      onWheel={e => {
        e.preventDefault();
        const r = e.currentTarget.getBoundingClientRect(), v = e.currentTarget;
        step(e.deltaY < 0 ? 1 : -1, [(v.scrollLeft + e.clientX - r.left) / v.scrollWidth, (v.scrollTop + e.clientY - r.top) / v.scrollHeight]);
      }}
      onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY, left: e.currentTarget.scrollLeft, top: e.currentTarget.scrollTop, moved: false }; }}
      onPointerMove={e => {
        const d = drag.current;
        if (!d || !e.buttons || e.pointerType === 'touch') return;
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true;
        e.currentTarget.scrollLeft = d.left + d.x - e.clientX;
        e.currentTarget.scrollTop = d.top + d.y - e.clientY;
      }}>
      <div class="sheet" data-under={!!under} style={{ width: `${zoom * 100}%` }} onClick={e => {
        // En developpement, un clic teleporte : pratique pour relire la map.
        if (!import.meta.env.DEV || drag.current?.moved) return;
        const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * m.width, y = (e.clientY - r.top) / r.height * m.height;
        void game.teleport(Math.floor(x / scale), Math.floor(y / scale), under ?? m.id);
        onClose();
      }}>
        <canvas ref={canvas} width={m.width} height={m.height} />
        {names.map(p => <span key={p.name} class={`place ${p.kind}${roads.includes(p) ? ' road' : ''}${p.x * scale > m.width * 0.85 ? ' flip' : ''}`} style={pin(p.x * scale, p.y * scale)}>{p.name}</span>)}
        {hidden && !under && ZONES.map(z => { const on = isLit(save, z); return <span key={z.id} class={`beacon${on ? ' on' : ''}`} style={pin(z.x, z.y)} title={on ? z.name : 'Veilleuse éteinte'} role="img" aria-label={on ? `Veilleuse : ${z.name}` : 'Veilleuse éteinte'} />; })}
        {flights.map(f => <button key={f.name} class="flight" style={pin(f.x, f.y)} aria-label={`Voler vers ${f.name}`} title={f.name} aria-pressed={target?.name === f.name} onClick={e => { e.stopPropagation(); setTarget(f); }} />)}
        {[...game.remotes.values()].flatMap(r => { const at = r.at && spot(r.at); return at ? [<span key={r.profile.playerId} class="place other" style={pin(at.x, at.y)}>{r.profile.name}</span>] : []; })}
        {!under && beasts.filter(r => !r.hiding).map(r => <span key={r.id} class="runaway" style={pin(r.x, r.y)} title={speciesName(r.id)} role="img" aria-label={speciesName(r.id)}><MonIcon pack={pack} species={r.id} size={32} /></span>)}
        {here && <span class="place me" style={pin(here.x, here.y)} aria-label="Ta position" />}
      </div>
    </div>
    {hidden && <p class="fly">{target ? <><b>{target.name}</b><button class="primary" onClick={() => { onClose(); game.flyTo(target); }}><Icon name="up" size={18} />S’envoler</button></> : <span>{lit.length}/{ZONES.length} veilleuses rallumées. {lit.length < ZONES.length && 'Approche-toi d’une veilleuse éteinte pour dessiner sa zone. '}{why ?? (under ? '' : 'Choisis un lieu connu pour t’y envoler.')}</span>}</p>}
    {beasts.length > 0 && !under && <p class="tracks">{beasts.map(r => <span key={r.id} data-hiding={r.hiding}><MonIcon pack={pack} species={r.id} size={32} still={r.hiding} />{speciesName(r.id)}{r.hiding && ' se cache'}</span>)}<small>Ils changent de lieu dans {minutes} min.</small></p>}
    <ul class="legend"><li class="place me">Toi</li>{game.remotes.size > 0 && <li class="place other">Autres joueurs</li>}<li class="place town">Ville ou lieu</li>{!under && <>{hidden && <li><span class="beacon" />Veilleuse</li>}<li class="place gym">Arène</li><li class="place gate">Poste de passage</li></>}</ul>
  </div></div>;
}
