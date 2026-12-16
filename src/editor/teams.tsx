/** Dresseurs : equipes completes par palier de badges (content/trainers.json). */
import { useMemo, useState } from 'preact/hooks';
import { dex, levelMoves } from '../game/mons.ts';
import { teamFor } from '../game/trainers.ts';
import type { Command, Stats, Trainer, TrainerMon } from '../game/types.ts';
import { MonImage } from '../ui/mon.tsx';
import { moveName, natureName, speciesName, typeName } from '../ui/names.ts';
import type { Pack } from '../world/assets.ts';
import { Chars, CharSprite } from './chars.tsx';
import { ABILITIES, Bar, Find, ITEMS, learnable, MOVES, Num, plain, SPECIES, Text, useDoc } from './kit.tsx';

const STATS: [keyof Stats, string][] = [['hp', 'PV'], ['atk', 'Att'], ['def', 'Déf'], ['spa', 'Att. Spé'], ['spd', 'Déf. Spé'], ['spe', 'Vit']];
const NATURES = dex.natures.all();
export const slug = (s: string) => plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fresh = (list: Trainer[], base: string) => { let id = base, n = 2; while (list.some(t => t.id === id)) id = `${base}-${n++}`; return id; };
const face = (m: TrainerMon) => ({ species: m.species, shiny: !!m.shiny, gender: m.gender ?? 'M' as const });

export function Teams({ pack }: { pack: Pack }) {
  const doc = useDoc<Trainer[]>('trainers.json'), [id, setId] = useState(''), [search, setSearch] = useState('');
  if (typeof doc === 'string') return <p>{doc}</p>;
  const list = doc.value, t = list.find(x => x.id === id) ?? list[0], at = list.indexOf(t);
  const shown = list.filter(x => plain(`${x.class} ${x.name} ${x.id}`).includes(plain(search)));
  const add = (copy?: Trainer) => {
    const n: Trainer = copy ? { ...structuredClone(copy), id: fresh(list, copy.id), name: `${copy.name} (copie)` }
      : { id: fresh(list, 'nouveau'), name: 'Nouveau', class: 'Gamin', char: 'pl2', money: 16, lines: { intro: 'En garde !', lose: 'Bien joué...', after: 'Quel combat !' }, tiers: [{ badges: 0, team: [{ species: 'bidoof', level: 5, moves: [] }] }] };
    doc.edit(d => { d.push(n); });
    setId(n.id);
  };
  const rename = (text: string) => {
    const next = slug(text);
    if (!next || next === t.id) return;
    if (list.some(x => x.id === next)) return alert('Cet identifiant est déjà pris.');
    doc.edit(d => { d[at].id = next; });
    setId(next);
  };
  return <><Bar doc={doc}><button onClick={() => add()}>Nouveau dresseur</button>{t && <><button onClick={() => add(t)}>Dupliquer</button>
    <button onClick={() => { if (confirm(`Supprimer ${t.class} ${t.name} ? S’il est placé sur une carte, il ne pourra plus combattre.`)) doc.edit(d => { d.splice(at, 1); }); }}>Supprimer</button></>}</Bar>
    <div class="split"><nav><input type="search" aria-label="Chercher un dresseur" placeholder="Chercher un dresseur" value={search} onInput={e => setSearch(e.currentTarget.value)} />
      {shown.map(x => <button key={x.id} aria-pressed={x === t} onClick={() => setId(x.id)}><CharSprite pack={pack} char={x.char} /><span><b>{x.class} {x.name}</b><small>{x.id}</small></span></button>)}</nav>
      {t && <main key={t.id}><Sheet t={t} pack={pack} edit={f => doc.edit(d => f(d[at]))} rename={rename} /></main>}</div></>;
}

