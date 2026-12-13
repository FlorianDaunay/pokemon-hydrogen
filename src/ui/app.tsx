import type { ComponentChildren } from 'preact';
import { useEffect, useReducer, useRef, useState } from 'preact/hooks';
import { Music } from '../audio/music.ts';
import { beaten, forced, hauntOf, resting, turnAt, turnEnd, winsOver } from '../game/champions.ts';
import { CHARS, Game, QUESTS, START_MAP, STARTERS, TRAINERS } from '../game/game.ts';
import { MAPS, openMap } from '../game/places.ts';
import { createMon } from '../game/mons.ts';
import { check } from '../game/quests.ts';
import type { Condition, Mon, Quest, Save } from '../game/types.ts';
import { isLocked } from '../net/trade.ts';
import { parseSave, SAVE_VERSION } from '../save/schema.ts';
import type { Backup, LoadResult, Store } from '../save/store.ts';
import { CLIMATE, force, hourAt, phase, SEASON_NAMES, seasonAt, weatherAt, type Season, type Weather } from '../world/climate.ts';
import { Pack } from '../world/assets.ts';
import { BagPanel, Money, PromptView, ShopView } from './bag.tsx';
import { BattleView } from './battle.tsx';
import { Icon, MonIcon, ItemIcon, Sex, Types, type IconName } from './icons.tsx';
import { MapPanel } from './map.tsx';
import { MonImage } from './mon.tsx';
import { Pad, useTouch } from './pad.tsx';
import { PartyPanel, PartyStrip } from './party.tsx';
import { loadNames, monName, speciesName } from './names.ts';

