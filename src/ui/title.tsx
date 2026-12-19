/** Ecran titre : trois parties, creation du personnage, copies de secours. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { openMap } from '../game/places.ts';
import { speciesNum } from '../game/mons.ts';
import { newGame, SPAWNS } from '../game/start.ts';
import { INTRO, proposals, QUESTIONS } from '../game/starters.ts';
import type { Save } from '../game/types.ts';
import { parseSave } from '../save/schema.ts';
import { SLOTS, type Backup, type LoadResult, type Store } from '../save/store.ts';
import { Pack } from '../world/assets.ts';
import { CURRENT, MINIMUM, missing } from '../world/packs.ts';
import { outfitId, PROTAGONISTS } from '../world/outfit.ts';
import { Flyover } from './flyover.tsx';
import { Icon, MonIcon, Types } from './icons.tsx';
import { date, exportSave, FileButton, music, Person, playTime, Volume } from './kit.tsx';
import { MonImage } from './mon.tsx';
import { loadNames, speciesName } from './names.ts';

async function findPack(store: Store): Promise<Pack | null> {
  if (import.meta.env.DEV) {
    const r = await fetch('/__pack');
    if (r.ok) return Pack.from(await r.arrayBuffer());
  }
  const data = await store.getFile('pack');
  return data ? Pack.from(data) : null;
}

/** Contenu des trois emplacements. */
async function readSlots(store: Store): Promise<LoadResult[]> {
  const out: LoadResult[] = [];
  for (const s of SLOTS) { store.slot = s; out.push(await store.load()); }
  return out;
}

const Summary = ({ save }: { save: Save }) => <small>{save.name}, {save.badges.length} badge(s), {playTime(save.playSeconds)}</small>;
const Team = ({ save, pack }: { save: Save; pack: Pack }) => <span class="team">{save.party.map(m => <MonIcon key={m.uid} pack={pack} species={m.species} size={40} />)}</span>;

/** Ce qu'on veut mettre dans un emplacement : une partie neuve, un fichier. */
type Placing = { save: Save } | 'new';
type View = { at: 'menu' } | { at: 'create'; slot: number } | { at: 'slots'; placing?: Placing } | { at: 'backups'; slot: number; list: Backup[] };

