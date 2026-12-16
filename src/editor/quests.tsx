/** Quetes : titres, etapes et conditions (content/quests.json). */
import { useMemo, useState } from 'preact/hooks';
import itemsJson from '../../content/items.json';
import trainersJson from '../../content/trainers.json';
import { CHAMPIONS } from '../game/champions.ts';
import { MAPS } from '../game/places.ts';
import { MILESTONES } from '../game/quests.ts';
import type { Command, Condition, Quest, Trainer } from '../game/types.ts';
import { itemName, speciesName } from '../ui/names.ts';
import { sideFlags, stepReward } from './savedoc.ts';
import { Bar, Find, Num, plain, Text, useDoc, type Option } from './kit.tsx';
import { slug } from './teams.tsx';

/** Ce que les scripts du jeu posent, et ou : drapeaux et quetes lancees. */
export interface Sources { flags: Map<string, string[]>; starts: Map<string, string[]> }
export function sources(): Sources {
  const flags: Sources['flags'] = new Map(), starts: Sources['starts'] = new Map();
  const note = (m: Map<string, string[]>, k: string, where: string) => { const l = m.get(k) ?? []; if (!l.includes(where)) m.set(k, [...l, where]); };
  const read = (list: Command[] | undefined, where: string): void => list?.forEach(c => {
    if ('set' in c) note(flags, c.set, where);
    if ('add' in c) note(flags, c.add, where);
    if ('quest' in c) note(starts, c.quest, where);
    if ('battle' in c) read(c.win, where);
    if ('if' in c) { read(c.then, where); read(c.else, where); }
    if ('ask' in c) c.options.forEach(o => read(o.then, where));
  });
  for (const m of Object.values(MAPS)) {
    for (const n of m.npcs) read(n.script, `${n.id} (${m.name}, ${n.x},${n.y})`);
    for (const p of m.props) read(p.script, `${p.model} (${m.name}, ${p.x},${p.y})`);
  }
  for (const t of trainersJson as Trainer[]) { note(flags, `battu.${t.id}`, `victoire contre ${t.class} ${t.name}`); read(t.win, `victoire contre ${t.class} ${t.name}`); }
  for (const [id, m] of Object.entries(MILESTONES)) note(flags, id, m.what);
  return { flags, starts };
}

const KINDS = { flag: 'Un événement a eu lieu', item: 'Le sac contient', badges: 'Nombre de badges', badge: 'Un badge précis', quest: 'Une quête en est à', mon: 'L’équipe compte ce Pokémon', all: 'Toutes ces conditions', any: 'Au moins une de ces conditions', not: 'Le contraire de' };
type Kind = keyof typeof KINDS;
const kindOf = (c: Condition) => (Object.keys(KINDS) as Kind[]).find(k => k in c)!;
const blank = (k: Kind): Condition => ({ flag: { flag: '' }, item: { item: 'potion' }, badges: { badges: 1 }, badge: { badge: CHAMPIONS[0].id }, quest: { quest: '' }, mon: { mon: 'pikachu' }, all: { all: [{ flag: '' }] }, any: { any: [{ flag: '' }] }, not: { not: { flag: '' } } } as Record<Kind, Condition>)[k];
/** Conditions sans effet : evenement que rien ne declenche, quete inconnue, groupe vide. */
export function faults(c: Condition, s: Sources, ids: string[]): string[] {
  if ('flag' in c) return !c.flag ? ['Événement à choisir.'] : s.flags.has(c.flag) || /^(veilleuse|visite|revanche|legende|coupe)\./.test(c.flag) ? [] : [`Rien dans le jeu ne déclenche « ${c.flag} » pour l’instant.`];
  if ('quest' in c) return ids.includes(c.quest) ? [] : ['Quête à choisir.'];
  if ('all' in c || 'any' in c) { const l = 'all' in c ? c.all : c.any; return l.length ? l.flatMap(x => faults(x, s, ids)) : ['Groupe sans condition.']; }
  return 'not' in c ? faults(c.not, s, ids) : [];
}

let bag: Option[] | null = null;
const BAG = () => bag ??= Object.keys(itemsJson).map((id): Option => [id, itemName(id)]).sort((a, b) => a[1].localeCompare(b[1], 'fr'));