const room = () => new URLSearchParams(location.hash.slice(1)).get('salon') || 'hydrogen';
const music = new Music();
if (import.meta.env.DEV) Object.assign(window, { music, climate: force, champions: forced });
const date = (t: number) => new Date(t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
const playTime = (s: number) => `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;

export function exportSave(save: Save): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(save, null, 1)], { type: 'application/json' }));
  a.download = `hydrogen-${save.name}-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

function FileButton({ accept, onFile, children, icon }: { accept: string; icon: IconName; onFile: (f: File) => void; children: ComponentChildren }) {
  const input = useRef<HTMLInputElement>(null);
  return <>
    <button onClick={() => input.current?.click()}><Icon name={icon} />{children}</button>
    <input ref={input} type="file" accept={accept} hidden onChange={e => {
      const f = e.currentTarget.files?.[0];
      if (f) onFile(f);
      e.currentTarget.value = '';
    }} />
  </>;
}

async function findPack(store: Store): Promise<Pack | null> {
  if (import.meta.env.DEV) {
    const r = await fetch('/__pack');
    if (r.ok) return Pack.from(await r.arrayBuffer());
  }
  const data = await store.getFile('pack');
  return data ? Pack.from(data) : null;
}

export function App({ store }: { store: Store }) {
  const [pack, setPack] = useState<Pack | null>();
  const [loaded, setLoaded] = useState<LoadResult>();
  const [playing, setPlaying] = useState<Save | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [backups, setBackups] = useState<Backup[] | null>(null);

  const usePack = (p: Pack | null) => { if (p) loadNames(p); music.pack = p; setPack(p); };
  useEffect(() => { if (pack && !playing) music.title(); }, [pack, playing]);
  useEffect(() => {
    findPack(store).then(usePack).catch(e => { setError(String(e.message)); setPack(null); });
    store.load().then(r => {
      // « Jouer ici » dans l'editeur, ou rechargement apres une modification.
      const url = new URL(location.href), at = import.meta.env.DEV ? url.searchParams.get('ici')?.split(',') : undefined;
      if (at) { url.searchParams.delete('ici'); history.replaceState(null, '', url); }
      if (at && r.save && openMap(at[0])) {
        r.save.pos = { map: at[0], x: Number(at[1]), y: Number(at[2]), dir: 'down' };
        setPlaying(r.save);
      }
      setLoaded(r);
    }, e => setError(String(e.message)));
  }, []);
  if (pack === undefined || (!loaded && !error)) return <main class="title"><p>Chargement...</p></main>;
  if (playing && pack) return <Play save={playing} store={store} pack={pack} />;

  const importPack = async (f: File) => {
    try {
      const data = await f.arrayBuffer(), p = await Pack.from(data);
      await store.putFile('pack', data);
      setError('');
      usePack(p);
    } catch { setError("Ce fichier n'est pas un pack de graphismes valide."); }
  };
  const take = async (s: Save) => { await store.replace(s); setPlaying(s); };
  const importSave = async (f: File) => {
    try {
      const s = parseSave(JSON.parse(await f.text()));
      if (!loaded?.save || confirm(`Charger la partie de ${s.name} ? La partie actuelle sera gardée dans les copies de secours.`)) await take(s);
    } catch (e) { setError(e instanceof SyntaxError ? "Ce fichier n'est pas une sauvegarde." : (e as Error).message); }
  };

  return <main class="title">
    <h1><small>Pokémon</small>Hydrogen</h1>
    {error && <p class="error" role="alert">{error}</p>}
    {loaded && loaded.errors.length > 0 && <p class="error" role="alert">
      {loaded.save ? `La dernière sauvegarde était illisible. Copie du ${date(loaded.save.updatedAt)} récupérée.` : 'Les sauvegardes sont illisibles. Rien n’a été effacé.'}
    </p>}
    {!pack || pack.outdated ? <section>
      <p>{pack ? 'Le jeu a été mis à jour : choisis le nouveau fichier' : 'Première visite : choisis le fichier'} de graphismes <b>hydrogen.pack</b> qu'on t'a envoyé. Il restera dans ce navigateur, et ta partie est intacte.</p>
      <FileButton icon="upload" accept=".pack" onFile={importPack}>Choisir hydrogen.pack</FileButton>
    </section> : creating ? <Create pack={pack} onCancel={() => setCreating(false)} onDone={s => { take(s).catch(e => setError(e.message)); }} />
      : backups ? <section>
        <h2>Copies de secours</h2>
        <ul class="backups">{backups.map(b => <li key={b.key}>
          <span>{b.save.name}, {date(b.at)}, {b.save.badges.length} badge(s), {playTime(b.save.playSeconds)}</span>
          <button onClick={() => { if (confirm('Reprendre cette copie ? La partie actuelle sera gardée.')) take(b.save).catch(e => setError(e.message)); }}>Reprendre</button>
        </li>)}</ul>
        <button class="quiet" onClick={() => setBackups(null)}><Icon name="back" size={18} />Retour</button>
      </section> : <section class="menu">
        {loaded?.save && <button class="primary" onClick={() => setPlaying(loaded.save)}>
          <Icon name="play" /><span>Continuer<small>{loaded.save.name}, {loaded.save.badges.length} badge(s), {playTime(loaded.save.playSeconds)}</small>{pack && <span class="team">{loaded.save.party.map(m => <MonIcon key={m.uid} pack={pack} species={m.species} size={40} />)}</span>}</span></button>}
        <button onClick={() => setCreating(true)}><Icon name="plus" />Nouvelle partie</button>
        <FileButton icon="upload" accept=".json,application/json" onFile={importSave}>Importer une sauvegarde</FileButton>
        {loaded?.save && <button class="quiet" onClick={() => { void store.backups().then(setBackups); }}><Icon name="history" />Copies de secours</button>}
      </section>}
    {pack && <Volume />}
  </main>;
}

/** Volume de la musique, garde dans ce navigateur. */
function Volume() {
  const [v, set] = useState(music.volume);
  return <label class="volume"><Icon name="music" />Musique<input type="range" min={0} max={1} step={0.05} value={v} onInput={e => set(music.volume = Number(e.currentTarget.value))}
    onChange={e => e.currentTarget.blur() /* rend le clavier au jeu */} /><span>{v ? `${Math.round(v * 100)} %` : 'coupée'}</span></label>;
}

/** Une pose d'une planche de personnage. */
function Sprite({ pack, char, frame, scale }: { pack: Pack; char: string; frame: number; scale: number }) {
  const i = pack.chars[char];
  return <span class="sprite" style={{
    width: `${i.w * scale}px`, height: `${i.h * scale}px`, backgroundImage: `url(${pack.url(`char/${char}.png`)})`,
    backgroundSize: `${i.w * i.frames * scale}px`, backgroundPositionX: `${-frame * i.w * scale}px`,
  }} />;
}

function Create({ pack, onDone, onCancel }: { pack: Pack; onDone: (s: Save) => void; onCancel: () => void }) {
  const [name, setName] = useState(''), [look, setLook] = useState<Save['look']>('hero');
  const [starter, setStarter] = useState(0), [spawn, setSpawn] = useState(0);
  const spawns = MAPS[START_MAP].spawns;
  const submit = (e: Event) => {
    e.preventDefault();
    const s = spawns[spawn], now = Date.now(), playerId = crypto.randomUUID(), n = name.trim();
    if (!n) return;
    onDone({
      version: SAVE_VERSION, playerId, name: n, look, createdAt: now, updatedAt: now, playSeconds: 0,
      pos: { map: START_MAP, x: s.x, y: s.y, dir: s.dir },
      party: [createMon({ species: STARTERS[starter], level: 5 }, { id: playerId, name: n })],
      box: [], bag: { potion: 3, pokeball: 5 }, money: 3000, badges: [], flags: {}, quests: {}, trades: { pending: [], done: [] },
      dex: { [STARTERS[starter]]: 2 }, home: { map: START_MAP, x: s.x, y: s.y, dir: s.dir },
    });
  };
  return <form class="create" onSubmit={submit}>
    <label>Ton nom<input value={name} onInput={e => setName(e.currentTarget.value)} maxLength={12} required autofocus /></label>
    <fieldset><legend>Apparence</legend>{(['hero', 'heroine'] as const).map(l => <label class="pick" key={l}>
      <input type="radio" name="look" aria-label={l === 'hero' ? 'Héros' : 'Héroïne'} checked={look === l} onChange={() => setLook(l)} />
      <Sprite pack={pack} char={CHARS[l]} frame={4} scale={3} /></label>)}</fieldset>
    <fieldset><legend>Premier Pokémon</legend>{STARTERS.map((s, i) => <label class="pick" key={s}>
      <input type="radio" name="starter" checked={starter === i} onChange={() => setStarter(i)} />
      <MonImage pack={pack} mon={{ species: s, shiny: false, gender: 'M' }} size={96} /><b>{speciesName(s)}</b><Types species={s} small /></label>)}</fieldset>
    <fieldset><legend>Point de départ</legend>{spawns.map((s, i) => <label class="pick text" key={s.id}>
      <input type="radio" name="spawn" checked={spawn === i} onChange={() => setSpawn(i)} /><b><Icon name="pin" size={18} />{s.name}</b>{s.description}</label>)}</fieldset>
    <div class="row"><button class="primary" type="submit">Commencer l'aventure</button><button type="button" class="quiet" onClick={onCancel}>Retour</button></div>
  </form>;
}

type Panel = 'map' | 'party' | 'bag' | 'quests' | 'players' | 'options' | 'save';
const PANELS: Record<Panel, [string, IconName]> = { map: ['Carte', 'map'], party: ['Équipe', 'ball'], bag: ['Sac', 'bag'], quests: ['Quêtes', 'quest'], players: ['Joueurs', 'players'], options: ['Options', 'options'], save: ['Sauvegarde', 'save'] };

const CONTROLS = [['Flèches ou ZQSD', 'Marcher'], ['Maj', 'Courir'], ['Espace ou E', 'Parler, ramasser, surfer, pêcher'], ['Échap', 'Ouvrir ou fermer le menu']];
function Options() { return <><Volume /><h3>Touches</h3><dl class="keys">{CONTROLS.map(([k, v]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{v}</dd></div>)}</dl></>; }

/** Les options restent accessibles en plein combat, par-dessus. */
function BattleOptions() {
  const [open, setOpen] = useState(false);
  const close = () => { setOpen(false); document.querySelector<HTMLButtonElement>('.actions button:not(:disabled)')?.focus(); };
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [open]);
  return <div class="overbattle"><button class="gear nav-options" aria-label="Options" title="Options" aria-pressed={open} onClick={() => open ? close() : setOpen(true)}><Icon name="options" size={24} /></button>
    {open && <aside class="window options"><header><Icon name="options" /><h2>Options</h2><button class="shut" aria-label="Fermer" onClick={close}><Icon name="close" size={18} /></button></header><div class="body"><Options /></div></aside>}</div>;
}

/** Question a choix : fleches et Entree au clavier, premier choix deja selectionne. */
function Choices({ game, pack }: { game: Game; pack: Pack }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector('button')?.focus(); }, []);
  const move = (e: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.key], all = [...box.current!.querySelectorAll('button')];
    if (!by) return;
    e.preventDefault();
    all[(all.indexOf(document.activeElement as HTMLButtonElement) + by + all.length) % all.length].focus();
  };
  return <div class="modal"><div class="choice" ref={box} onKeyDown={move}>{game.question && <p>{game.question}</p>}
    {game.choice!.map((c, i) => <button key={c.label} class={i ? '' : 'primary'} onClick={() => game.choose(i)}>{c.item ? <ItemIcon pack={pack} id={c.item} size={36} /> : c.mon ? <MonIcon pack={pack} species={c.mon.species} size={36} /> : c.plain ? null : <Icon name="close" />}<span>{c.label}</span></button>)}
  </div></div>;
}