function Sheet({ t, pack, edit, rename }: { t: Trainer; pack: Pack; edit: (f: (t: Trainer) => void) => void; rename: (id: string) => void }) {
  const [badges, setBadges] = useState(0), lines = t.lines ?? { intro: 'En garde !', lose: 'Bien joué...', after: 'Quel combat !' };
  const badge = t.win?.flatMap(c => 'badge' in c ? [c.badge] : [])[0] ?? '', gift = t.win?.flatMap(c => 'give' in c ? [c] : [])[0];
  /** Modifie une recompense sans toucher au reste de la suite du combat. */
  const reward = (kind: 'badge' | 'give', c: Command | null) => edit(d => {
    const win = d.win ?? [], i = win.findIndex(x => kind in x);
    if (i >= 0) win.splice(i, 1, ...c ? [c] : []); else if (c) win.push(c);
    if (win.length) d.win = win; else delete d.win;
  });
  return <>
    <section class="fields">
      <Chars pack={pack} value={t.char} onPick={c => edit(d => { d.char = c; })} />
      <label>Classe<Text label="Classe" value={t.class} onSet={v => edit(d => { d.class = v; })} /></label>
      <label>Nom<Text label="Nom" value={t.name} onSet={v => edit(d => { d.name = v; })} /></label>
      <label>Identifiant<Text label="Identifiant" value={t.id} onSet={rename} title="La carte retrouve le dresseur par cet identifiant" /></label>
      <label>Prime par niveau<Num label="Prime par niveau" value={t.money} max={500} onSet={n => edit(d => { d.money = n; })} /></label>
      <label>Badge remis<Text label="Badge remis" placeholder="aucun" value={badge} onSet={v => reward('badge', slug(v) ? { badge: slug(v) } : null)} /></label>
      <label>Objet remis<Find label="Objet remis" empty="aucun" options={ITEMS()} value={gift?.give ?? ''} onPick={id => reward('give', id ? { ...gift, give: id } : null)} /></label>
      {gift && <label>Quantité<Num label="Quantité" min={1} max={99} value={gift.count ?? 1} onSet={n => reward('give', { give: gift.give, count: n })} /></label>}
    </section>
    <section class="fields lines">{([['intro', 'Avant le combat'], ['lose', 'En perdant'], ['after', 'Quand on lui reparle']] as const).map(([k, l]) =>
      <label key={k}>{l}<Text label={l} rows={3} value={lines[k]} onSet={v => edit(d => { d.lines = { ...lines, [k]: v }; })} /></label>)}</section>
    <p><small>{'{joueur}'} est remplacé par le nom du joueur.</small></p>
    {t.tiers.map((k, i) => <section class="tier" key={i}><header><h2>À partir de {k.badges} badge{k.badges > 1 ? 's' : ''}</h2>
      <label>Badges requis <Num label="Badges requis" max={8} value={k.badges} onSet={n => edit(d => { d.tiers[i].badges = n; d.tiers.sort((a, b) => a.badges - b.badges); })} /></label>
      <button disabled={t.tiers.length > 8} onClick={() => edit(d => { const c = structuredClone(d.tiers[i]); c.badges = Math.min(8, c.badges + 1); d.tiers.splice(i + 1, 0, c); })}>Dupliquer ce palier</button>
      <button disabled={t.tiers.length < 2} onClick={() => edit(d => { d.tiers.splice(i, 1); })}>Supprimer ce palier</button>
      {t.tiers.some((o, j) => j !== i && o.badges === k.badges) && <span class="warn">Deux paliers ont le même nombre de badges.</span>}</header>
      <div class="team">{k.team.map((m, j) => <MonCard key={j} m={m} pack={pack} first={j === 0} alone={k.team.length < 2} edit={f => edit(d => f(d.tiers[i].team[j]))}
        up={() => edit(d => { const a = d.tiers[i].team; [a[j - 1], a[j]] = [a[j], a[j - 1]]; })} remove={() => edit(d => { d.tiers[i].team.splice(j, 1); })} />)}
      {k.team.length < 6 && <button class="add" onClick={() => edit(d => { const a = d.tiers[i].team; a.push({ species: 'bidoof', level: a.at(-1)?.level ?? 5, moves: [] }); })}>Ajouter un Pokémon</button>}</div></section>)}
    <section class="tier"><header><h2>Équipe réellement affrontée</h2><label>Badges du joueur <input type="range" aria-label="Badges du joueur" min={0} max={8} value={badges} onInput={e => setBadges(Number(e.currentTarget.value))} /> {badges}</label></header>
      <p class="preview">{teamFor(t, badges).map((m, i) => <span key={i}><MonImage pack={pack} mon={face(m)} size={64} />{speciesName(m.species)} N. {m.level}</span>)}</p>
      <p><small>Entre deux paliers, les niveaux montent tout seuls avec les badges du joueur.</small></p></section>
  </>;
}