export function Title({ store, onPlay }: { store: Store; onPlay: (save: Save, pack: Pack) => void }) {
  const [pack, setPack] = useState<Pack | null>(), [slots, setSlots] = useState<LoadResult[]>(), [view, setView] = useState<View>({ at: 'menu' }), [error, setError] = useState(''), [spawn, setSpawn] = useState<number | null>(null);
  const fail = (e: unknown) => setError(String((e as Error).message));
  const usePack = (p: Pack | null) => { if (p) loadNames(p); music.pack = p; setPack(p); };
  useEffect(() => { if (pack) music.title(); }, [pack]);
  useEffect(() => {
    const p = findPack(store);
    p.then(usePack).catch(e => { fail(e); setPack(null); });
    readSlots(store).then(async r => {
      // « Jouer ici » dans l'editeur, ou rechargement apres une modification.
      const url = new URL(location.href), at = import.meta.env.DEV ? url.searchParams.get('ici')?.split(',') : undefined;
      if (at) { url.searchParams.delete('ici'); history.replaceState(null, '', url); }
      const last = latest(r), here = at && openMap(at[0]) && last ? await p.catch(() => null) : null;
      if (at && last && here) {
        last.save.pos = { map: at[0], x: Number(at[1]), y: Number(at[2]), dir: 'down' };
        store.slot = last.slot;
        return onPlay(last.save, here);
      }
      setSlots(r);
    }).catch(fail);
  }, []);
  if (pack === undefined || (!slots && !error)) return <main class="title"><p>Chargement...</p></main>;

  const reload = () => readSlots(store).then(setSlots), recent = slots && latest(slots), filled = (slots ?? []).flatMap((s, i) => s.save ? [{ save: s.save, slot: i + 1 }] : []), free = slots ? slots.findIndex(s => !s.save) + 1 : 0;
  const play = (slot: number, save: Save) => { store.slot = slot; onPlay(save, pack!); };
  /** L'ancienne partie de l'emplacement, s'il y en a une, part dans ses copies de secours. */
  const put = async (slot: number, save: Save) => { store.slot = slot; await store.replace(save); onPlay(save, pack!); };
  const importPack = async (f: File) => {
    try {
      const data = await f.arrayBuffer(), p = await Pack.from(data);
      if (p.outdated) return setError(`Ce pack est en version ${p.version} : il faut au moins la version ${MINIMUM}, et la ${CURRENT} est la plus récente.`);
      if (pack && p.version < pack.version && !confirm(`Ce pack (version ${p.version}) est plus ancien que le tien (version ${pack.version}). Le prendre quand même ?`)) return;
      await store.putFile('pack', data);
      setError('');
      usePack(p);
    } catch { setError("Ce fichier n'est pas un pack de graphismes valide."); }
  };
  const place = (p: Placing, slot: number) => { if (p === 'new') setView({ at: 'create', slot }); else put(slot, p.save).catch(fail); };
  const importSave = async (f: File) => {
    try {
      const save = parseSave(JSON.parse(await f.text()));
      setError('');
      if (free) await put(free, save); else setView({ at: 'slots', placing: { save } });
    } catch (e) { setError(e instanceof SyntaxError ? "Ce fichier n'est pas une sauvegarde." : (e as Error).message); }
  };
  const erase = async (slot: number) => { store.slot = slot; await store.erase(); await reload(); };
  const broken = (slots ?? []).flatMap((s, i) => s.errors.length ? [`Emplacement ${i + 1} : ${s.save ? `la dernière sauvegarde était illisible. Copie du ${date(s.save.updatedAt)} récupérée.` : 'sauvegardes illisibles. Rien n’a été effacé.'}`] : []);

  const content = () => {
    if (!pack || pack.outdated) return <section class="sheet0">
      <p>{pack ? `Ton pack (version ${pack.version}) est trop ancien pour le jeu, qui demande au moins la version ${MINIMUM} : choisis le nouveau fichier` : 'Première visite : choisis le fichier'} de graphismes <b>hydrogen.pack</b> qu'on t'a envoyé. Il restera dans ce navigateur, et tes parties sont intactes.</p>
      <FileButton icon="upload" accept=".pack" onFile={importPack}>Choisir hydrogen.pack</FileButton> <a class="button" href="wiki/"><Icon name="quest" />Guide du jeu</a></section>;
    if (view.at === 'create') return <Create pack={pack} onSpawn={setSpawn} onCancel={() => { setSpawn(null); setView({ at: 'menu' }); }} onDone={s => { put(view.slot, s).catch(fail); }} />;
    if (view.at === 'backups') return <section class="sheet0">
      <h2>Copies de secours, emplacement {view.slot}</h2>
      {!view.list.length && <p>Aucune copie ici.</p>}
      <ul class="backups">{view.list.map(b => <li key={b.key}>
        <span>{b.save.name}, {date(b.at)}, {b.save.badges.length} badge(s), {playTime(b.save.playSeconds)}</span>
        <button onClick={() => { if (confirm('Reprendre cette copie ? La partie actuelle sera gardée.')) put(view.slot, b.save).catch(fail); }}>Reprendre</button></li>)}</ul>
      <button class="quiet" onClick={() => setView({ at: 'slots' })}><Icon name="back" size={18} />Retour</button></section>;
    if (view.at === 'slots') return <section class="sheet0">
      <h2>{view.placing ? 'Les trois emplacements sont pris : lequel remplacer ?' : 'Mes parties'}</h2>
      <div class="slots">{slots!.map(({ save }, i) => { const slot = i + 1, { placing } = view; return <article key={slot}>
        {save ? <><Person pack={pack} look={save.look} colors={save.colors} scale={2} /><div class="grow"><b>{save.name}</b><Summary save={save} /><Team save={save} pack={pack} /></div></> : <div class="grow"><b>Emplacement {slot}</b><small>Libre</small></div>}
        <div class="row">{placing ? <button class="primary" onClick={() => { if (!save || confirm(`Remplacer la partie de ${save.name} ? Elle restera dans les copies de secours.`)) place(placing, slot); }}>{save ? 'Remplacer' : 'Choisir'}</button> : <>
          {save ? <><button class="primary" onClick={() => play(slot, save)}><Icon name="play" size={18} />Jouer</button><button aria-label={`Exporter la partie de ${save.name}`} title="Exporter" onClick={() => exportSave(save)}><Icon name="download" size={18} /></button>
            <button aria-label={`Effacer la partie de ${save.name}`} title="Effacer" onClick={() => { if (confirm(`Effacer la partie de ${save.name} ? Elle restera dans les copies de secours de cet emplacement.`)) erase(slot).catch(fail); }}><Icon name="close" size={18} /></button></>
            : <button class="primary" onClick={() => setView({ at: 'create', slot })}><Icon name="plus" size={18} />Commencer ici</button>}
          <button aria-label={`Copies de secours de l’emplacement ${slot}`} title="Copies de secours" onClick={() => { store.slot = slot; store.backups().then(list => setView({ at: 'backups', slot, list }), fail); }}><Icon name="history" size={18} /></button></>}</div></article>; })}</div>
      <button class="quiet" onClick={() => setView({ at: 'menu' })}><Icon name="back" size={18} />Retour</button></section>;
    return <section class="menu">
      {pack.level === 'jouable' && <p>Ton pack est en version {pack.version}, la {CURRENT} est sortie. Le jeu marche, mais il te manque {missing(pack.version).join(', ')}. Change de pack ci-dessous : tes parties ne bougent pas.</p>}
      {pack.level === 'recent' && <p>Ton pack (version {pack.version}) est plus récent que cette page (version {CURRENT}). Recharge-la pour mettre le jeu à jour.</p>}
      {recent && <button class="primary" onClick={() => play(recent.slot, recent.save)}><Icon name="play" /><span>Continuer<Summary save={recent.save} /><Team save={recent.save} pack={pack} /></span></button>}
      {filled.filter(f => f.slot !== recent?.slot).map(f => <button key={f.slot} onClick={() => play(f.slot, f.save)}><Icon name="play" /><span>Jouer avec {f.save.name}<Summary save={f.save} /></span></button>)}
      <button onClick={() => { if (free) setView({ at: 'create', slot: free }); else setView({ at: 'slots', placing: 'new' }); }}><Icon name="plus" />Nouvelle partie</button>
      <FileButton icon="upload" accept=".json,application/json" onFile={importSave}>Importer une sauvegarde</FileButton>
      {slots && <button onClick={() => setView({ at: 'slots' })}><Icon name="history" />Gérer mes parties</button>}
      <FileButton icon="upload" accept=".pack" onFile={importPack}><span>Changer le pack de graphismes<small>Version {pack.version}{pack.level === 'complet' ? ', à jour' : ''}</small></span></FileButton>
      <a class="button" href="wiki/"><Icon name="quest" />Guide du jeu</a></section>;
  };
  const s = view.at === 'create' && spawn !== null ? SPAWNS[spawn] : null;
  return <>{pack && !pack.outdated && <Flyover pack={pack} at={s ? [s.x, s.y] : null} />}
    <main class={`title at-${view.at}`}>
      <h1><small>Pokémon</small>Hydrogen</h1>
      {error && <p class="error" role="alert">{error}</p>}
      {broken.map(t => <p key={t} class="error" role="alert">{t}</p>)}
      {content()}
      {pack && view.at !== 'create' && <Volume />}
    </main></>;
}

