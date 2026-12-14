/** Cree ou retouche une partie, a importer ensuite dans le jeu. Rien n'est ecrit dans le projet. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import itemsJson from '../../content/items.json';
import questsJson from '../../content/quests.json';
import trainersJson from '../../content/trainers.json';
import { dex, maxHp } from '../game/mons.ts';
import type { Mon, Quest, Save, StatusId, Trainer } from '../game/types.ts';
import { parseSave } from '../save/schema.ts';
import { MonImage } from '../ui/mon.tsx';
import { abilityName, itemName, monName, moveName, natureName, speciesName, typeName } from '../ui/names.ts';
import type { Pack } from '../world/assets.ts';
import { PROTAGONISTS } from '../world/outfit.ts';
import { CharSprite } from './chars.tsx';
import { Bar, Find, ITEMS, Num, SPECIES, Text, useDoc, type Option } from './kit.tsx';
import { abilitiesOf, BAG_MAX, beat, change, EV_MAX, EV_TOTAL, evTotal, finish, freshSave, gendersOf, GYMS, legalMoves, minLevel, newMon, problems, setBadge, setQuest, STAT_KEYS, stops, twin } from './savedoc.ts';

const QUESTS = questsJson as Quest[], TRAINERS = trainersJson as Trainer[], NATURES = dex.natures.all();
const STAT_NAMES = { hp: 'PV', atk: 'Attaque', def: 'Défense', spa: 'Att. Spé', spd: 'Déf. Spé', spe: 'Vitesse' };
const STATUSES: Record<StatusId, string> = { '': 'aucun', brn: 'brûlé', par: 'paralysé', slp: 'endormi', frz: 'gelé', psn: 'empoisonné', tox: 'gravement empoisonné' };
const BALLS = Object.entries(itemsJson as Record<string, { ball?: number }>).filter(([, i]) => i.ball).map(([id]) => id);
const GENDERS = { M: 'mâle', F: 'femelle', N: 'aucun' };
let bagItems: Option[] | null = null;
const BAG = () => bagItems ??= [...new Map([...Object.keys(itemsJson).map((id): Option => [id, itemName(id)]), ...ITEMS()])].sort((a, b) => a[1].localeCompare(b[1], 'fr'));

/** Telecharge au lieu d'enregistrer dans le projet. */
const DOWNLOAD = {
  load: () => Promise.resolve(freshSave()),
  store: async (_: string, s: Save) => {
    const out = parseSave(finish(s)), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }));
    a.download = `hydrogen-${out.name}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  },
  done: () => 'Fichier téléchargé. Dans le jeu : Importer une sauvegarde.',
};

export function SaveEditor({ pack }: { pack: Pack }) {
  const doc = useDoc<Save>('partie', DOWNLOAD), [pick, setPick] = useState<{ list: 'party' | 'box'; at: number }>({ list: 'party', at: 0 }), [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null), places = useMemo(stops, []), s = typeof doc === 'string' ? null : doc.value;
  const issues = useMemo(() => s ? problems(s) : [], [s]);
  useEffect(() => setError(''), [s]);
  if (typeof doc === 'string' || !s) return <p>{doc as string}</p>;
  const edit = doc.edit, mon = s[pick.list][pick.at], place = places.find(p => p.pos.map === s.pos.map && p.pos.x === s.pos.x && p.pos.y === s.pos.y);
  const open = async (f: File) => {
    try { const v = parseSave(JSON.parse(await f.text())); doc.replace(v); setPick({ list: 'party', at: 0 }); }
    catch (e) { setError(e instanceof SyntaxError ? 'Ce fichier n’est pas une sauvegarde.' : (e as Error).message); }
  };
  const add = (list: 'party' | 'box') => { edit(d => { d[list].push(newMon('bidoof', Math.max(5, ...d.party.map(m => m.level)), d)); }); setPick({ list, at: s[list].length }); };
  const lot = (list: 'party' | 'box', title: string) => <><h2>{title}</h2><div class="box-list">{s[list].map((m, i) => <button key={m.uid} aria-pressed={pick.list === list && pick.at === i} onClick={() => setPick({ list, at: i })}><MonImage pack={pack} mon={m} size={40} />{monName(m)} N. {m.level}</button>)}
    <button disabled={list === 'party' && s.party.length >= 6} onClick={() => add(list)}>Ajouter un Pokémon</button></div></>;
  return <><Bar doc={doc} action="Télécharger la partie" blocked={issues.some(p => p.block)}>
    <button onClick={() => { if (!doc.dirty || confirm('Repartir d’une partie neuve ? « Annuler » permettra de revenir.')) { doc.replace(freshSave()); setPick({ list: 'party', at: 0 }); } }}>Partie neuve</button>
    <button onClick={() => file.current!.click()}>Ouvrir une sauvegarde</button>
    <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Fichier de sauvegarde" onChange={e => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) void open(f); }} /></Bar>
    <div class="split saves" style={{ overflow: 'auto' }}><main>
      {error && <p class="error" role="alert">{error}</p>}
      {issues.length > 0 && <ul class="problems">{issues.map(p => <li key={p.text}>{p.text}</li>)}</ul>}
      <section class="fields">
        <label>Nom du joueur<Text label="Nom du joueur" value={s.name} maxLength={12} onSet={v => edit(d => { d.name = v.trim().slice(0, 12); })} /></label>
        <div><span>Apparence</span><div class="tools">{Object.entries(PROTAGONISTS).map(([l, p]) => <button key={l} aria-label={p.name} title={p.name} aria-pressed={s.look === l} onClick={() => edit(d => { if (d.look !== l) { d.look = l; d.colors = {}; } })}><CharSprite pack={pack} char={p.walk} scale={1.5} /></button>)}</div></div>
        <label>Argent<Num label="Argent" max={999_999} value={s.money} onSet={n => edit(d => { d.money = Math.round(n); })} /></label>
        <label>Temps de jeu (heures)<Num label="Temps de jeu" max={999} step={0.5} value={Math.round(s.playSeconds / 360) / 10} onSet={n => edit(d => { d.playSeconds = Math.round(n * 3600); })} /></label>
        <label style={{ flexBasis: '20rem' }}>Lieu de départ<select aria-label="Lieu de départ" value={place?.id ?? ''} onChange={e => { const p = places.find(q => q.id === e.currentTarget.value); if (p) edit(d => { d.pos = { ...p.pos }; }); }}>{!place && <option value="">Position de la sauvegarde</option>}{places.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      </section>
      {lot('party', `Équipe (${s.party.length}/6)`)}
      {lot('box', `Boîtes (${s.box.length})`)}
      {mon && <MonSheet key={mon.uid} m={mon} pack={pack} edit={f => edit(d => change(d[pick.list][pick.at], f))}>
        <button disabled={pick.at === 0} onClick={() => { edit(d => { const l = d[pick.list]; [l[pick.at - 1], l[pick.at]] = [l[pick.at], l[pick.at - 1]]; }); setPick({ ...pick, at: pick.at - 1 }); }}>Avancer</button>
        <button onClick={() => { const list = pick.list === 'party' && s.party.length >= 6 ? 'box' : pick.list; edit(d => { d[list].push(twin(d[pick.list][pick.at])); }); setPick({ list, at: s[list].length }); }}>Dupliquer</button>
        <button disabled={pick.list === 'box' && s.party.length >= 6} onClick={() => { const to = pick.list === 'party' ? 'box' : 'party'; edit(d => { d[to].push(...d[pick.list].splice(pick.at, 1)); }); setPick({ list: to, at: s[to].length }); }}>{pick.list === 'party' ? 'Mettre en boîte' : 'Mettre dans l’équipe'}</button>
        <button onClick={() => { edit(d => { d[pick.list].splice(pick.at, 1); }); setPick({ list: pick.list, at: Math.max(0, pick.at - 1) }); }}>Retirer</button>
      </MonSheet>}

      <section class="tier"><header><h2>Badges ({s.badges.length})</h2><button onClick={() => edit(d => GYMS.forEach(g => setBadge(d, TRAINERS, g.id, s.badges.length < GYMS.length)))}>{s.badges.length < GYMS.length ? 'Tous' : 'Aucun'}</button></header>
        <div class="badges">{GYMS.map(g => <label class="check" key={g.id}><input type="checkbox" checked={s.badges.includes(g.id)} onChange={e => { const on = e.currentTarget.checked; edit(d => setBadge(d, TRAINERS, g.id, on)); }} />{g.name}</label>)}</div></section>

      <section class="tier"><header><h2>Sac</h2></header><div class="bag">{Object.entries(s.bag).map(([id, n]) => <div key={id}><span>{itemName(id)}</span><Num label={`Quantité de ${itemName(id)}`} min={1} max={BAG_MAX} value={n} onSet={v => edit(d => { d.bag[id] = Math.round(v); })} /><button class="quiet" onClick={() => edit(d => { delete d.bag[id]; })}>Retirer</button></div>)}
        <Find key={Object.keys(s.bag).length} label="Ajouter un objet" options={BAG()} value="" onPick={id => edit(d => { d.bag[id] ??= 1; })} /></div></section>

      <section class="tier"><header><h2>Quêtes</h2></header><div class="quests">{QUESTS.map(q => [<b key={q.id}>{q.title}</b>, <select key={`${q.id}s`} aria-label={q.title} value={s.quests[q.id] ?? -1} onChange={e => { const n = Number(e.currentTarget.value); edit(d => setQuest(d, QUESTS, TRAINERS, q.id, n)); }}>
        <option value={-1}>Pas commencée</option>{q.steps.map((k, i) => <option key={i} value={i}>En cours : {k.text}</option>)}<option value={q.steps.length}>Terminée</option></select>])}</div></section>

      <section class="tier"><header><h2>Dresseurs battus ({TRAINERS.filter(t => s.flags[`battu.${t.id}`]).length}/{TRAINERS.length})</h2></header><details><summary>Voir la liste</summary><div class="beaten">{TRAINERS.map(t => <label class="check" key={t.id}><input type="checkbox" checked={!!s.flags[`battu.${t.id}`]} onChange={e => { const on = e.currentTarget.checked; edit(d => beat(d, QUESTS, t, on)); }} />{t.class} {t.name} ({t.id})</label>)}</div></details>
        <label class="check"><input type="checkbox" checked={!!s.flags['evoli.donne']} onChange={e => { const on = e.currentTarget.checked; edit(d => { if (on) d.flags['evoli.donne'] = 1; else delete d.flags['evoli.donne']; }); }} />L’éleveuse de Covalence a déjà donné son Évoli</label></section>
      <p><small>Le Pokédex, le Centre où l’on se réveille et les PP se règlent tout seuls. L’import garde ta partie actuelle dans les copies de secours.</small></p>
    </main></div></>;
}

function MonSheet({ m, pack, edit, children }: { m: Mon; pack: Pack; edit: (f: (m: Mon) => void) => void; children: preact.ComponentChildren }) {
  const moves = useMemo(() => legalMoves(m.species, m.level).map((id): Option => [id, moveName(id)]).sort((a, b) => a[1].localeCompare(b[1], 'fr')), [m.species, m.level]);
  const max = maxHp(m), low = minLevel(m.species), left = EV_TOTAL - evTotal(m);
  return <article class="moncard big" aria-label={speciesName(m.species)}><header><MonImage pack={pack} mon={m} size={96} /><div class="fields" style={{ margin: 0 }}>
    <label>Espèce<Find label="Espèce" options={SPECIES()} value={m.species} onPick={id => edit(d => { d.species = id; })} /><small>{dex.species.get(m.species).types.map(typeName).join(', ')}</small></label>
    <label>Surnom<Text label="Surnom" placeholder="aucun" maxLength={12} value={m.nickname ?? ''} onSet={v => edit(d => { if (v.trim()) d.nickname = v.trim(); else delete d.nickname; })} /><small>{'\u00a0'}</small></label>
    <label>Niveau<Num label="Niveau" min={low} max={100} value={m.level} onSet={n => edit(d => { d.level = n; })} /><small>{low > 1 ? `${low} au minimum` : '\u00a0'}</small></label>
    <label>PV<Num label="PV" max={max} value={m.hp} onSet={n => edit(d => { d.hp = n; })} /><small>sur {max}</small></label></div></header>
    <div class="fields">
      <label>Talent<select value={m.ability} onChange={e => { const v = e.currentTarget.value; edit(d => { d.ability = v; }); }}>{abilitiesOf(m.species).map(a => <option key={a} value={a}>{abilityName(a)}</option>)}</select></label>
      <label>Nature<select value={m.nature} onChange={e => { const v = e.currentTarget.value; edit(d => { d.nature = v; }); }}>{NATURES.map(n => <option key={n.id} value={n.id}>{natureName(n.id)}{n.plus ? ` (+${STAT_NAMES[n.plus as 'atk']}, −${STAT_NAMES[n.minus as 'atk']})` : ''}</option>)}</select></label>
      <label>Objet tenu<Find label="Objet tenu" empty="aucun" options={ITEMS()} value={m.item ?? ''} onPick={id => edit(d => { if (id) d.item = id; else delete d.item; })} /></label>
      <label>Sexe<select value={m.gender} disabled={gendersOf(m.species).length < 2} onChange={e => { const v = e.currentTarget.value as Mon['gender']; edit(d => { d.gender = v; }); }}>{gendersOf(m.species).map(g => <option key={g} value={g}>{GENDERS[g]}</option>)}</select></label>
      <label>Bonheur<Num label="Bonheur" max={255} value={m.friendship} onSet={n => edit(d => { d.friendship = n; })} /></label>
      <label>Ball<select value={m.ball ?? 'pokeball'} onChange={e => { const v = e.currentTarget.value; edit(d => { if (v === 'pokeball') delete d.ball; else d.ball = v; }); }}>{BALLS.map(b => <option key={b} value={b}>{itemName(b)}</option>)}</select></label>
      <label>Statut<select value={m.status} disabled={!m.hp} onChange={e => { const v = e.currentTarget.value as StatusId; edit(d => { d.status = v; }); }}>{Object.entries(STATUSES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      <label class="check"><input type="checkbox" checked={m.shiny} onChange={e => { const v = e.currentTarget.checked; edit(d => { d.shiny = v; }); }} />Chromatique</label>
    </div>
    <h3>Attaques</h3><div class="moves" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>{[0, 1, 2, 3].map(i => <Find key={i} label={`Attaque ${i + 1}`} options={moves} value={m.moves[i]?.id ?? ''} empty="aucune" onPick={id => edit(d => { if (id) d.moves[Math.min(i, d.moves.length)] = { id, pp: 0 }; else if (d.moves.length > 1) d.moves.splice(i, 1); })} />)}</div>
    <small>Seules les attaques que l’espèce peut connaître à ce niveau sont proposées.</small>
    <table><thead><tr><th />{STAT_KEYS.map(k => <th key={k}>{STAT_NAMES[k]}</th>)}<th /></tr></thead><tbody>
      <tr><th>IV</th>{STAT_KEYS.map(k => <td key={k}><Num label={`IV ${STAT_NAMES[k]}`} max={31} value={m.ivs[k]} onSet={n => edit(d => { d.ivs[k] = n; })} /></td>)}<td><button onClick={() => edit(d => { for (const k of STAT_KEYS) d.ivs[k] = 31; })}>Tout à 31</button></td></tr>
      <tr><th>EV</th>{STAT_KEYS.map(k => <td key={k}><Num label={`EV ${STAT_NAMES[k]}`} max={EV_MAX} value={m.evs[k]} onSet={n => edit(d => { d.evs[k] = n; })} /></td>)}<td>{left} restants</td></tr></tbody></table>
    <footer class="tools">{children}</footer>
  </article>;
}
