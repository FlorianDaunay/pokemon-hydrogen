/** Page de Florian (/admin/) : ou en est chaque joueur. Vide sans son jeton de lecture, garde dans ce navigateur (tache 011). */
import { Fragment, render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import questsJson from '../../content/quests.json';
import { dex } from '../game/mons.ts';
import { DEX_SIZE } from '../game/pokedex.ts';
import type { Summary } from '../game/summary.ts';
import { readAll, REPO } from '../net/stats.ts';
import { Store } from '../save/store.ts';
import { MonIcon } from '../ui/icons.tsx';
import { date, playTime } from '../ui/kit.tsx';
import { loadNames, speciesName } from '../ui/names.ts';
import { Pack } from '../world/assets.ts';
import { CURRENT } from '../world/packs.ts';
import '../ui/style.css';
import './admin.css';

const KEY = 'hydrogen.admin', QUESTS = questsJson.length;
let pack: Pack | null = null;
const mon = (id: string) => pack ? speciesName(id) : dex.species.get(id).name;
const total = (s: Summary) => s.battles.won + s.battles.lost;
const COLUMNS: [label: string, value: (s: Summary) => number | string, show: (s: Summary) => string][] = [
  ['Joueur', s => s.name.toLowerCase(), s => s.name || '(sans nom)'],
  ['Dernière connexion', s => s.at, s => ago(s.at)],
  ['Temps de jeu', s => s.playSeconds, s => playTime(s.playSeconds)],
  ['Badges', s => s.badges * 1000 + s.league, s => `${s.badges}/8${s.league ? ` · Ligue ×${s.league}` : ''}`],
  ['Pokédex', s => s.dex.caught, s => `${s.dex.caught}/${DEX_SIZE}`],
  ['Quêtes', s => s.quests.done, s => `${s.quests.done}/${QUESTS}`],
  ['Combats', total, s => String(total(s))],
  ['Captures', s => s.battles.caught, s => String(s.battles.caught)],
  ['Pack', s => s.pack, s => `${s.pack}${s.pack < CURRENT ? ' (ancien)' : ''}`],
];

/** Le resume part toutes les 10 minutes au plus : en dessous, le joueur est sans doute en ligne. */
function ago(t: number): string {
  const m = Math.round((Date.now() - t) / 60_000);
  return m < 12 ? 'en ce moment' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : m < 14 * 1440 ? `il y a ${Math.round(m / 1440)} j` : date(t);
}

const Team = ({ s }: { s: Summary }) => <span class="ateam">{s.party.map((m, i) => <span key={i} title={`${mon(m.species)}, N. ${m.level}`}>{pack ? <MonIcon pack={pack} species={m.species} size={32} /> : mon(m.species)}<small>{m.level}</small></span>)}</span>;

function Detail({ s }: { s: Summary }) {
  const b = s.battles, row = (k: string, v: string) => <div><dt>{k}</dt><dd>{v}</dd></div>;
  return <div class="adetail"><dl>
    {row('Vu pour la dernière fois', date(s.at))}{row('Partie commencée', date(s.createdAt))}{row('Lieu', s.place)}{row('Argent', `${s.money.toLocaleString('fr-FR')} ₽`)}
    {row('Pokédex', `${s.dex.seen} vus, ${s.dex.caught} attrapés`)}{row('Quêtes', `${s.quests.started} commencées, ${s.quests.done} finies`)}{row('En boîte', String(s.box))}
    {row('Combats', `${b.won} gagnés, ${b.lost} perdus`)}{row('Duels entre joueurs', `${b.duelsWon} gagnés, ${b.duelsLost} perdus`)}
  </dl><p>{s.party.map(m => `${mon(m.species)}${m.shiny ? ' ★' : ''} N. ${m.level}`).join(' · ') || 'Équipe vide'}</p>
    <p class="anote">{b.since ? `Combats et captures comptés depuis le ${date(b.since)}.` : 'Aucun combat compté pour l’instant.'}</p></div>;
}

function Admin() {
  const [token, setToken] = useState(() => localStorage.getItem(KEY) ?? ''), [typed, setTyped] = useState(''), [data, setData] = useState<{ list: Summary[]; broken: number } | null>(null);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [by, setBy] = useState<[number, boolean]>([1, true]), [open, setOpen] = useState('');
  const load = (t: string) => {
    setBusy(true); setError('');
    readAll(t).then(d => { localStorage.setItem(KEY, t); setToken(t); setTyped(''); setData(d); }, e => setError((e as Error).name === 'TypeError' ? 'GitHub est injoignable.' : (e as Error).message)).finally(() => setBusy(false));
  };
  useEffect(() => { if (token) load(token); }, []);
  const forget = () => { localStorage.removeItem(KEY); setToken(''); setData(null); setError(''); };
  const value = COLUMNS[by[0]][1], rows = [...data?.list ?? []].sort((a, b) => { const x = value(a), y = value(b); return (x < y ? -1 : x > y ? 1 : 0) * (by[1] ? -1 : 1); });
  return <main class="admin">
    <header><h1>Joueurs</h1>{token && <div class="row"><button disabled={busy} onClick={() => load(token)}>{busy ? 'Lecture…' : 'Actualiser'}</button><button class="quiet" onClick={forget}>Oublier le jeton</button></div>}</header>
    {error && <p class="error" role="alert">{error}</p>}
    {!token && <form onSubmit={e => { e.preventDefault(); if (typed.trim()) load(typed.trim()); }}>
      <label>Jeton de lecture du dépôt <b>{REPO}</b><input type="password" autocomplete="off" value={typed} onInput={e => setTyped(e.currentTarget.value)} /></label><button class="primary" disabled={busy}>Ouvrir</button>
      <p class="anote">Il reste dans ce navigateur.</p></form>}
    {data && !rows.length && <p>Aucun joueur n’a encore envoyé sa progression.</p>}
    {rows.length > 0 && <div class="ascroll"><table><thead><tr>{COLUMNS.map(([label], i) => <th key={label} aria-sort={by[0] === i ? by[1] ? 'descending' : 'ascending' : 'none'}><button onClick={() => setBy([i, by[0] === i ? !by[1] : i > 0])}>{label}{by[0] === i && (by[1] ? ' ▼' : ' ▲')}</button></th>)}<th>Équipe</th></tr></thead>
      <tbody>{rows.map(s => <Fragment key={s.id}>
        <tr data-open={open === s.id}>{COLUMNS.map(([label, , show], i) => <td key={label}>{i ? show(s) : <button class="aname" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? '' : s.id)}>{show(s)}</button>}</td>)}<td><Team s={s} /></td></tr>
        {open === s.id && <tr class="amore"><td colSpan={COLUMNS.length + 1}><Detail s={s} /></td></tr>}</Fragment>)}</tbody></table></div>}
    {!!data?.broken && <p class="anote">{data.broken} fichier(s) illisible(s) ignoré(s).</p>}
  </main>;
}

async function findPack(): Promise<void> {
  try {
    const data = await (await Store.open()).getFile('pack'), p = data ? await Pack.from(data) : null;
    if (p && !p.outdated) { loadNames(p); pack = p; }
  } catch { /* la page se lit sans images */ }
}
void findPack().then(() => render(<Admin />, document.getElementById('app')!));
