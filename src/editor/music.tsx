/** Musique de chaque lieu et de chaque moment (content/music.json), avec ecoute. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Music } from '../audio/music.ts';
import { variant, type MusicTable } from '../audio/soundtrack.ts';
import { GUARDIANS, RUNAWAYS } from '../game/legends.ts';
import { speciesName, typeName } from '../ui/names.ts';
import { MAPS } from '../game/places.ts';
import type { Pack } from '../world/assets.ts';
import { Bar, Find, plain, useDoc, type Option } from './kit.tsx';

type Group = 'places' | 'interiors' | 'battle' | 'victory' | 'legends' | 'spotted' | 'classBattle' | 'classVictory' | 'jingles' | 'effects' | 'typeSounds';
const SINGLES = { title: 'Écran titre', default: 'Lieu sans musique', surf: 'En surfant', lava: 'Sur la lave', bike: 'À vélo', evolution: 'Évolution', trade: 'Échange' } as const;
const GROUPS: Record<Group, [string, Record<string, string>]> = {
  places: ['Lieux', {}], interiors: ['Intérieurs', { centre: 'Centre Pokémon', boutique: 'Boutique', arene: 'Arènes', ligue: 'Ligue Pokémon', fonds: 'Fonds marins', donjon: 'Temples sous-marins' }],
  battle: ['Combats', { wild: 'Sauvage', trainer: 'Dresseur', leader: 'Champion', duel: 'Duel entre joueurs', elite: 'Conseil 4', master: 'Maître', legend: 'Légendaire' }], victory: ['Victoires', { wild: 'Sauvage', trainer: 'Dresseur', leader: 'Champion', duel: 'Duel entre joueurs', elite: 'Conseil 4', master: 'Maître', legend: 'Légendaire' }],
  legends: ['Légendaires', Object.fromEntries([...GUARDIANS, ...RUNAWAYS].map(l => [l.id, speciesName(l.id)]))],
  spotted: ['Repéré par un dresseur', { default: 'Les autres classes' }], classBattle: ['Combats, par classe de dresseur', {}], classVictory: ['Victoires, par classe de dresseur', {}], jingles: ['Petits airs', { level: 'Niveau gagné', item: 'Objet trouvé', quest: 'Quête finie', caught: 'Capture', evolved: 'Évolution finie', badge: 'Badge', heal: 'Soins' }],
  effects: ['Bruitages', { hit: 'Coup', hitStrong: 'Coup super efficace', hitWeak: 'Coup peu efficace', throw: 'Lancer de Ball', open: 'Ball qui s’ouvre', shake: 'Ball qui bouge', click: 'Ball qui se ferme', absorb: 'Pokémon rappelé', faint: 'K.O.', flee: 'Fuite', statUp: 'Statistique en hausse', statDown: 'Statistique en baisse', heal: 'Soin', status: 'Changement de statut', sparkle: 'Brillance' }],
  typeSounds: ['Attaques sans son propre, par type', Object.fromEntries(['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'].map(t => [t, typeName(t)]))],
};
const GAMES: Record<string, string> = { pl: 'Platine', ss: 'SoulSilver' };
const label = (id: string) => { const [game, name] = id.split('.'); return `${GAMES[game] ?? game} : ${name.replace('*', '(jour et nuit)')}`; };

/** Tous les morceaux des deux jeux. Ceux qui ont une version de jour et une de nuit sont regroupes. */
export function songs(pack: Pack): Option[] {
  if (!pack.has('data/songs.json')) return [];
  const all = new Set(JSON.parse(new TextDecoder().decode(pack.bytes('data/songs.json'))) as string[]), out = new Set<string>();
  for (const id of all) { out.add(id); if (/_D$/.test(id) && all.has(id.replace(/D$/, 'N'))) out.add(id.replace(/D$/, '*')); }
  return [...out].sort().map(id => [id, label(id)]);
}

