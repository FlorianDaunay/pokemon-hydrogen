/** Taux d'apparition de chaque espece, par lieu ou par biome (content/encounters.json). */
import { useEffect, useMemo, useState } from 'preact/hooks';
import kindsJson from '../../content/props.json';
import { dex } from '../game/mons.ts';
import { odds, type Encounter, type Encounters, type EncounterTable, type Group } from '../game/wild.ts';
import { MonImage } from '../ui/mon.tsx';
import { typeName } from '../ui/names.ts';
import type { Pack } from '../world/assets.ts';
import { CLIMATE, SEASON_NAMES, SEASONS, type Season, type Weather } from '../world/climate.ts';
import { World, type GameMap, type PropKind } from '../world/map.ts';
import { Bar, Find, load, Num, plain, SPECIES, useDoc } from './kit.tsx';

export const KINDS = kindsJson as unknown as Record<string, PropKind>;
export const BIOME_NAMES: Record<string, string> = {
  prairie: 'Prairie', automne: 'Forêt d’automne', calcaire: 'Collines calcaires', marais: 'Marais', gorge: 'Gorges', dorsale: 'Dorsale', cristal: 'Plateau cristallin', canyon: 'Canyon', volcan: 'Volcan', neige: 'Neige', ville: 'Ville', sylve: 'Forêt profonde', cerisaie: 'Cerisaie', lueur: 'Bois irradié', salar: 'Désert de sel', jungle: 'Jungle', mangrove: 'Mangrove', savane: 'Savane', bambous: 'Bambouseraie',
  souterrain: 'Souterrain', egouts: 'Égouts', fonds: 'Fonds marins', 'fonds-roc': 'Roche des fonds', 'souterrain-roc': 'Roche du souterrain', 'arene-roche': 'Arène, roche', 'arene-ciel': 'Arène, ciel', 'arene-maree': 'Arène des marées', 'arene-serre': 'Arène, serre', 'arene-serre-roc': 'Arène, terre de la serre', 'arene-reflets': 'Arène des reflets', 'arene-dojo': 'Arène, dojo', 'arene-centrale': 'Arène, centrale', 'arene-aimants': 'Arène des aimants', 'arene-glaciale': 'Arène glaciale',
  recif: 'Récif de corail', varech: 'Forêt de varech', abysses: 'Abysses', fumeurs: 'Fumeurs volcaniques', glaces: 'Glaces englouties', geode: 'Géode engloutie', vase: 'Vasière',
  glaciere: 'Grotte de glace', mine: 'Mine', magma: 'Galerie de magma', racines: 'Racines et champignons', bunker: 'Bunker',
  'temple-argent': 'Temple de la Cité Engloutie', 'temple-abysses': 'Temple des Abysses',
};
export const biomeName = (b: string): string => BIOME_NAMES[b] ?? (b.endsWith('-roc') ? `${biomeName(b.slice(0, -4))}, paroi` : b);
export interface PlaceInfo { name: string; map: string; outdoors: boolean; /** Cases de rencontre par biome. */ biomes: Record<string, number>; cells: number }

