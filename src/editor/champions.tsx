/** Champions en revanche : lieux, repliques, recompenses, equipes tirees au sort (content/champions.json). */
import { useMemo, useState } from 'preact/hooks';
import itemsJson from '../../content/items.json';
import trainersJson from '../../content/trainers.json';
import { squad, type Champion, type Haunt } from '../game/champions.ts';
import { MAPS } from '../game/places.ts';
import type { Dir, Trainer, TrainerMon } from '../game/types.ts';
import { MonImage } from '../ui/mon.tsx';
import { itemName, speciesName } from '../ui/names.ts';
import type { Pack } from '../world/assets.ts';
import { CharSprite } from './chars.tsx';
import { Bar, Find, ITEMS, Num, Text, useDoc, type Option } from './kit.tsx';
import { faults } from './championdoc.ts';
import { MonCard } from './teams.tsx';

interface File { hours: number; champions: Champion[] }
type Fighter = Champion['ace'];

const TRAINERS = trainersJson as unknown as Trainer[];
const DIRS: [Dir, string][] = [['down', 'bas'], ['up', 'haut'], ['left', 'gauche'], ['right', 'droite']];
/** Le niveau d'une revanche est calcule par le jeu : la fiche en montre un, pour les attaques automatiques. */
const SHOWN = 50;
const arena = (id: string) => MAPS[`arene-${id}`]?.name ?? id;
const OUTSIDE = Object.values(MAPS).filter(m => !m.house && !m.arena).map(m => [m.id, m.name] as Option);

let prizes: Option[] | null = null;
/** Objets du jeu, Mega-Gemmes comprises. */
const PRIZES = () => prizes ??= [...new Map([...ITEMS(), ...Object.keys(itemsJson).map((id): Option => [id, itemName(id)])]).entries()].sort((a, b) => a[1].localeCompare(b[1], 'fr'));

export function ChampionEditor({ pack }: { pack: Pack }) {
  const doc = useDoc<File>('champions.json'), [id, setId] = useState('');
  if (typeof doc === 'string') return <p>{doc}</p>;
  const list = doc.value.champions, c = list.find(x => x.id === id) ?? list[0], at = list.indexOf(c), t = TRAINERS.find(x => x.id === c.id);
  const edit = (f: (c: Champion) => void) => doc.edit(d => f(d.champions[at]));
  return <><Bar doc={doc}><label class="inline">Change de lieu toutes les <Num label="Heures entre deux lieux" min={1} max={48} value={doc.value.hours} onSet={n => doc.edit(d => { d.hours = n; })} /> heures</label></Bar>
    <div class="split"><nav>{list.map(x => { const tr = TRAINERS.find(y => y.id === x.id); return <button key={x.id} aria-pressed={x === c} onClick={() => setId(x.id)}>{tr && <CharSprite pack={pack} char={tr.char} />}<span><b>{arena(x.id)}</b><small>{x.places.length} lieux, {x.pool.length + 1} Pokémon{faults(x).length > 0 && ', à vérifier'}</small></span></button>; })}</nav>
      <main key={c.id}>
        <p><small>Battu une première fois à son arène (onglet Équipes, dresseur « {c.id} »{t ? ` : ${t.class} ${t.name}` : ''}), il part se promener et propose des revanches. L’équipe et le lieu changent à chaque période.</small></p>
        {faults(c).length > 0 && <ul class="problems">{faults(c).map(p => <li key={p}>{p}</li>)}</ul>}
        <section class="fields lines">{([['intro', 'Avant le combat'], ['lose', 'En perdant'], ['after', 'Quand on lui reparle']] as const).map(([k, l]) =>
          <label key={k}>{l}<Text label={l} rows={3} value={c.lines[k]} onSet={v => edit(d => { d.lines[k] = v; })} /></label>)}</section>
        <Places c={c} edit={edit} />
        <Rewards c={c} edit={edit} />
        <Team c={c} pack={pack} edit={edit} />
        <Preview c={c} pack={pack} />
      </main></div></>;
}