/** `noLevel` : le niveau est calcule par le jeu (revanches des champions). */
export function MonCard({ m, pack, edit, up, remove, first, alone, noLevel }: { m: TrainerMon; pack: Pack; edit: (f: (m: TrainerMon) => void) => void; up: () => void; remove: () => void; first: boolean; alone: boolean; noLevel?: boolean }) {
  const s = dex.species.get(m.species), can = learnable(m.species), auto = useMemo(() => levelMoves(m.species, m.level), [m.species, m.level]);
  // Les attaques que l'espece peut apprendre passent en premier.
  const moves = useMemo(() => [...MOVES().filter(o => can.has(o[0])), ...MOVES().filter(o => !can.has(o[0]))], [can]);
  const opt = <K extends keyof TrainerMon>(k: K, v: TrainerMon[K] | undefined) => edit(d => { if (v) d[k] = v; else delete d[k]; });
  const spread = (k: 'ivs' | 'evs', stat: keyof Stats, text: string) => edit(d => {
    const v = { ...d[k] };
    if (text === '') delete v[stat]; else v[stat] = Math.max(0, Math.min(k === 'ivs' ? 31 : 255, Math.round(Number(text)) || 0));
    if (Object.keys(v).length) d[k] = v; else delete d[k];
  });
  const evs = Object.values(m.evs ?? {}).reduce((a, b) => a + b, 0);
  return <article class="moncard" aria-label={speciesName(m.species)}>
    <header><MonImage pack={pack} mon={face(m)} size={80} /><div>
      <Find label="Espèce" options={SPECIES()} value={m.species} onPick={id => edit(d => { d.species = id; delete d.ability; delete d.gender; })} />
      <small>{s.types.map(typeName).join(', ')}</small>
      {!noLevel && <label>Niveau <Num label="Niveau" min={1} max={100} value={m.level} onSet={n => edit(d => { d.level = n; })} /></label>}</div></header>
    <div class="moves">{[0, 1, 2, 3].map(i => <Find key={i} label={`Attaque ${i + 1}`} options={moves} value={m.moves[i] ?? ''} empty={m.moves.length ? 'aucune' : auto[i] ? moveName(auto[i]) : 'aucune'}
      wrong={m.moves[i] && !can.has(m.moves[i]) ? 'Cette espèce n’apprend pas cette attaque' : undefined}
      onPick={id => edit(d => { const a = [...d.moves]; if (id) a[Math.min(i, a.length)] = id; else a.splice(i, 1); d.moves = [...new Set(a)]; })} />)}</div>
    <small>{!m.moves.length ? 'En gris : attaques automatiques selon le niveau.' : m.moves.some(x => !can.has(x)) ? 'En orange : attaque que l’espèce n’apprend pas.' : ' '}</small>
    <div class="fields small">
      <label>Talent<select value={m.ability ?? ''} onChange={e => opt('ability', e.currentTarget.value)}><option value="">au hasard</option>{ABILITIES(m.species).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <label>Nature<select value={m.nature ?? ''} onChange={e => opt('nature', e.currentTarget.value)}><option value="">au hasard</option>{NATURES.map(n => <option key={n.id} value={n.id}>{natureName(n.id)}</option>)}</select></label>
      <label>Objet tenu<Find label="Objet tenu" empty="aucun" options={ITEMS()} value={m.item ?? ''} onPick={id => opt('item', id)} /></label>
      <label>Sexe<select value={m.gender ?? ''} disabled={!!s.gender} onChange={e => opt('gender', (e.currentTarget.value || undefined) as TrainerMon['gender'])}><option value="">{s.gender === 'N' ? 'aucun' : 'au hasard'}</option><option value="M">mâle</option><option value="F">femelle</option></select></label>
    </div>
    <details><summary>IV et EV</summary><table>{STATS.map(([st, l]) => <tr key={st}><th>{l}</th>{(['ivs', 'evs'] as const).map(k => <td key={k}><input type="number" aria-label={`${k === 'ivs' ? 'IV' : 'EV'} ${l}`} placeholder={k === 'ivs' ? 'IV au hasard' : 'EV 0'} value={m[k]?.[st] ?? ''} min={0} max={k === 'ivs' ? 31 : 255} onChange={e => spread(k, st, e.currentTarget.value)} /></td>)}</tr>)}</table>
      {evs > 510 && <small class="warn">{evs} EV : un Pokémon de joueur ne dépasse pas 510.</small>}</details>
    <footer><label class="check"><input type="checkbox" checked={!!m.shiny} onChange={e => opt('shiny', e.currentTarget.checked)} />Chromatique</label><button class="quiet" disabled={first} onClick={up}>Avancer</button><button class="quiet" disabled={alone} onClick={remove}>Retirer</button></footer>
  </article>;
}
