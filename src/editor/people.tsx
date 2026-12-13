/** Personnages dessines par le jeu (content/characters.json) : corps, cheveux, vetements, accessoires, couleurs. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Pack } from '../world/assets.ts';
import { dress, portrait } from '../world/cast.ts';
import { COLORS, FRAMES, PARTS, PLAIN, shuffle, type Character, type Colour, type Look, type Part } from '../world/look.ts';
import { CharSprite } from './chars.tsx';
import { Bar, load, plain, Text, useDoc } from './kit.tsx';
import { slug } from './teams.tsx';

type Cast = Record<string, Character>;
const FILE = 'characters.json', GROUPS = ['Corps', 'Cheveux', 'Vêtements', 'Accessoires'] as const;
const parts = Object.keys(PARTS) as Part[], colours = Object.keys(COLORS) as Colour[];
const VIEWS = [['De face', 1], ['De dos', 0], ['Gauche', 2], ['Droite', 3]] as const;

/** Les autres onglets montrent les personnages tels qu'ils sont ici. */
const known = new Set<string>();
function sync(pack: Pack, all: Cast): void {
  for (const id of known) if (!all[id]) { delete pack.chars[id]; known.delete(id); }
  for (const [id, c] of Object.entries(all)) { dress(pack, id, c); known.add(id); }
}

/** Fichiers de contenu qui citent ce personnage. */
async function uses(id: string): Promise<string[]> {
  const files = Object.keys(import.meta.glob('/content/**/*.json')).filter(f => !f.endsWith(FILE));
  const cites = (v: unknown): boolean => !!v && typeof v === 'object' && Object.entries(v).some(([k, x]) => (k === 'char' && x === id) || cites(x));
  const found = await Promise.all(files.map(async f => {
    const r = await fetch(f, { cache: 'no-store' });
    if (!r.ok) throw new Error(`Lecture impossible de ${f}`);
    return cites(await r.json()) ? f.replace('/content/', '') : '';
  }));
  return found.filter(Boolean);
}

function Doll({ look, frame = 4, scale = 2 }: { look: Partial<Look>; frame?: number; scale?: number }) {
  const key = JSON.stringify(look), url = useMemo(() => portrait(look), [key]), s = 32 * scale;
  return <span class="sprite" style={{ width: `${s}px`, height: `${s}px`, backgroundImage: `url(${url})`, backgroundSize: `${s * FRAMES}px`, backgroundPositionX: `${-frame * s}px` }} />;
}

function Stage({ look }: { look: Look }) {
  const [walk, setWalk] = useState(true), [step, setStep] = useState(0);
  useEffect(() => {
    if (!walk) return setStep(0);
    const t = setInterval(() => setStep(n => (n + 1) % 4), 160);
    return () => clearInterval(t);
  }, [walk]);
  return <div class="stage"><Doll look={look} frame={4 + step} scale={7} />
    <div class="views">{VIEWS.map(([l, d]) => <figure key={l}><Doll look={look} frame={d * 4 + step} scale={2} /><figcaption>{l}</figcaption></figure>)}</div>
    <label class="check"><input type="checkbox" checked={walk} onChange={e => setWalk(e.currentTarget.checked)} />En marche</label></div>;
}