function Play({ save, store, pack }: { save: Save; store: Store; pack: Pack }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null), [panel, setPanel] = useState<Panel | null>(null), [error, setError] = useState('');
  const [, refresh] = useReducer((n: number, _: void) => n + 1, 0), touch = useTouch();
  useEffect(() => {
    const g = new Game(canvas.current!, save, store, pack, room());
    const off = g.subscribe(() => { refresh(); music.follow(g.moment()); });
    g.jingle = name => music.jingle(name);
    g.start().then(() => { setGame(g); music.follow(g.moment()); }, e => setError(String(e.message)));
    if (import.meta.env.DEV) (window as unknown as { game: Game }).game = g;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && g.choice) g.choose(-1); else if (e.key === 'Escape' && !g.engaged) setPanel(p => p ? null : 'party'); };
    addEventListener('keydown', key);
    return () => { off(); g.stop(); removeEventListener('keydown', key); };
  }, []);
  const tab = (id: Panel, label: string) => <button class={`nav-${id}`} aria-pressed={panel === id} aria-label={label} title={label} onClick={e => {
    e.currentTarget.blur(); // rend le clavier au jeu
    setPanel(panel === id ? null : id);
  }}><Icon name={PANELS[id][1]} size={26} /><small>{PANELS[id][0]}</small>{id === 'players' && !!game?.remotes.size && <i class="pin">{game.remotes.size}</i>}</button>;
  return <div class="play" data-touch={touch}>
    <canvas ref={canvas} />
    {error && <p class="error over" role="alert">{error}</p>}
    {game && <>
      <Labels game={game} />
      {!game.battle && <><Almanac game={game} /><PartyStrip game={game} pack={pack} onOpen={() => setPanel(p => p === 'party' ? null : 'party')} /></>}
      {!game.battle && <nav>{tab('map', 'Carte')}{tab('party', 'Équipe')}{tab('bag', 'Sac')}{tab('quests', 'Quêtes')}{tab('players', game.remotes.size ? `Joueurs (${game.remotes.size})` : 'Joueurs')}{tab('options', 'Options')}{tab('save', 'Sauvegarde')}</nav>}
      {game.saveError && <p class="error over" role="alert">{game.saveError} <button onClick={() => exportSave(save)}>Exporter maintenant</button></p>}
      {game.notice && <p class="notice" role="status">{game.notice}</p>}
      {panel === 'map' && !game.battle && <MapPanel game={game} onClose={() => setPanel(null)} />}
      {panel && panel !== 'map' && !game.battle && !game.trades.session && <aside class={`window ${panel}`}><header><Icon name={PANELS[panel][1]} /><h2>{PANELS[panel][0]}</h2><button class="shut" aria-label="Fermer" onClick={() => setPanel(null)}><Icon name="close" size={18} /></button></header><div class="body">
        {panel === 'party' && <PartyPanel game={game} pack={pack} />}
        {panel === 'bag' && <BagPanel game={game} pack={pack} />}
        {panel === 'quests' && <Quests save={save} pack={pack} />}
        {panel === 'players' && <Players game={game} pack={pack} />}
        {panel === 'options' && <Options />}
        {panel === 'save' && <SavePanel save={save} game={game} pack={pack} />}
      </div></aside>}
      {touch && !game.engaged && !panel && <Pad game={game} />}
      {game.dialog && <div class="dialog" onClick={() => game.interact()}><p>{game.dialog}</p><span class="more"><Icon name="next" size={20} /></span></div>}
      {game.invite && <div class="modal"><div>
        <p><b>{game.invite.name}</b> {game.invite.what === 'trade' ? 'te propose un échange.' : `te défie en duel ${game.invite.flat ? '(tous les Pokémon au niveau 50)' : '(niveaux réels)'}. Rien n'est perdu à la fin : ni PV, ni objets.`}</p>
        <div class="row"><button class="primary" onClick={() => game.answerInvite(true)}>{game.invite.what === 'trade' ? 'Échanger' : 'Accepter le duel'}</button><button onClick={() => game.answerInvite(false)}>Refuser</button></div>
      </div></div>}
      {game.trades.session && <TradeView game={game} pack={pack} />}
      {game.meeting && game.remotes.has(game.meeting) && <div class="modal"><div><p><b>{game.remotes.get(game.meeting)!.profile.name}</b></p><div class="row">
        <Meet game={game} id={game.meeting} /><button class="quiet" onClick={() => { game.meeting = null; refresh(); }}>Rien</button></div></div></div>}
      {game.choice && <Choices key={game.question} game={game} pack={pack} />}
      {game.shop && <ShopView game={game} pack={pack} />}
      {!game.battle && !game.trades.session && game.prompts[0] && <PromptView game={game} pack={pack} prompt={game.prompts[0]} />}
      <div class="fade" data-on={game.fading} />
      {game.battle && <BattleView key={game.battle} game={game} session={game.battle} pack={pack} />}
      {game.battle && <BattleOptions key={`options-${game.battle.id}`} />}
    </>}
  </div>;
}

