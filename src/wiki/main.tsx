/**
 * Guide public (/wiki/) : textes de content/wiki.json, et listes tirees des donnees du jeu.
 * Aucune image n'est publiee : elles viennent du pack deja importe dans ce navigateur (decisions 7, 79, 89).
 */
import { render, type ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import coupesJson from '../../content/coupes.json';
import encountersJson from '../../content/encounters.json';
import habitatsJson from '../../content/habitats.json';
import questsJson from '../../content/quests.json';
import trainersJson from '../../content/trainers.json';
import wikiJson from '../../content/wiki.json';
import { rewards, stepReward } from '../editor/savedoc.ts';
import { GUARDIANS, RUNAWAYS } from '../game/legends.ts';
import { dex } from '../game/mons.ts';
import { MAPS } from '../game/places.ts';
import type { Command, Condition, Quest, Trainer, TrainerMon } from '../game/types.ts';
import { Store } from '../save/store.ts';
import { ItemIcon, MonIcon } from '../ui/icons.tsx';
import { itemName, loadNames, speciesName } from '../ui/names.ts';
import { Pack } from '../world/assets.ts';
import { CLIMATE, SEASON_NAMES, type Season, type Weather } from '../world/climate.ts';
import '../ui/style.css';
import './wiki.css';

interface Page { id: string; title: string; text: string[] }
interface Spawn { species: string; rate: number; time?: string; seasons?: Season[]; weathers?: Weather[]; rod?: number }
interface Table { levels: [number, number]; mons: Spawn[] }
interface Cup { id: string; name: string; needs?: { badges?: number; flag?: string }; level: number; size: number; rounds: string[]; first: Command[]; again: Command[] }

const PAGES = (wikiJson as { pages: Page[] }).pages;
const QUESTS = questsJson as Quest[], TRAINERS = trainersJson as unknown as Trainer[];
const HABITATS = habitatsJson as Record<string, string>;
interface Group { biomes: Record<string, Table>; places: Record<string, Table> }
const ENC = encountersJson as unknown as Group & { surf: Group; peche: Group; lave: Group };
const CUPS = (coupesJson as unknown as { cups: Cup[] }).cups;

let pack: Pack | null = null;
const mon = (id: string) => pack ? speciesName(id) : dex.species.get(id).name || id;
const item = (id: string) => pack ? itemName(id) : dex.items.get(id).name || id;

/** Le pack du jeu, s'il a deja ete importe dans ce navigateur. */
async function findPack(): Promise<Pack | null> {
  try {
    if (import.meta.env.DEV) { const r = await fetch('/__pack'); if (r.ok) return Pack.from(await r.arrayBuffer()); }
    const data = await (await Store.open()).getFile('pack');
    return data ? await Pack.from(data) : null;
  } catch { return null; }
}

// --- Petites briques ---

const Mon = ({ id, level }: { id: string; level?: number }) => <span class="wmon">{pack && <MonIcon pack={pack} species={id} size={32} />}<span>{mon(id)}{level !== undefined && <small> N. {level}</small>}</span></span>;
const Item = ({ id, count }: { id: string; count?: number }) => <span class="witem">{pack && <ItemIcon pack={pack} id={id} size={24} />}<span>{item(id)}{count && count > 1 ? ` ×${count}` : ''}</span></span>;
const Team = ({ team }: { team: TrainerMon[] }) => <span class="wteam">{team.map((m, i) => <Mon key={i} id={m.species} level={m.level} />)}</span>;

/** Paragraphes, titres (« ## ») et listes (« - »). */
function Text({ lines }: { lines: string[] }) {
  const out: ComponentChildren[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith('## ')) out.push(<h2 key={i}>{l.slice(3)}</h2>);
    else if (l.startsWith('- ')) {
      const items: string[] = [];
      while (i < lines.length && lines[i].startsWith('- ')) items.push(lines[i++].slice(2));
      i--;
      out.push(<ul key={i}>{items.map(t => <li key={t}>{t}</li>)}</ul>);
    } else out.push(<p key={i}>{l}</p>);
  }
  return <>{out}</>;
}

// --- Conditions et lieux ---

const flagsOf = (c: Condition): string[] => 'flag' in c ? [c.flag] : 'all' in c ? c.all.flatMap(flagsOf) : 'any' in c ? c.any.flatMap(flagsOf) : [];
const questTitle = (id: string) => QUESTS.find(q => q.id === id)?.title ?? id;

/** Ce qu'il faut avoir fait, dit avec les titres des quetes. */
function needs(c: Condition | undefined, beast?: string): string {
  if (!c) return 'dès le début';
  if ('quest' in c) return `après la quête « ${questTitle(c.quest as string)} »`;
  const f = flagsOf(c)[0];
  if (!f) return 'sous condition';
  const seen = /^legende\.([a-z]+)\.vu$/.exec(f);
  if (seen) return `après avoir vu ${mon(seen[1])}`;
  const q = QUESTS.find(q => q.steps.some(s => flagsOf(s.done).includes(f))) ?? QUESTS.find(q => f.startsWith(`${q.id}.`));
  const by = q ?? (beast ? QUESTS.find(q => q.steps.some(s => flagsOf(s.done).includes(`legende.${beast}.vu`))) : undefined);
  return by ? `pendant la quête « ${by.title} »` : 'sous condition';
}