export function People({ pack }: { pack: Pack }) {
  const doc = useDoc<Cast>(FILE), [id, setId] = useState(''), [search, setSearch] = useState(''), [note, setNote] = useState('');
  const all = typeof doc === 'string' ? undefined : doc.value;
  // Avant l'affichage de la liste, qui lit les images du pack.
  useMemo(() => { if (all) sync(pack, all); }, [all]);
  // En quittant l'onglet, ce qui n'est pas enregistre disparait.
  useEffect(() => () => { void load<Cast>(FILE).then(v => sync(pack, v)); }, []);
  if (typeof doc === 'string') return <p>{doc}</p>;
  const list = doc.value, at = list[id] ? id : Object.keys(list)[0], c = list[at];
  const fresh = (base: string) => { let n = base, i = 2; while (list[n] || pack.chars[n]) n = `${base}-${i++}`; return n; };
  const add = (base: string, n: Character) => { const k = fresh(base); doc.edit(d => { d[k] = n; }); setId(k); setSearch(''); setNote(''); };
  /** Refuse de casser un dresseur ou une carte. */
  const free = async (what: string): Promise<boolean> => {
    const used = await uses(at).catch(e => [String(e.message)]);
    setNote(used.length ? `${what} impossible : « ${c.name} » est utilisé dans ${used.join(', ')}.` : '');
    return !used.length;
  };
  const rename = async (text: string) => {
    const next = slug(text);
    if (!next || next === at) return;
    if (list[next] || pack.chars[next]) return setNote('Cet identifiant est déjà pris.');
    if (!await free('Changement d’identifiant')) return;
    doc.edit(d => { const old = Object.entries(d); for (const [k] of old) delete d[k]; for (const [k, v] of old) d[k === at ? next : k] = v; });
    setId(next);
  };
  return <><Bar doc={doc}><button onClick={() => add('nouveau', { name: 'Nouveau', look: { ...PLAIN } })}>Nouveau personnage</button>
    <button onClick={() => add('nouveau', { name: 'Nouveau', look: shuffle(PLAIN) })}>Nouveau au hasard</button>
    {c && <><button onClick={() => add(at, { ...structuredClone(c), name: `${c.name} (copie)` })}>Dupliquer</button>
      <button onClick={async () => { if (await free('Suppression') && confirm(`Supprimer ${c.name} ?`)) doc.edit(d => { delete d[at]; }); }}>Supprimer</button></>}</Bar>
    <div class="split"><nav><input type="search" aria-label="Chercher un personnage" placeholder="Chercher un personnage" value={search} onInput={e => setSearch(e.currentTarget.value)} />
      {Object.entries(list).filter(([k, x]) => plain(`${x.name} ${k}`).includes(plain(search))).map(([k, x]) => <button key={k} aria-pressed={k === at} onClick={() => { setId(k); setNote(''); }}><CharSprite pack={pack} char={k} /><span><b>{x.name}</b><small>{k}</small></span></button>)}</nav>
      {c && <main class="person">{note && <p class="warn" role="alert">{note}</p>}
        <Sheet id={at} c={c} rename={t => void rename(t)} edit={f => doc.edit(d => f(d[at]))} /></main>}</div></>;
}

function Sheet({ id, c, edit, rename }: { id: string; c: Character; edit: (f: (c: Character) => void) => void; rename: (id: string) => void }) {
  const [group, setGroup] = useState<typeof GROUPS[number]>('Corps'), [keep, setKeep] = useState<ReadonlySet<string>>(new Set());
  const look: Look = { ...PLAIN, ...c.look };
  const set = (k: Part | Colour, v: string) => { if (look[k] !== v) edit(d => { (d.look as Record<string, string>)[k] = v; }); };
  const lock = (k: string) => <label class="check"><input type="checkbox" aria-label={`Garder : ${k in PARTS ? PARTS[k as Part].label : `couleur ${COLORS[k as Colour].label}`}`} checked={keep.has(k)} onChange={e => { const n = new Set(keep); if (e.currentTarget.checked) n.add(k); else n.delete(k); setKeep(n); }} />Garder</label>;
  return <><aside><Stage look={look} />
    <button class="primary" onClick={() => edit(d => { d.look = shuffle(look, keep); })}>Mélanger au hasard</button>
    <small>Les choix cochés « Garder » ne bougent pas.{keep.size > 0 && ` (${keep.size})`}</small>
    <label>Nom<Text key={`n${id}`} label="Nom" value={c.name} onSet={v => edit(d => { d.name = v; })} /></label>
    <label>Identifiant<Text key={`i${id}`} label="Identifiant" value={id} onSet={rename} title="Les dresseurs et les cartes retrouvent le personnage par cet identifiant" /></label></aside>
    <div><div class="tabs">{GROUPS.map(g => <button key={g} aria-pressed={g === group} onClick={() => setGroup(g)}>{g}</button>)}</div>
      {parts.filter(k => PARTS[k].group === group).map(k => <section key={k} class="part" aria-label={PARTS[k].label}><header><h3>{PARTS[k].label}</h3>{lock(k)}</header>
        <div class="choices">{Object.entries(PARTS[k].of).map(([v, l]) => <button key={v} aria-pressed={look[k] === v} onClick={() => set(k, v)}><Doll look={{ ...look, [k]: v }} /><small>{l}</small></button>)}</div></section>)}
      <h2>Couleurs</h2>
      {colours.filter(k => COLORS[k].group === group).map(k => <section key={k} class="part colour" aria-label={`Couleur : ${COLORS[k].label}`}><header><h3>{COLORS[k].label}</h3>{lock(k)}</header>
        <div class="swatches">{COLORS[k].of.map(v => <button key={v} aria-label={v} title={v} aria-pressed={look[k] === v} style={{ background: v }} onClick={() => set(k, v)} />)}
          <label>Autre <input type="color" aria-label={`Autre couleur : ${COLORS[k].label}`} value={look[k]} onChange={e => set(k, e.currentTarget.value)} /></label></div></section>)}</div></>;
}
