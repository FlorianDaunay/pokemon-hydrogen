/** Taux d'apparition de chaque espece, par lieu ou par biome (content/encounters.json). */
import { useEffect, useMemo, useState } from 'preact/hooks';
import kindsJson from '../../content/props.json';
import { dex } from '../game/mons.ts';
import { odds, type Encounter, type Encounters, type EncounterTable } from '../game/wild.ts';
import { MonImage } from '../ui/mon.tsx';
import { typeName } from '../ui/names.ts';
import type { Pack } from '../world/assets.ts';
import { CLIMATE, SEASON_NAMES, SEASONS, type Season, type Weather } from '../world/climate.ts';
import { World, type GameMap, type PropKind } from '../world/map.ts';
import { Bar, Find, load, Num, plain, SPECIES, useDoc } from './kit.tsx';

export const KINDS = kindsJson as unknown as Record<string, PropKind>;
export const BIOME_NAMES: Record<string, string> = {
  prairie: 'Prairie', automne: 'Forêt d’automne', calcaire: 'Collines calcaires', marais: 'Marais', gorge: 'Gorges', dorsale: 'Dorsale', cristal: 'Plateau cristallin', canyon: 'Canyon', volcan: 'Volcan', neige: 'Neige',
  souterrain: 'Souterrain', egouts: 'Égouts', 'souterrain-roc': 'Roche du souterrain', 'arene-roche': 'Arène, roche', 'arene-ciel': 'Arène, ciel',
};
const biomeName = (b: string) => BIOME_NAMES[b] ?? b;
export interface PlaceInfo { name: string; map: string; outdoors: boolean; /** Cases de rencontre par biome. */ biomes: Record<string, number>; cells: number }

/** Lieux d'une map et leurs cases de rencontre. */
export function survey(map: GameMap, kinds: Record<string, PropKind>): PlaceInfo[] {
  const w = new World(map, kinds), out = new Map<string, PlaceInfo>();
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (map.wild ? !w.open(x, y) : w.terrain(x, y) !== 'tall') continue;
    const name = w.area(x, y), b = w.biome(x, y);
    let p = out.get(name);
    if (!p) out.set(name, p = { name, map: map.name, outdoors: w.outdoors, biomes: {}, cells: 0 });
    p.biomes[b] = (p.biomes[b] ?? 0) + 1;
    p.cells++;
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }));
}
/** Ajoute ou retire une valeur. Liste vide ou complete : aucune condition. */
function toggle<T>(list: T[] | undefined, v: T, all: number): T[] | undefined {
  const l = list?.includes(v) ? list.filter(x => x !== v) : [...list ?? [], v];
  return l.length && l.length < all ? l : undefined;
}