/** Nom d'un endroit : la zone nommee de la case, sinon la ville la plus proche. */
function where(map: string, x: number, y: number): string {
  const m = MAPS[map];
  if (!m) return map;
  const area = m.areaNames?.[m.areas?.[y]?.[x] ?? '.'];
  if (area && m.areas?.[y]?.[x] !== '.') return area;
  const near = [...m.places ?? []].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  return map === 'atomia' && near ? `près de ${near.name}` : m.name;
}

// --- Pages tirees des donnees ---

function Steps({ q }: { q: Quest }) {
  return <ol class="wsteps">{q.steps.map((s, i) => {
    const r = stepReward(q, i, TRAINERS, true), items = Object.entries(r.items);
    return <li key={i}>{s.text}{(items.length > 0 || r.mons.length > 0) && <div class="wgain">Gagné : {items.map(([id, n]) => <Item key={id} id={id} count={n} />)}{r.mons.map(m => <Mon key={m.species} id={m.species} level={m.level} />)}</div>}</li>;
  })}</ol>;
}
const QuestCard = ({ q }: { q: Quest }) => <details class="wcard"><summary><b>{q.title}</b> <small>{q.steps.length} étape{q.steps.length > 1 ? 's' : ''}</small></summary><Steps q={q} /></details>;

function Progression() {
  const main = QUESTS.filter(q => q.auto || q.main);
  return <><h2>Les quêtes principales, dans l’ordre</h2>{main.map(q => <QuestCard key={q.id} q={q} />)}</>;
}

const GYMS = TRAINERS.filter(t => t.class === 'Champion');
function gymInfo(t: Trainer) {
  const map = MAPS[`arene-${t.id}`], guide = map?.npcs.find(n => n.id === 'guide');
  const says = (guide?.script?.[0] && 'else' in guide.script[0] ? guide.script[0].else ?? [] : []).flatMap(c => 'say' in c ? [c.say] : []);
  const types = /type (\S+) ou (\S+?)[ .!]/.exec(says[0] ?? '');
  const badge = t.win?.flatMap(c => 'say' in c ? [/Badge [^!]+/.exec(c.say)?.[0].trim()] : []).find(Boolean);
  const ct = t.win?.flatMap(c => 'give' in c && /^ct\d/.test(c.give) ? [c.give] : [])[0];
  return { name: map?.name ?? t.id, place: map?.name.replace(/^Arène (de |des |du |d’)/, '') ?? '', types: types ? [types[1], types[2]] : [], puzzle: says.slice(1), badge, ct };
}
function Gyms() {
  return <>{GYMS.map(t => {
    const g = gymInfo(t);
    return <section key={t.id} class="wcard"><h2>{g.name}</h2>
      <p>{t.name !== '???' && <>Champion : <b>{t.name}</b>. </>}{g.types.length > 0 && <>Types : <b>{g.types.join(' et ')}</b>. </>}{g.badge && <>Récompense : <b>{g.badge}</b>{g.ct && <> et <b>{itemName(g.ct)}</b></>}.</>}</p>
      {g.puzzle.length > 0 && <details><summary>L’énigme</summary><Text lines={g.puzzle} /></details>}
      <table class="wtable"><tbody>{t.tiers.map(tier => <tr key={tier.badges}><th>{tier.badges ? `Avec ${tier.badges} Badge${tier.badges > 1 ? 's' : ''} ou plus` : 'Sans Badge'}</th><td><Team team={tier.team} /></td></tr>)}</tbody></table>
    </section>;
  })}</>;
}

function League() {
  const four = TRAINERS.filter(t => t.class === 'Conseil 4' || t.class === 'Maître');
  return <>{four.map(t => <section key={t.id} class="wcard"><h2>{t.class} {t.name}</h2>
    <details><summary>Son équipe</summary><Team team={t.tiers[0].team} />{t.grows && <p class="wnote">Ses Pokémon gagnent des niveaux à chaque nouvelle victoire à la Ligue.</p>}</details></section>)}</>;
}

function Quests() {
  const side = QUESTS.filter(q => !q.auto && !q.main);
  return <>{side.map(q => <QuestCard key={q.id} q={q} />)}</>;
}