const SKY: Record<Weather, IconName> = { clair: 'jour', soleil: 'jour', pluie: 'pluie', orage: 'orage', neige: 'neige', blizzard: 'neige', sable: 'sable', brume: 'brume', cendres: 'nuage' };
const SEASON_ICONS: Record<Season, IconName> = { printemps: 'printemps', ete: 'jour', automne: 'automne', hiver: 'neige' };
const PHASES = { Aube: 'aube', Jour: 'jour', Crépuscule: 'aube', Nuit: 'nuit' } as const;

/** Lieu, moment du jour, saison et meteo. */
function Almanac({ game }: { game: Game }) {
  const [, tick] = useReducer((n: number, _: void) => n + 1, 0);
  useEffect(() => { const id = setInterval(() => tick(), 1000); return () => clearInterval(id); }, []);
  const now = Date.now(), hour = hourAt(now), { x, y } = game.save.pos, part = phase(hour), season = seasonAt(now);
  const w = game.world.outdoors ? weatherAt(now, game.world.biome(x, y)) : null;
  return <div class="almanac"><b class="area"><Icon name="pin" size={16} />{game.world.area(x, y)}</b>
    {w && <><span data-part={part}><Icon name={PHASES[part]} size={18} /><b>{String(Math.floor(hour)).padStart(2, '0')} h</b> <em>{part}</em></span> <span data-season={season}><Icon name={SEASON_ICONS[season]} size={18} /><em>{SEASON_NAMES[season]}</em></span> <span><Icon name={w === 'clair' && part === 'Nuit' ? 'nuit' : SKY[w]} size={18} /><em>{CLIMATE.weathers[w].name}</em></span></>}</div>;
}