/** Lieux d'une map et leurs cases de rencontre, a terre, dans l'eau ou sur la lave. */
export function survey(map: GameMap, kinds: Record<string, PropKind>, liquid?: 'water' | 'lava'): PlaceInfo[] {
  const w = new World(map, kinds), out = new Map<string, PlaceInfo>();
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (liquid ? !w.wet(x, y) || w.terrain(x, y) !== liquid : map.wild ? !w.open(x, y) : w.terrain(x, y) !== 'tall') continue;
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

type Milieu = 'herbe' | 'surf' | 'peche' | 'lave';
const MILIEUX: Record<Milieu, string> = { herbe: 'Hautes herbes et grottes', surf: 'À la surface de l’eau', peche: 'À la pêche', lave: 'À la surface de la lave' }, RODS = ['Canne', 'Super Canne', 'Méga Canne'];

export function Spawns({ pack }: { pack: Pack }) {
  const doc = useDoc<Encounters>('encounters.json'), [surveys, setSurveys] = useState<{ land: PlaceInfo[]; water: PlaceInfo[]; lava: PlaceInfo[] }>({ land: [], water: [], lava: [] }), [milieu, setMilieu] = useState<Milieu>('herbe'), [rod, setRod] = useState(1), [pick, setPick] = useState<{ kind: 'places' | 'biomes'; id: string }>({ kind: 'places', id: 'Route 1' });
  const [search, setSearch] = useState(''), [night, setNight] = useState(false), [season, setSeason] = useState<Season>('printemps'), [weather, setWeather] = useState<Weather>('clair');
  useEffect(() => { void Promise.all(['atomia', 'souterrain', 'fonds'].map(m => load<GameMap>(`maps/${m}.json`))).then(l => setSurveys({ land: l.flatMap(m => survey(m, KINDS)), water: l.flatMap(m => survey(m, KINDS, 'water')), lava: l.flatMap(m => survey(m, KINDS, 'lava')) })); }, []);
  const places = milieu === 'herbe' ? surveys.land : milieu === 'lave' ? surveys.lava : surveys.water;
  const info = pick.kind === 'places' ? places.find(p => p.name === pick.id) : undefined, mix = info ? Object.entries(info.biomes).sort((a, b) => b[1] - a[1]) : [];
  const group = (d: Encounters): Group => milieu === 'herbe' ? d : d[milieu];
  const all = typeof doc === 'string' ? null : doc.value, mine = all && group(all), table: EncounterTable | undefined = mine?.[pick.kind][pick.id], water = milieu === 'herbe' ? undefined : milieu === 'surf' || milieu === 'lave' ? milieu : rod;
  const chances = useMemo(() => {
    const m = new Map<string, number>();
    // Un lieu sans table melange celles de ses biomes, selon leur surface.
    const parts: [string, number][] = pick.kind === 'biomes' ? [[pick.id, 1]] : mine?.places[pick.id] ? [[mix[0]?.[0] ?? 'prairie', 1]] : mix.map(([b, n]) => [b, n / info!.cells]);
    if (all) for (const [biome, share] of parts) for (const o of odds({ biome, area: pick.kind === 'places' ? pick.id : '', season, weather, night, water }, all)) m.set(o.species, (m.get(o.species) ?? 0) + o.chance * share);
    return m;
  }, [all, pick, season, weather, night, info, water]);
  if (typeof doc === 'string') return <p>{doc}</p>;
  const edit = (f: (t: EncounterTable) => void) => doc.edit(d => f(group(d)[pick.kind][pick.id]));
  const opt = <K extends keyof Encounter>(i: number, k: K, v: Encounter[K] | undefined) => edit(t => { if (v) t.mons[i][k] = v; else delete t.mons[i][k]; });
  const active = (m: Encounter) => (milieu !== 'peche' || (m.rod ?? 1) <= rod) && (!m.time || (m.time === 'nuit') === night) && (!m.seasons || m.seasons.includes(season)) && (!m.weathers || m.weathers.includes(weather));
  const found = (n: string) => plain(n).includes(plain(search)), percent = (n = 0) => `${(n * 100).toFixed(1).replace('.', ',')} %`;
  const here = group(doc.value), enter = (k: Milieu) => {
    setMilieu(k);
    const l = k === 'herbe' ? surveys.land : k === 'lave' ? surveys.lava : surveys.water;
    if (pick.kind === 'places' ? !l.some(p => p.name === pick.id) : !(k === 'herbe' ? doc.value : doc.value[k]).biomes[pick.id]) setPick({ kind: 'biomes', id: 'prairie' });
  };
  const shown = (p: PlaceInfo) => here.places[p.name] ? 'taux propres au lieu' : `biome : ${Object.keys(p.biomes).map(biomeName).join(', ')}`;
  return <><Bar doc={doc} /><div class="split"><nav><select aria-label="Milieu" value={milieu} onChange={e => enter(e.currentTarget.value as Milieu)}>{(Object.keys(MILIEUX) as Milieu[]).map(k => <option key={k} value={k}>{MILIEUX[k]}</option>)}</select><input type="search" aria-label="Chercher un lieu" placeholder="Chercher un lieu" value={search} onInput={e => setSearch(e.currentTarget.value)} />
    <h3>Lieux</h3>{places.filter(p => found(p.name)).map(p => <button key={p.map + p.name} aria-pressed={pick.kind === 'places' && pick.id === p.name} onClick={() => setPick({ kind: 'places', id: p.name })}><span><b>{p.name}</b><small>{shown(p)}</small></span></button>)}
    <h3>Biomes</h3>{Object.keys(here.biomes).filter(b => found(biomeName(b))).map(b => <button key={b} aria-pressed={pick.kind === 'biomes' && pick.id === b} onClick={() => setPick({ kind: 'biomes', id: b })}><span><b>{biomeName(b)}</b><small>{here.biomes[b].mons.length} espèces</small></span></button>)}
  </nav><main key={`${milieu}${pick.kind}${pick.id}`}>
    <h2>{pick.kind === 'biomes' ? `Biome : ${biomeName(pick.id)}` : pick.id}</h2>
    {pick.kind === 'biomes' && <p>S’applique à tous les lieux de ce biome qui n’ont pas leurs propres taux{places.length ? ` : ${places.filter(p => p.biomes[pick.id] && !here.places[p.name]).map(p => p.name).join(', ') || 'aucun pour l’instant'}` : ''}.</p>}
    {info && <p>{info.cells} cases de rencontre : {mix.map(([b, n]) => `${biomeName(b)} ${Math.round(n / info.cells * 100)} %`).join(', ')}.</p>}
    <section class="fields" aria-label="Conditions simulées">{milieu === 'peche' && <label>Canne<select value={rod} onChange={e => setRod(Number(e.currentTarget.value))}>{RODS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></label>}<label>Chances affichées pour<select value={night ? 'nuit' : 'jour'} onChange={e => setNight(e.currentTarget.value === 'nuit')}><option value="jour">le jour</option><option value="nuit">la nuit</option></select></label>
      <label>Saison<select value={season} onChange={e => setSeason(e.currentTarget.value as Season)}>{SEASONS.map(s => <option key={s} value={s}>{SEASON_NAMES[s]}</option>)}</select></label>
      <label>Météo<select value={weather} onChange={e => setWeather(e.currentTarget.value as Weather)}>{Object.entries(CLIMATE.weathers).map(([k, w]) => <option key={k} value={k}>{w.name}</option>)}</select></label></section>
    {!table ? info && <>
      <p><button class="primary" onClick={() => doc.edit(d => { const g = group(d); g.places[pick.id] = { ...structuredClone(g.biomes[mix[0][0]] ?? g.biomes.prairie), biome: mix[0][0] }; })}>Donner ses propres taux à ce lieu</button> <small>Départ : une copie de « {biomeName(mix[0][0])} ». Les autres lieux ne changent pas.</small></p>
      <table class="odds"><tbody>{[...chances].sort((a, b) => b[1] - a[1]).map(([s, n]) => <tr key={s}><td class="who"><MonImage pack={pack} mon={{ species: s, shiny: false, gender: 'M' }} size={48} /><span>{SPECIES().find(o => o[0] === s)?.[1]}</span></td><td class="chance"><i style={{ width: `${n * 100}%` }} /><span>{percent(n)}</span></td></tr>)}</tbody></table>
    </> : <>
      <section class="fields"><label>Niveau minimal<Num label="Niveau minimal" min={1} max={100} value={table.levels[0]} onSet={n => edit(t => { t.levels = [n, Math.max(n, t.levels[1])]; })} /></label>
        <label>Niveau maximal<Num label="Niveau maximal" min={1} max={100} value={table.levels[1]} onSet={n => edit(t => { t.levels = [Math.min(n, t.levels[0]), n]; })} /></label>
        <p><small>Pour un joueur sans badge. Trois niveaux de plus par badge{milieu === 'peche' && ', et quatre de plus à chaque canne supérieure'}.</small></p></section>
      <table class="odds"><thead><tr><th>Espèce</th><th>Taux</th><th>Chance</th><th>Moment</th><th>Saisons</th><th>Météo</th>{milieu === 'peche' && <th>Canne</th>}<th /></tr></thead><tbody>
        {table.mons.map((m, i) => <tr key={i} data-off={!active(m)}><td class="who"><MonImage pack={pack} mon={{ species: m.species, shiny: false, gender: 'M' }} size={48} /><span><Find label="Espèce" options={SPECIES()} value={m.species} onPick={id => edit(t => { t.mons[i].species = id; })} /><small>{dex.species.get(m.species).types.map(typeName).join(', ')}</small></span></td>
          <td><Num label="Taux" min={0.1} max={1000} step={1} value={m.rate} onSet={n => edit(t => { t.mons[i].rate = n; })} /></td>
          <td class="chance">{active(m) ? <><i style={{ width: `${(chances.get(m.species) ?? 0) * 100}%` }} /><span>{percent(chances.get(m.species))}</span></> : <span>absent</span>}</td>
          <td><select aria-label="Moment" value={m.time ?? ''} onChange={e => opt(i, 'time', (e.currentTarget.value || undefined) as Encounter['time'])}><option value="">jour et nuit</option><option value="jour">jour</option><option value="nuit">nuit</option></select></td>
          <td><details><summary>{m.seasons?.map(s => SEASON_NAMES[s]).join(', ') ?? 'toutes'}</summary>{SEASONS.map(s => <label class="check" key={s}><input type="checkbox" checked={!!m.seasons?.includes(s)} onChange={() => opt(i, 'seasons', toggle(m.seasons, s, SEASONS.length))} />{SEASON_NAMES[s]}</label>)}</details></td>
          <td><details><summary>{m.weathers?.map(w => CLIMATE.weathers[w].name).join(', ') ?? 'toutes'}</summary>{(Object.keys(CLIMATE.weathers) as Weather[]).map(k => <label class="check" key={k}><input type="checkbox" checked={!!m.weathers?.includes(k)} onChange={() => opt(i, 'weathers', toggle(m.weathers, k, Object.keys(CLIMATE.weathers).length))} />{CLIMATE.weathers[k].name}</label>)}</details></td>
          {milieu === 'peche' && <td><select aria-label="Canne" value={m.rod ?? 1} onChange={e => opt(i, 'rod', e.currentTarget.value === '1' ? undefined : Number(e.currentTarget.value))}>{RODS.map((n, k) => <option key={n} value={k + 1}>{k ? n : 'toutes'}</option>)}</select></td>}
          <td><button class="quiet" disabled={table.mons.length < 2} onClick={() => edit(t => { t.mons.splice(i, 1); })}>Retirer</button></td></tr>)}
      </tbody></table>
      <p class="row"><button onClick={() => edit(t => { const used = new Set(t.mons.map(m => m.species)); t.mons.push({ species: SPECIES().find(s => !used.has(s[0]))![0], rate: 10 }); })}>Ajouter une espèce</button>
        {pick.kind === 'places' && <button onClick={() => { if (confirm(`Revenir aux taux du biome pour ${pick.id} ?`)) doc.edit(d => { delete group(d).places[pick.id]; }); }}>Revenir aux taux du biome</button>}</p>
      <p><small>Le taux est une part : 20 sort deux fois plus souvent que 10. La météo et la nuit favorisent ensuite certains types, ce que la colonne Chance prend en compte.</small></p>
    </>}
  </main></div></>;
}