export function Spawns({ pack }: { pack: Pack }) {
  const doc = useDoc<Encounters>('encounters.json'), [places, setPlaces] = useState<PlaceInfo[]>([]), [pick, setPick] = useState<{ kind: 'places' | 'biomes'; id: string }>({ kind: 'places', id: 'Route 1' });
  const [search, setSearch] = useState(''), [night, setNight] = useState(false), [season, setSeason] = useState<Season>('printemps'), [weather, setWeather] = useState<Weather>('clair');
  useEffect(() => { void Promise.all(['atomia', 'souterrain'].map(m => load<GameMap>(`maps/${m}.json`))).then(l => setPlaces(l.flatMap(m => survey(m, KINDS)))); }, []);
  const info = pick.kind === 'places' ? places.find(p => p.name === pick.id) : undefined, mix = info ? Object.entries(info.biomes).sort((a, b) => b[1] - a[1]) : [];
  const all = typeof doc === 'string' ? null : doc.value, table: EncounterTable | undefined = all?.[pick.kind][pick.id];
  const chances = useMemo(() => {
    const m = new Map<string, number>();
    // Un lieu sans table melange celles de ses biomes, selon leur surface.
    const parts: [string, number][] = pick.kind === 'biomes' ? [[pick.id, 1]] : all?.places[pick.id] ? [[mix[0]?.[0] ?? 'prairie', 1]] : mix.map(([b, n]) => [b, n / info!.cells]);
    if (all) for (const [biome, share] of parts) for (const o of odds({ biome, area: pick.kind === 'places' ? pick.id : '', season, weather, night }, all)) m.set(o.species, (m.get(o.species) ?? 0) + o.chance * share);
    return m;
  }, [all, pick, season, weather, night, info]);
  if (typeof doc === 'string') return <p>{doc}</p>;
  const edit = (f: (t: EncounterTable) => void) => doc.edit(d => f(d[pick.kind][pick.id]));
  const opt = <K extends keyof Encounter>(i: number, k: K, v: Encounter[K] | undefined) => edit(t => { if (v) t.mons[i][k] = v; else delete t.mons[i][k]; });
  const active = (m: Encounter) => (!m.time || (m.time === 'nuit') === night) && (!m.seasons || m.seasons.includes(season)) && (!m.weathers || m.weathers.includes(weather));
  const found = (n: string) => plain(n).includes(plain(search)), percent = (n = 0) => `${(n * 100).toFixed(1).replace('.', ',')} %`;
  const shown = (p: PlaceInfo) => doc.value.places[p.name] ? 'taux propres au lieu' : `biome : ${Object.keys(p.biomes).map(biomeName).join(', ')}`;
  return <><Bar doc={doc} /><div class="split"><nav><input type="search" aria-label="Chercher un lieu" placeholder="Chercher un lieu" value={search} onInput={e => setSearch(e.currentTarget.value)} />
    <h3>Lieux</h3>{places.filter(p => found(p.name)).map(p => <button key={p.map + p.name} aria-pressed={pick.kind === 'places' && pick.id === p.name} onClick={() => setPick({ kind: 'places', id: p.name })}><span><b>{p.name}</b><small>{shown(p)}</small></span></button>)}
    <h3>Biomes</h3>{Object.keys(doc.value.biomes).filter(b => found(biomeName(b))).map(b => <button key={b} aria-pressed={pick.kind === 'biomes' && pick.id === b} onClick={() => setPick({ kind: 'biomes', id: b })}><span><b>{biomeName(b)}</b><small>{doc.value.biomes[b].mons.length} espèces</small></span></button>)}
  </nav><main key={`${pick.kind}${pick.id}`}>
    <h2>{pick.kind === 'biomes' ? `Biome : ${biomeName(pick.id)}` : pick.id}</h2>
    {pick.kind === 'biomes' && <p>S’applique à tous les lieux de ce biome qui n’ont pas leurs propres taux{places.length ? ` : ${places.filter(p => p.biomes[pick.id] && !doc.value.places[p.name]).map(p => p.name).join(', ') || 'aucun pour l’instant'}` : ''}.</p>}
    {info && <p>{info.cells} cases de rencontre : {mix.map(([b, n]) => `${biomeName(b)} ${Math.round(n / info.cells * 100)} %`).join(', ')}.</p>}
    <section class="fields" aria-label="Conditions simulées"><label>Chances affichées pour<select value={night ? 'nuit' : 'jour'} onChange={e => setNight(e.currentTarget.value === 'nuit')}><option value="jour">le jour</option><option value="nuit">la nuit</option></select></label>
      <label>Saison<select value={season} onChange={e => setSeason(e.currentTarget.value as Season)}>{SEASONS.map(s => <option key={s} value={s}>{SEASON_NAMES[s]}</option>)}</select></label>
      <label>Météo<select value={weather} onChange={e => setWeather(e.currentTarget.value as Weather)}>{Object.entries(CLIMATE.weathers).map(([k, w]) => <option key={k} value={k}>{w.name}</option>)}</select></label></section>
    {!table ? info && <>
      <p><button class="primary" onClick={() => doc.edit(d => { d.places[pick.id] = structuredClone(d.biomes[mix[0][0]] ?? d.biomes.prairie); })}>Donner ses propres taux à ce lieu</button> <small>Départ : une copie de « {biomeName(mix[0][0])} ». Les autres lieux ne changent pas.</small></p>
      <table class="odds"><tbody>{[...chances].sort((a, b) => b[1] - a[1]).map(([s, n]) => <tr key={s}><td class="who"><MonImage pack={pack} mon={{ species: s, shiny: false, gender: 'M' }} size={48} /><span>{SPECIES().find(o => o[0] === s)?.[1]}</span></td><td class="chance"><i style={{ width: `${n * 100}%` }} /><span>{percent(n)}</span></td></tr>)}</tbody></table>
    </> : <>
      <section class="fields"><label>Niveau minimal<Num label="Niveau minimal" min={1} max={100} value={table.levels[0]} onSet={n => edit(t => { t.levels = [n, Math.max(n, t.levels[1])]; })} /></label>
        <label>Niveau maximal<Num label="Niveau maximal" min={1} max={100} value={table.levels[1]} onSet={n => edit(t => { t.levels = [Math.min(n, t.levels[0]), n]; })} /></label>
        <p><small>Pour un joueur sans badge. Trois niveaux de plus par badge.</small></p></section>
      <table class="odds"><thead><tr><th>Espèce</th><th>Taux</th><th>Chance</th><th>Moment</th><th>Saisons</th><th>Météo</th><th /></tr></thead><tbody>
        {table.mons.map((m, i) => <tr key={i} data-off={!active(m)}><td class="who"><MonImage pack={pack} mon={{ species: m.species, shiny: false, gender: 'M' }} size={48} /><span><Find label="Espèce" options={SPECIES()} value={m.species} onPick={id => edit(t => { t.mons[i].species = id; })} /><small>{dex.species.get(m.species).types.map(typeName).join(', ')}</small></span></td>
          <td><Num label="Taux" min={0.1} max={1000} step={1} value={m.rate} onSet={n => edit(t => { t.mons[i].rate = n; })} /></td>
          <td class="chance">{active(m) ? <><i style={{ width: `${(chances.get(m.species) ?? 0) * 100}%` }} /><span>{percent(chances.get(m.species))}</span></> : <span>absent</span>}</td>
          <td><select aria-label="Moment" value={m.time ?? ''} onChange={e => opt(i, 'time', (e.currentTarget.value || undefined) as Encounter['time'])}><option value="">jour et nuit</option><option value="jour">jour</option><option value="nuit">nuit</option></select></td>
          <td><details><summary>{m.seasons?.map(s => SEASON_NAMES[s]).join(', ') ?? 'toutes'}</summary>{SEASONS.map(s => <label class="check" key={s}><input type="checkbox" checked={!!m.seasons?.includes(s)} onChange={() => opt(i, 'seasons', toggle(m.seasons, s, SEASONS.length))} />{SEASON_NAMES[s]}</label>)}</details></td>
          <td><details><summary>{m.weathers?.map(w => CLIMATE.weathers[w].name).join(', ') ?? 'toutes'}</summary>{(Object.keys(CLIMATE.weathers) as Weather[]).map(k => <label class="check" key={k}><input type="checkbox" checked={!!m.weathers?.includes(k)} onChange={() => opt(i, 'weathers', toggle(m.weathers, k, Object.keys(CLIMATE.weathers).length))} />{CLIMATE.weathers[k].name}</label>)}</details></td>
          <td><button class="quiet" disabled={table.mons.length < 2} onClick={() => edit(t => { t.mons.splice(i, 1); })}>Retirer</button></td></tr>)}
      </tbody></table>
      <p class="row"><button onClick={() => edit(t => { const used = new Set(t.mons.map(m => m.species)); t.mons.push({ species: SPECIES().find(s => !used.has(s[0]))![0], rate: 10 }); })}>Ajouter une espèce</button>
        {pick.kind === 'places' && <button onClick={() => { if (confirm(`Revenir aux taux du biome pour ${pick.id} ?`)) doc.edit(d => { delete d.places[pick.id]; }); }}>Revenir aux taux du biome</button>}</p>
      <p><small>Le taux est une part : 20 sort deux fois plus souvent que 10. La météo et la nuit favorisent ensuite certains types, ce que la colonne Chance prend en compte.</small></p>
    </>}
  </main></div></>;
}