/** Noms au-dessus des autres joueurs. */
function Labels({ game }: { game: Game }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id = 0;
    const loop = () => {
      const shown = [...[...game.remotes.values()].map(r => r.actor), ...game.spotted ? [game.spotted] : []];
      shown.forEach((a, i) => {
        const p = game.scene.screen(a), el = box.current?.children[i] as HTMLElement | undefined;
        if (el) el.hidden = a.hidden;
        if (el) el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      });
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
  }, [game]);
  return <div class="labels" ref={box}>{[...game.remotes.values()].map(r => <span key={r.profile.playerId}>{r.profile.name}</span>)}{game.spotted && <span class="alert">!</span>}</div>;
}

/** Objectifs remplis d'une etape a plusieurs conditions. */
const goals = (c: Condition, s: Save): boolean[] => 'all' in c ? c.all.map(x => check(x, s)) : [];

/** Champions battus : un indice sur l'endroit ou les retrouver. */
function Rematches({ save, pack }: { save: Save; pack: Pack }) {
  const list = beaten(save), now = Date.now(), turn = turnAt(now), left = Math.max(1, Math.round((turnEnd(now) - now) / 60_000));
  if (!list.length) return null;
  return <><h3>Revanches</h3>{list.map(c => {
    const t = TRAINERS.get(c.id)!, rest = resting(c, save, turn), wins = winsOver(c, save);
    return <article class="quest" key={c.id} data-rest={rest}><Sprite pack={pack} char={t.char} frame={4} scale={1.5} /><div class="grow"><b>{t.class} {t.name}</b><p>{rest ? 'Battu. Il aura changé d’endroit et d’équipe la prochaine fois.' : hauntOf(c, turn, save.badges.length).hint}</p>
      <div class="steps"><small><Icon name="clock" size={14} />Change de place dans {left >= 60 ? `${Math.floor(left / 60)} h ${String(left % 60).padStart(2, '0')}` : `${left} min`}</small>{wins > 0 && <small><Icon name="star" size={14} />{wins} revanche{wins > 1 && 's'} gagnée{wins > 1 && 's'}</small>}</div></div></article>;
  })}</>;
}