function Cond({ c, set, src, quests, remove }: { c: Condition; set: (c: Condition) => void; src: Sources; quests: Quest[]; remove?: () => void }) {
  const kind = kindOf(c), flags = useMemo(() => [...src.flags.keys()].sort(), [src]), group = 'all' in c ? c.all : 'any' in c ? c.any : null, regroup = (l: Condition[]) => set('any' in c ? { any: l } : { all: l });
  const q = 'quest' in c ? quests.find(x => x.id === c.quest) : undefined;
  return <div class="cond"><div class="tools"><select aria-label="Type de condition" value={kind} onChange={e => set(blank(e.currentTarget.value as Kind))}>{(Object.keys(KINDS) as Kind[]).map(k => <option key={k} value={k}>{KINDS[k]}</option>)}</select>
      {'flag' in c && <><input aria-label="Événement" list="drapeaux" value={c.flag} onChange={e => set({ ...c, flag: e.currentTarget.value.trim() })} /><datalist id="drapeaux">{flags.map(f => <option key={f} value={f} />)}</datalist></>}
      {'item' in c && <><Find label="Objet" options={BAG()} value={c.item} onPick={id => set({ ...c, item: id })} /><Num label="Quantité" min={1} max={99} value={c.count ?? 1} onSet={n => set(n > 1 ? { item: c.item, count: n } : { item: c.item })} /></>}
      {'badges' in c && <Num label="Badges" min={1} max={8} value={c.badges} onSet={n => set({ badges: n })} />}
      {'badge' in c && <input aria-label="Badge" value={c.badge} onChange={e => set({ badge: slug(e.currentTarget.value) })} />}
      {'quest' in c && <><select aria-label="Quête" value={c.quest} onChange={e => set({ quest: e.currentTarget.value })}><option value="">Choisir</option>{quests.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select>
        {q && <select aria-label="Étape" value={c.step ?? 0} onChange={e => { const n = Number(e.currentTarget.value); set(n ? { quest: c.quest, step: n } : { quest: c.quest }); }}>{q.steps.map((s, i) => <option key={i} value={i}>{i ? `Étape ${i + 1}` : 'Commencée'} : {s.text.slice(0, 50)}</option>)}<option value={q.steps.length}>Terminée</option></select>}</>}
      {'mon' in c && <input aria-label="Pokémon" value={c.mon} onChange={e => set({ mon: slug(e.currentTarget.value).replace(/-/g, '') })} />}
      {remove && <button onClick={remove}>Retirer</button>}</div>
    {'flag' in c && src.flags.has(c.flag) && <small>Déclenché par : {src.flags.get(c.flag)!.slice(0, 4).join(' ; ')}</small>}
    {'not' in c && <Cond c={c.not} set={n => set({ not: n })} src={src} quests={quests} />}
    {group && <>{group.map((x, i) => <Cond key={i} c={x} src={src} quests={quests} set={n => regroup(group.map((y, j) => j === i ? n : y))} remove={() => regroup(group.filter((_, j) => j !== i))} />)}<button onClick={() => regroup([...group, { flag: '' }])}>Ajouter une condition</button></>}</div>;
}

export function QuestEditor() {
  const doc = useDoc<Quest[]>('quests.json'), [id, setId] = useState(''), [search, setSearch] = useState(''), src = useMemo(sources, []);
  if (typeof doc === 'string') return <p>{doc}</p>;
  const list = doc.value, q = list.find(x => x.id === id) ?? list[0], at = list.indexOf(q), ids = list.map(x => x.id), edit = (f: (q: Quest) => void) => doc.edit(d => f(d[at]));
  const problems = (x: Quest) => [...x.steps.flatMap((s, i) => faults(s.done, src, ids).map(t => `Étape ${i + 1} : ${t}`)), ...x.auto || src.starts.has(x.id) ? [] : [`Aucun personnage ne lance cette quête : il faut la commande {"quest":"${x.id}"} dans un script, à ajouter depuis l’onglet Carte.`]];
  const add = () => { let n = 1; while (ids.includes(`quete-${n}`)) n++; doc.edit(d => { d.push({ id: `quete-${n}`, title: 'Nouvelle quête', steps: [{ text: 'À écrire.', done: { flag: `quete-${n}.fin` } }] }); }); setId(`quete-${n}`); };
  const move = (by: number) => doc.edit(d => { const [x] = d.splice(at, 1); d.splice(at + by, 0, x); });
  return <><Bar doc={doc}><button onClick={add}>Nouvelle quête</button>{q && <><button disabled={at === 0} onClick={() => move(-1)}>Monter</button><button disabled={at === list.length - 1} onClick={() => move(1)}>Descendre</button>
      <button onClick={() => { if (confirm(`Supprimer « ${q.title} » ? Les parties qui l’ont commencée ne la verront plus.`)) doc.edit(d => { d.splice(at, 1); }); }}>Supprimer</button></>}</Bar>
    <div class="split"><nav><input type="search" aria-label="Chercher une quête" placeholder="Chercher une quête" value={search} onInput={e => setSearch(e.currentTarget.value)} />
      {list.filter(x => plain(`${x.title} ${x.id}`).includes(plain(search))).map(x => <button key={x.id} aria-pressed={x === q} onClick={() => setId(x.id)}><span><b>{x.main ? '★ ' : ''}{x.title}</b><small>{x.steps.length} étape(s){problems(x).length > 0 && ', à vérifier'}</small></span></button>)}</nav>
      {q && <main key={at}>
        {problems(q).length > 0 && <ul class="problems">{problems(q).map(p => <li key={p}>{p}</li>)}</ul>}
        <section class="fields"><label style={{ flex: '1 1 20rem' }}>Titre<Text label="Titre" value={q.title} onSet={v => edit(d => { d.title = v; })} /></label>
          <label>Identifiant<Text label="Identifiant" value={q.id} title="Les sauvegardes et les scripts retrouvent la quête par cet identifiant" onSet={v => { const n = slug(v); if (n && !ids.includes(n) && (!src.starts.has(q.id) || confirm('Des scripts ou des sauvegardes utilisent déjà cet identifiant. Le changer quand même ?'))) { edit(d => { d.id = n; }); setId(n); } }} /></label>
          <label class="check"><input type="checkbox" checked={!!q.main} onChange={e => { const on = e.currentTarget.checked; edit(d => { if (on) d.main = true; else delete d.main; }); }} />Quête de l’histoire</label>
          <label class="check"><input type="checkbox" checked={!!q.auto} onChange={e => { const on = e.currentTarget.checked; edit(d => { if (on) d.auto = true; else delete d.auto; }); }} />Lancée au début de la partie</label></section>
        {src.starts.has(q.id) && <p><small>Lancée par : {src.starts.get(q.id)!.join(' ; ')}</small></p>}
        {q.steps.map((s, i) => <section class="tier" key={i}><header><h2>Étape {i + 1}</h2><button disabled={!i} onClick={() => edit(d => { [d.steps[i - 1], d.steps[i]] = [d.steps[i], d.steps[i - 1]]; })}>Avancer</button><button disabled={q.steps.length < 2} onClick={() => edit(d => { d.steps.splice(i, 1); })}>Supprimer</button></header>
          <label>Ce que lit le joueur<Text label={`Texte de l’étape ${i + 1}`} rows={2} value={s.text} onSet={v => edit(d => { d.steps[i].text = v; })} /></label>
          <label>Objectif affiché à l’écran (facultatif)<Text label={`Objectif de l’étape ${i + 1}`} value={s.hint ?? ''} onSet={v => edit(d => { if (v.trim()) d.steps[i].hint = v.trim(); else delete d.steps[i].hint; })} /></label>
          <p style={{ margin: '.6rem 0 .2rem' }}>Remplie quand :</p><Cond c={s.done} src={src} quests={list} set={c => edit(d => { d.steps[i].done = c; })} />{(() => { const r = stepReward(q, i, trainersJson as Trainer[]), side = [...sideFlags(q, trainersJson as Trainer[])].filter(([, at]) => at === i).map(([fl]) => fl), got = [...Object.entries(r.items).map(([id, n]) => n > 1 ? `${itemName(id)} x${n}` : itemName(id)), ...r.mons.map(m => `${speciesName(m.species)} N. ${m.level}`)]; return (got.length > 0 || side.length > 0) && <p><small>{got.length > 0 && <>Rapporte : {got.join(', ')}. </>}{side.length > 0 && <>Pose aussi : {side.join(', ')}.</>} Lu dans les scripts ; l’éditeur de partie s’en sert.</small></p>; })()}</section>)}
        <p><button onClick={() => edit(d => { d.steps.push({ text: 'À écrire.', done: { flag: '' } }); })}>Ajouter une étape</button></p></main>}</div></>;
}