/** Derniere partie jouee. */
function latest(slots: LoadResult[]): { save: Save; slot: number } | null {
  return slots.flatMap(({ save }, i) => save ? [{ save, slot: i + 1 }] : []).sort((a, b) => b.save.updatedAt - a.save.updatedAt)[0] ?? null;
}

const LOOKS = Object.entries(PROTAGONISTS);
const random = () => `#${Array.from({ length: 3 }, () => Math.floor(40 + Math.random() * 215).toString(16).padStart(2, '0')).join('')}`;

function Create({ pack, onDone, onCancel, onSpawn }: { pack: Pack; onDone: (s: Save) => void; onCancel: () => void; onSpawn: (i: number) => void }) {
  const [name, setName] = useState(''), [look, setLook] = useState('pt-m'), [palettes, setPalettes] = useState<Record<string, Record<string, string>>>({});
  const [answers, setAnswers] = useState<number[]>([]), [page, setPage] = useState(0), [picked, setStarter] = useState(''), [spawn, setSpawn] = useState(0), [nickname, setNickname] = useState('');
  // Les propositions restent cachees tant que le questionnaire n'est pas fini.
  const done = answers.length === QUESTIONS.length, pages = useMemo(() => done ? proposals(answers) : [[]], [answers]), shown = pages[page % pages.length], starter = shown.includes(picked) ? picked : shown[0];
  const answer = (k: number) => { setAnswers(a => [...a, k]); setPage(0); setStarter(''); };
  const model = PROTAGONISTS[look], colors = palettes[look] ?? {};
  const paint = (c: Record<string, string>) => setPalettes(all => ({ ...all, [look]: c }));
  useEffect(() => onSpawn(spawn), [spawn]);
  const submit = (e: Event) => {
    e.preventDefault();
    const n = name.trim();
    if (n && starter) onDone(newGame({ name: n, look, colors, starter, spawn, nickname }));
  };
  return <form class="create" onSubmit={submit}>
    <label>Ton nom<input value={name} onInput={e => setName(e.currentTarget.value)} maxLength={12} required autofocus /></label>
    <fieldset class="looks"><legend>Apparence</legend>
      <div class="doll"><Person pack={pack} id={outfitId(look, colors)} scale={5} walk /><small>{model.name}</small></div>
      <div class="grow"><div class="models">{LOOKS.map(([id, p]) => <label class="pick" key={id} title={p.name}>
        <input type="radio" name="look" aria-label={p.name} checked={look === id} onChange={() => setLook(id)} />
        <Person pack={pack} id={outfitId(id, palettes[id])} scale={1.5} /></label>)}</div>
        <div class="dyes">{Object.entries(model.colors).map(([zone, [label, own]]) => <label key={`${look}-${zone}`}><input type="color" value={colors[zone] ?? own} onInput={e => paint({ ...colors, [zone]: e.currentTarget.value })} />{label}</label>)}</div>
        <div class="row"><button type="button" onClick={() => paint(Object.fromEntries(Object.keys(model.colors).filter(z => z !== 'peau').map(z => [z, random()])))}><Icon name="spark" size={18} />Couleurs au hasard</button>
          <button type="button" disabled={!Object.keys(colors).length} onClick={() => paint({})}>Couleurs d'origine</button></div></div></fieldset>
    <fieldset class="quiz"><legend>Premier Pokémon</legend>{done ? <>
      <p>D'après tes réponses, ceux-là devraient bien s'entendre avec toi :</p>
      <div class="trio">{shown.map(s => <label class="pick" key={s}>
        <input type="radio" name="starter" checked={starter === s} onChange={() => { setStarter(s); music.cry(speciesNum(s)); }} />
        <span class="alive"><MonImage pack={pack} mon={{ species: s, shiny: false, gender: 'M' }} size={96} /></span><b>{speciesName(s)}</b><Types species={s} small /></label>)}</div>
      <label>Son surnom<input value={nickname} onInput={e => setNickname(e.currentTarget.value)} maxLength={12} placeholder={speciesName(starter)} aria-label="Surnom de ton premier Pokémon" /></label>
      <div class="row"><button type="button" class="quiet" onClick={() => { setPage(page + 1); setStarter(''); }}><Icon name="swap" size={18} />En voir d'autres</button>
        <button type="button" class="quiet" onClick={() => { setAnswers([]); setStarter(''); }}><Icon name="history" size={18} />Refaire le questionnaire</button></div>
    </> : <>
      {!answers.length && <p>{INTRO}</p>}
      <p class="question"><small>{answers.length + 1} / {QUESTIONS.length}</small> {QUESTIONS[answers.length].text}</p>
      <div class="answers">{QUESTIONS[answers.length].answers.map((a, k) => <button type="button" key={k} onClick={() => answer(k)}>{a.text}</button>)}</div>
      {answers.length > 0 && <button type="button" class="quiet" onClick={() => setAnswers(a => a.slice(0, -1))}><Icon name="back" size={18} />Question précédente</button>}
    </>}</fieldset>
    <fieldset><legend>Point de départ</legend>{SPAWNS.map((s, i) => <label class="pick text" key={s.id}>
      <input type="radio" name="spawn" checked={spawn === i} onChange={() => setSpawn(i)} /><b><Icon name="pin" size={18} />{s.name}</b>{s.description}</label>)}</fieldset>
    <div class="row"><button class="primary" type="submit" disabled={!done} title={done ? undefined : 'Réponds d’abord aux questions'}>Commencer l'aventure</button><button type="button" class="quiet" onClick={onCancel}>Retour</button></div>
  </form>;
}