function Quests({ save, pack }: { save: Save; pack: Pack }) {
  const started = QUESTS.filter(q => q.id in save.quests);
  const open = started.filter(q => save.quests[q.id] < q.steps.length), closed = started.filter(q => !open.includes(q));
  const card = (q: Quest) => {
    const at = save.quests[q.id], step = q.steps[at], list = goals(step.done, save);
    return <article class="quest" key={q.id} data-main={!!q.main}><Icon name={q.main ? 'star' : 'quest'} size={26} /><div class="grow"><b>{q.title}</b><p>{step.text}</p>
      <div class="steps">{list.length > 1 && <span class="goals" role="img" aria-label={`${list.filter(Boolean).length} sur ${list.length}`}>{list.map((ok, i) => <i key={i} data-ok={ok}>{ok && <Icon name="check" size={12} />}</i>)}</span>}
        <span class="track" role="img" aria-label={`Étape ${at + 1} sur ${q.steps.length}`}>{q.steps.map((_, i) => <i key={i} data-ok={i < at} data-now={i === at} />)}</span><small>Étape {at + 1}/{q.steps.length}</small></div></div></article>;
  };
  const group = (title: string, list: Quest[]) => list.length > 0 && <><h3>{title}</h3>{list.map(card)}</>;
  return <>
    {!started.length && !beaten(save).length && <p class="empty"><Icon name="quest" size={40} />Aucune quête pour l'instant. Parle aux habitants.</p>}
    {group('Histoire', open.filter(q => q.main))}{group('Quêtes annexes', open.filter(q => !q.main))}
    <Rematches save={save} pack={pack} />
    {closed.length > 0 && <><h3>Terminées ({closed.length})</h3><ul class="done">{closed.map(q => <li key={q.id}><Icon name="check" size={16} />{q.title}</li>)}</ul></>}</>;
}

/** Ce qu'on peut faire avec un autre joueur. */
function Meet({ game, id }: { game: Game; id: string }) {
  return <><button onClick={() => game.ask(id, 'trade')}><Icon name="swap" size={18} />Échanger</button><button onClick={() => game.ask(id, 'battle', true)}><Icon name="sword" size={18} />Duel niveau 50</button><button onClick={() => game.ask(id, 'battle')}><Icon name="sword" size={18} />Duel, niveaux réels</button></>;
}

function Players({ game, pack }: { game: Game; pack: Pack }) {
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${location.pathname}#salon=${encodeURIComponent(room())}`;
  const pending = game.save.trades.pending;
  return <>
    {game.remotes.size === 0 && <p class="empty"><Icon name="players" size={40} />Personne d'autre pour l'instant. Les autres apparaîtront dès qu'ils se connectent.</p>}
    {[...game.remotes.values()].map(r => <article class="player" key={r.profile.playerId}><Sprite pack={pack} char={CHARS[r.profile.look === 'heroine' ? 'heroine' : 'hero']} frame={4} scale={2} /><div class="grow"><b>{r.profile.name}</b>
      <div class="row"><Meet game={game} id={r.profile.playerId} /></div></div></article>)}
    {pending.length > 0 && <><h3>Échanges en attente</h3>{pending.map(p => <article class="player" key={p.id}><Icon name="clock" size={26} /><div class="grow">
      <p>Avec {p.partnerName} : la connexion a coupé pendant l'échange. Il se terminera tout seul quand vous serez tous les deux connectés.</p>
      <button onClick={() => { if (confirm('Abandonner cet échange et garder ton Pokémon ?')) void game.trades.forget(p.id); }}>Abandonner</button></div></article>)}</>}
    <button class="wide" onClick={() => { void navigator.clipboard.writeText(link).then(() => setCopied(true)); }}><Icon name={copied ? 'check' : 'link'} size={18} />{copied ? 'Lien copié' : "Copier le lien d'invitation"}</button></>;
}

/** Carte de dresseur : l'avancement en un coup d'oeil. */
function Card({ save, pack }: { save: Save; pack: Pack }) {
  return <div class="card"><Sprite pack={pack} char={CHARS[save.look]} frame={4} scale={3} /><div class="grow"><b>{save.name}</b>
    <ul><li title="Argent"><Money n={save.money} /></li><li title="Temps de jeu"><Icon name="clock" size={18} />{playTime(save.playSeconds)}</li><li title="Pokédex"><Icon name="dex" size={18} />{Object.values(save.dex).filter(x => x === 2).length} attrapés</li></ul>
    <div class="medals" role="img" aria-label={`${save.badges.length} badge(s) sur 8`}>{Array.from({ length: 8 }, (_, i) => <span key={i} data-ok={i < save.badges.length}><Icon name="badge" size={24} /></span>)}</div></div></div>;
}

function SavePanel({ save, game, pack }: { save: Save; game: Game; pack: Pack }) {
  return <><Card save={save} pack={pack} />
    <p><Icon name="check" size={16} /> Sauvegarde automatique dans ce navigateur. Dernière : {date(save.updatedAt)}.</p>
    <div class="row"><button class="primary" onClick={() => { game.persist().then(() => game.say('Partie sauvegardée'), () => undefined); }}><Icon name="save" size={18} />Sauvegarder</button>
      <button onClick={() => exportSave(save)}><Icon name="download" size={18} />Exporter (JSON)</button></div>
    <p class="hint">Exporte ta partie de temps en temps : c'est la seule copie qui survit si tu vides les données du navigateur ou changes de PC.</p>
    <button class="wide" onClick={() => { game.persist().then(() => location.reload(), () => undefined); }}><Icon name="home" size={18} />Retour à l'écran titre</button></>;
}

function TradeView({ game, pack }: { game: Game; pack: Pack }) {
  const t = game.trades, s = t.session!;
  const side = (title: string, m: Mon | null, ok: boolean) => <div class="side"><h3>{title}</h3>
    {m ? <><MonImage pack={pack} mon={m} size={120} /><b>{monName(m)} <Sex of={m.gender} />{m.shiny && <span class="shiny" title="Chromatique">★</span>}</b><span class="tags"><span class="lv">N. {m.level}</span><Types species={m.species} /></span></> : <p class="empty"><Icon name="ball" size={48} />Rien de choisi</p>}
    <span class="ok">{ok && <><Icon name="check" size={18} />Accepté</>}</span></div>;
  return <div class="modal"><div class="trade">
    <h2>Échange avec {s.partnerName}</h2>
    <div class="sides">{side('Toi', s.mine, s.iAccept)}<Icon name="swap" size={36} />{side(s.partnerName, s.theirs, s.theyAccept)}</div>
    {s.state === 'open' && <>
      <div class="choices">{[...game.save.party, ...game.save.box].map(m => <button key={m.uid} disabled={isLocked(game.save, m.uid)} aria-pressed={s.mine?.uid === m.uid} onClick={() => t.offer(m)}>
        <MonIcon pack={pack} species={m.species} size={48} /><span>{monName(m)}<small>N. {m.level}</small></span></button>)}</div>
      <div class="row"><button class="primary" disabled={!s.mine || !s.theirs || s.iAccept} onClick={() => { t.accept().catch(() => undefined); }}>Accepter</button>
        <button onClick={() => t.cancel()}>Annuler</button></div></>}
    {s.state === 'prepared' && <p>Échange en cours...</p>}
    {s.state === 'done' && <><p>{s.theirs && monName(s.theirs)} a rejoint ton équipe !</p>
      <button class="primary" onClick={() => { t.session = null; game.say('Échange terminé'); }}>Fermer</button></>}
  </div></div>;
}