function Places({ c, edit }: { c: Champion; edit: (f: (c: Champion) => void) => void }) {
  const set = (i: number, f: (p: Haunt) => void) => edit(d => f(d.places[i]));
  return <section class="tier"><header><h2>Lieux</h2></header>
    <p><small>Un lieu est tiré au hasard à chaque période, parmi ceux que les Badges du joueur ouvrent. L’indice s’affiche dans les Quêtes du joueur.</small></p>
    {c.places.map((p, i) => <div class="haunt" key={i}>
      <div class="fields">
        {p.home ? <b>Chez lui, à son arène</b> : <>
          <label>Carte<select value={p.map} onChange={e => { const m = e.currentTarget.value; set(i, q => { q.map = m; }); }}>{OUTSIDE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label>X<Num label="X" max={9999} value={p.x} onSet={n => set(i, q => { q.x = n; })} /></label>
          <label>Y<Num label="Y" max={9999} value={p.y} onSet={n => set(i, q => { q.y = n; })} /></label>
          <label>Regarde vers<select value={p.dir} onChange={e => { const v = e.currentTarget.value as Dir; set(i, q => { q.dir = v; }); }}>{DIRS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label>Dès<Num label="Badges requis" max={8} value={p.badges ?? 0} onSet={n => set(i, q => { if (n) q.badges = n; else delete q.badges; })} /> Badge(s)</label>
          <a class="button" href={`/?ici=${p.map},${p.x},${p.y + 1}`} target="hydrogen">Voir en jeu</a></>}
        <button disabled={p.home} onClick={() => edit(d => { d.places.splice(i, 1); })}>Retirer</button>
      </div>
      <label>Indice<Text label={`Indice du lieu ${i + 1}`} rows={2} value={p.hint} onSet={v => set(i, q => { q.hint = v; })} /></label>
    </div>)}
    <button onClick={() => edit(d => { const last = d.places.filter(q => !q.home).at(-1); d.places.push({ map: last?.map ?? 'atomia', x: last?.x ?? 0, y: last?.y ?? 0, dir: 'down', hint: 'À écrire.' }); })}>Ajouter un lieu</button></section>;
}

function Rewards({ c, edit }: { c: Champion; edit: (f: (c: Champion) => void) => void }) {
  return <section class="tier"><header><h2>Récompenses</h2></header>
    <p><small>Une par revanche gagnée, à tour de rôle : la première victoire donne la première, et ainsi de suite, puis on recommence.</small></p>
    <ol class="prizes">{c.rewards.map((r, i) => <li key={i}><Find label={`Récompense ${i + 1}`} options={PRIZES()} value={r.give} onPick={id => edit(d => { d.rewards[i].give = id; })} />
      <Num label="Quantité" min={1} max={99} value={r.count ?? 1} onSet={n => edit(d => { if (n > 1) d.rewards[i].count = n; else delete d.rewards[i].count; })} />
      <button disabled={!i} onClick={() => edit(d => { [d.rewards[i - 1], d.rewards[i]] = [d.rewards[i], d.rewards[i - 1]]; })}>Avancer</button>
      <button disabled={c.rewards.length < 2} onClick={() => edit(d => { d.rewards.splice(i, 1); })}>Retirer</button></li>)}</ol>
    <button onClick={() => edit(d => { d.rewards.push({ give: 'rarecandy' }); })}>Ajouter une récompense</button></section>;
}

/** Une fiche de Pokemon sans niveau : on edite une copie avec un niveau d'affichage, puis on le retire. */
const leveled = (m: Fighter): TrainerMon => ({ ...m, level: SHOWN } as TrainerMon);
const unleveled = (m: TrainerMon): Fighter => { const { level: _, ...rest } = m; return rest; };

function Team({ c, pack, edit }: { c: Champion; pack: Pack; edit: (f: (c: Champion) => void) => void }) {
  const card = (m: Fighter, put: (d: Champion, m: Fighter) => void, j: number, remove?: () => void) => <MonCard key={j} m={leveled(m)} pack={pack} noLevel first={j <= 0} alone={!remove}
    edit={f => edit(d => { const x = leveled(j < 0 ? d.ace : d.pool[j]); f(x); put(d, unleveled(x)); })}
    up={() => edit(d => { [d.pool[j - 1], d.pool[j]] = [d.pool[j], d.pool[j - 1]]; })} remove={remove ?? (() => {})} />;
  return <>
    <section class="tier"><header><h2>Pokémon de tête</h2></header><p><small>Toujours là, en dernier, deux niveaux au-dessus des autres.</small></p>
      <div class="team">{card(c.ace, (d, m) => { d.ace = m; }, -1)}</div></section>
    <section class="tier"><header><h2>Réserve ({c.pool.length})</h2></header>
      <p><small>Le reste de l’équipe est tiré dans la réserve à chaque revanche : 2 à 5 Pokémon selon les Badges du joueur. Le jeu fait évoluer ou rajeunir chacun selon le niveau. Sous le niveau 40, ou s’il est rajeuni, il prend les attaques de son niveau et un talent au hasard.</small></p>
      <div class="team">{c.pool.map((m, j) => card(m, (d, x) => { d.pool[j] = x; }, j, c.pool.length > 1 ? () => edit(d => { d.pool.splice(j, 1); }) : undefined))}
        {c.pool.length < 20 && <button class="add" onClick={() => edit(d => { d.pool.push({ species: 'bidoof', moves: [] }); })}>Ajouter un Pokémon</button>}</div></section></>;
}

function Preview({ c, pack }: { c: Champion; pack: Pack }) {
  const [badges, setBadges] = useState(8), [wins, setWins] = useState(0), [turn, setTurn] = useState(() => Math.floor(Date.now() / 3_600_000));
  const team = useMemo(() => squad(c, turn, badges, wins), [c, turn, badges, wins]);
  return <section class="tier"><header><h2>Équipe affrontée</h2>
    <label>Badges du joueur <input type="range" aria-label="Badges du joueur" min={1} max={8} value={badges} onInput={e => setBadges(Number(e.currentTarget.value))} /> {badges}</label>
    <label>Revanches déjà gagnées <Num label="Revanches gagnées" max={50} value={wins} onSet={setWins} /></label>
    <button onClick={() => setTurn(n => n + 1)}>Autre tirage</button></header>
    <p class="preview">{team.map((m, i) => <span key={i}><MonImage pack={pack} mon={{ species: m.species, shiny: !!m.shiny, gender: m.gender ?? 'M' }} size={64} />{speciesName(m.species)} N. {m.level}</span>)}</p>
    <p><small>Récompense de la prochaine victoire : {(() => { const r = c.rewards[wins % Math.max(1, c.rewards.length)]; return r ? `${itemName(r.give)}${r.count ? ` x${r.count}` : ''}` : 'aucune'; })()}.</small></p></section>;
}