function Legends() {
  const time = (t?: string) => t === 'nuit' ? ', la nuit' : t === 'jour' ? ', le jour' : '';
  return <>
    <h2>Gardiens</h2>
    <table class="wtable"><tbody>{GUARDIANS.map(g => <tr key={g.id}><th><Mon id={g.id} level={g.level} /></th><td><details><summary>Où et quand</summary>{where(g.map, g.x, g.y)}{time(g.time)}, {needs(g.when, g.id)}.</details></td></tr>)}</tbody></table>
    <h2>Fuyards</h2>
    <table class="wtable"><tbody>{RUNAWAYS.map(g => <tr key={g.id}><th><Mon id={g.id} level={g.level} /></th><td><details><summary>Où et quand</summary>{g.haunts === 'ciel' ? 'Dans le ciel, au-dessus des hauteurs' : 'Dans les plaines'} : regarde la carte du jeu. Ils apparaissent {needs(g.when)}.</details></td></tr>)}</tbody></table>
  </>;
}

function Spawns({ table }: { table: Table }) {
  const total = table.mons.reduce((n, m) => n + m.rate, 0);
  const when = (m: Spawn) => [m.time, m.seasons?.map(s => SEASON_NAMES[s].toLowerCase()).join(' ou '), m.weathers?.map(w => CLIMATE.weathers[w].name.toLowerCase()).join(' ou '), ['', '', 'Super Canne', 'Méga Canne'][m.rod ?? 0]].filter(Boolean).map(t => `, ${t}`).join('');
  return <ul class="wspawns">{[...table.mons].sort((a, b) => b.rate - a.rate).map((m, i) => <li key={i}><Mon id={m.species} /><small>{Math.round(m.rate / total * 100)} %{when(m)}</small></li>)}</ul>;
}
function Wild() {
  const [open, setOpen] = useState('herbe');
  const groups: [string, string, Record<string, Table>][] = [['herbe', 'Herbes et grottes', ENC.biomes], ['lieux', 'Lieux particuliers', ENC.places], ['surf', 'Sur l’eau', { ...ENC.surf.biomes, ...ENC.surf.places }], ['peche', 'À la pêche', { ...ENC.peche.biomes, ...ENC.peche.places }], ['lave', 'Sur la lave', { ...ENC.lave.biomes, ...ENC.lave.places }]];
  const [, , list] = groups.find(g => g[0] === open)!;
  return <>
    <div class="wtabs" role="tablist">{groups.map(([id, label]) => <button key={id} role="tab" aria-selected={open === id} onClick={() => setOpen(id)}>{label}</button>)}</div>
    {Object.entries(list).map(([id, t]) => <section key={id} class="wcard"><h2>{HABITATS[id] ?? id} <small>N. {t.levels[0]} à {t.levels[1]}</small></h2><Spawns table={t} /></section>)}
  </>;
}

function Prize({ list }: { list: Command[] }) {
  return <>{list.map((c, i) => 'money' in c ? <span key={i} class="witem">{(c.money as number).toLocaleString('fr-FR')} ₽</span> : 'give' in c ? <Item key={i} id={c.give} count={c.count} /> : 'find' in c ? <Item key={i} id={c.find} count={c.count} /> : null)}</>;
}
function Cups() {
  return <>{CUPS.map(c => <section key={c.id} class="wcard"><h2>{c.name}</h2>
    <p>{c.needs?.badges ? `Dès ${c.needs.badges} Badge${c.needs.badges > 1 ? 's' : ''}` : 'Après la Ligue'}. Adversaires de niveau {c.level}, {c.rounds.length} tours : {c.rounds.join(', ')}.</p>
    <p class="wgain">Première victoire : <Prize list={c.first} /></p>
    <p class="wgain">Ensuite : <Prize list={c.again} /></p></section>)}</>;
}

const AUTO: Record<string, () => ComponentChildren> = { progression: Progression, arenes: Gyms, ligue: League, quetes: Quests, legendaires: Legends, sauvages: Wild, coupes: Cups };

// --- Squelette ---

function Wiki({ ready }: { ready: boolean }) {
  const read = () => PAGES.some(p => p.id === location.hash.slice(1)) ? location.hash.slice(1) : 'accueil';
  const [at, setAt] = useState(read);
  useEffect(() => { const f = () => { setAt(read()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const page = PAGES.find(p => p.id === at)!, Auto = AUTO[at];
  useEffect(() => { document.title = `${page.title} · Guide Pokémon Hydrogen`; }, [at]);
  return <div class="wiki">
    <header><a class="wlogo" href="#accueil"><small>Pokémon</small> Hydrogen <span>Guide</span></a><a class="wplay" href="../">Jouer</a></header>
    <nav>{PAGES.map(p => <a key={p.id} href={`#${p.id}`} aria-current={p.id === at ? 'page' : undefined}>{p.title}</a>)}</nav>
    <main>
      {ready && !pack && <p class="wnopack">Images absentes : ouvre le jeu sur ce navigateur et importe le fichier hydrogen.pack. Le guide affichera alors les Pokémon, les objets et leurs noms français.</p>}
      <h1>{page.title}</h1>
      <Text lines={page.text} />
      {Auto && ready && <Auto />}
    </main>
  </div>;
}

const root = document.getElementById('app')!;
render(<Wiki ready={false} />, root);
findPack().then(p => {
  if (p && !p.outdated) { pack = p; loadNames(p); }
  rewards(TRAINERS);
  render(<Wiki ready />, root);
});