export function MusicEditor({ pack }: { pack: Pack }) {
  const doc = useDoc<MusicTable>('music.json'), list = useMemo(() => songs(pack), [pack]), [playing, setPlaying] = useState(''), [night, setNight] = useState(false), [search, setSearch] = useState('');
  const player = useRef<Music | null>(null);
  useEffect(() => { const m = player.current = new Music(); m.pack = pack; return () => m.silence(); }, [pack]);
  if (typeof doc === 'string') return <p>{doc}</p>;
  const t = doc.value, ready = (id: string) => pack.has(`son/${variant(id, night)}.json`);
  const listen = (key: string, id: string) => { if (playing === key) { player.current!.silence(); setPlaying(''); } else { player.current!.try(variant(id, night)); setPlaying(key); } };
  const missing = [...new Set(Object.values(t).flatMap(v => typeof v === 'string' ? [v] : Object.values(v as Record<string, string>)))].filter(id => !ready(id));
  const row = (key: string, name: string, id: string, set: (id: string) => void, remove?: () => void) => <div class="song" key={key}><span>{name}</span><Find label={`Musique : ${name}`} options={list} value={id} onPick={set} wrong={ready(id) ? undefined : 'Pas encore dans le pack : lancer « npm run pack »'} />
    <button disabled={!ready(id)} aria-pressed={playing === key} onClick={() => listen(key, id)}>{playing === key ? 'Arrêter' : 'Écouter'}</button>{remove && <button aria-label={`Retirer ${name}`} onClick={remove}>Retirer</button>}</div>;
  const areas = [...new Set(Object.values(MAPS).filter(m => !m.house && !m.room).flatMap(m => Object.values(m.areaNames)))].filter(a => !(a in t.places)).sort((a, b) => a.localeCompare(b, 'fr'));
  return <><Bar doc={doc}><input type="search" aria-label="Chercher un lieu" placeholder="Chercher un lieu ou un moment" value={search} onInput={e => setSearch(e.currentTarget.value)} style={{ width: '17rem' }} />
    <label class="check"><input type="checkbox" checked={night} onChange={e => { setNight(e.currentTarget.checked); player.current!.silence(); setPlaying(''); }} />Écouter les versions de nuit</label></Bar>
    <main class="songs">
      {!list.length && <p class="warn">La liste des morceaux manque au pack : lancer « npm run pack ».</p>}
      {missing.length > 0 && <p class="warn">{missing.length} morceau(x) choisi(s) pas encore dans le pack. Enregistrer, puis lancer « npm run pack » pour les entendre : {missing.map(label).join(', ')}.</p>}
      <section class="tier"><header><h2>Général</h2></header>{(Object.keys(SINGLES) as (keyof typeof SINGLES)[]).filter(k => plain(SINGLES[k]).includes(plain(search))).map(k => row(k, SINGLES[k], t[k], id => doc.edit(d => { d[k] = id; })))}</section>
      {(Object.keys(GROUPS) as Group[]).map(g => { const of = t[g] as Record<string, string>, names = GROUPS[g][1]; return <section class="tier" key={g}><header><h2>{GROUPS[g][0]}</h2>
        {g === 'places' && areas.length > 0 && <label>Ajouter un lieu <select aria-label="Ajouter un lieu" value="" onChange={e => { const a = e.currentTarget.value; if (a) doc.edit(d => { d.places[a] = d.default; }); }}><option value="">{areas.length} sans musique propre</option>{areas.map(a => <option key={a} value={a}>{a}</option>)}</select></label>}
        {(g === 'spotted' || g === 'classBattle' || g === 'classVictory') && <button onClick={() => { const c = prompt('Classe de dresseur (exemple : Gamin)')?.trim(); if (c && !(c in of)) doc.edit(d => { d[g][c] = g === 'spotted' ? d.spotted.default : g === 'classBattle' ? d.battle.trainer : d.victory.trainer; }); }}>Ajouter une classe</button>}</header>
        {Object.entries(of).filter(([k]) => plain(names[k] ?? k).includes(plain(search))).map(([k, id]) => row(`${g}.${k}`, names[k] ?? k, id, v => doc.edit(d => { (d[g] as Record<string, string>)[k] = v; }), g === 'places' || g === 'classBattle' || g === 'classVictory' || (g === 'spotted' && k !== 'default') ? () => doc.edit(d => { delete (d[g] as Record<string, string>)[k]; }) : undefined))}</section>; })}</main></>;
}
