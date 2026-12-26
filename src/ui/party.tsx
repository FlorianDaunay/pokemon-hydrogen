/** Equipe, boites et fiche d'un Pokemon. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { take } from '../game/bag.ts';
import type { Game } from '../game/game.ts';
import { expRatio } from '../game/growth.ts';
import { basePp, dex, maxHp, speciesNum, statsOf } from '../game/mons.ts';
import type { Mon, MoveSlot, Stats } from '../game/types.ts';
import { isLocked } from '../net/trade.ts';
import { moveMon, PARTY_SIZE, sideOf, sortBox, type Order, type Side, type Spot } from '../game/storage.ts';
import type { Pack } from '../world/assets.ts';
import { Icon, ItemIcon, Kind, MonIcon, Sex, Status, TYPE_COLORS, TypeGlyph, Types } from './icons.tsx';
import { HpBar, MonImage } from './mon.tsx';
import { Nickname } from './caught.tsx';
import { music } from './kit.tsx';
import { abilityDescription, abilityName, itemDescription, itemName, monName, moveDescription, moveName, natureName } from './names.ts';

/** Ligne d'un Pokemon : icone, nom, niveau, jauge. Sert a l'equipe, au sac et au combat. */
export function MonRow({ pack, mon, now = mon.hp }: { pack: Pack; mon: Mon; now?: number }) {
  const max = maxHp(mon);
  return <><MonIcon pack={pack} species={mon.species} size={48} still={now <= 0} />
    <span class="grow"><span class="who"><b>{monName(mon)}</b><Sex of={mon.gender} />{mon.shiny && <span class="shiny" title="Chromatique">★</span>}<span class="lv">N. {mon.level}</span></span>
      <HpBar hp={now} max={max} />
      <span class="under"><span class="num">{now > 0 ? `${now}/${max}` : 'K.O.'}</span>{now > 0 && <Status id={mon.status} />}{mon.item && <span class="holds" title={`Tient ${itemName(mon.item)}`}><ItemIcon pack={pack} id={mon.item} size={20} /></span>}</span></span></>;
}

/** Une attaque : couleur et symbole du type, categorie, puissance, precision, PP. */
export function MoveCard({ move, pp }: { move: MoveSlot['id']; pp?: number }) {
  const d = dex.moves.get(move), sure = d.accuracy === true;
  return <><span class="movetype"><TypeGlyph type={d.type} size={20} /></span>
    <span class="grow"><b>{moveName(move)}</b><small><Kind kind={d.category} />{d.basePower > 0 && <span title="Puissance">{d.basePower}</span>}
      {(d.category !== 'Status' || !sure) && <span class="acc" title={sure ? 'Précision : ne rate jamais' : `Précision : ${d.accuracy} %`}><Icon name="aim" size={13} />{sure ? '∞' : `${d.accuracy} %`}</span>}
      {pp !== undefined && <span class="pp" data-low={pp <= basePp(move) / 4}>PP {pp}/{basePp(move)}</span>}</small></span></>;
}
export const moveStyle = (move: string) => ({ '--t': TYPE_COLORS[dex.moves.get(move).type] });

export const STATS: [keyof Stats, string][] = [['hp', 'PV'], ['atk', 'Attaque'], ['def', 'Défense'], ['spa', 'Atq. Spé.'], ['spd', 'Déf. Spé.'], ['spe', 'Vitesse']];

function Sheet({ game, pack, m, inBox, onGone, onHold }: { game: Game; pack: Pack; m: Mon; inBox: boolean; onGone: () => void; /** Mode « Deplacer » du rangement. */ onHold?: () => void }) {
  const { save } = game, locked = isLocked(save, m.uid), all = statsOf(m), top = Math.max(...Object.values(all)), nature = dex.natures.get(m.nature), i = save.party.indexOf(m);
  const [move, setMove] = useState<string | null>(null), [naming, setNaming] = useState(false);
  const alive = save.party.filter(x => x.hp > 0).length, act = (f: () => void) => { f(); game.refreshFollower(); game.progressed(); onGone(); };
  const send = (to: Spot) => { const no = moveMon(save, m.uid, to); if (no) game.say(no); else act(() => {}); };
  const known = m.moves.some(x => x.id === move) ? move : null;
  return <div class="sheetmon">
    <header><button class="portrait" title="Écouter son cri" onClick={() => music.cry(speciesNum(m.species))}><MonImage pack={pack} mon={m} size={112} /></button>
      <div class="grow"><h3>{monName(m)} <Sex of={m.gender} />{m.shiny && <span class="shiny" title="Chromatique">★</span>}
        {m.ot.id === save.playerId && !naming && <button class="quiet rename" aria-label={`Changer le surnom de ${monName(m)}`} title="Surnom" onClick={() => setNaming(true)}><Icon name="pen" size={16} /></button>}</h3>
        {naming && <Nickname mon={m} cancel="Annuler" onDone={() => { setNaming(false); game.progressed(); }} />}
        <p class="tags"><span class="lv">N. {m.level}</span><Types species={m.species} /><Status id={m.status} /></p>
        <HpBar hp={m.hp} max={all.hp} /><small class="num">{m.hp} / {all.hp} PV</small>
        <div class="xp" title="Expérience"><i style={{ width: `${expRatio(m) * 100}%` }} /></div><small>{m.level < 100 ? `${Math.round(expRatio(m) * 100)} % vers le niveau ${m.level + 1}` : 'Niveau maximum'}</small></div></header>
    <div class="moves">{m.moves.map(x => <button key={x.id} class="movecard" style={moveStyle(x.id)} aria-pressed={known === x.id} onClick={() => setMove(known === x.id ? null : x.id)}><MoveCard move={x.id} pp={x.pp} /></button>)}</div>
    {known && <p class="hint">{moveDescription(known)}</p>}
    <dl class="stats">{STATS.map(([k, label]) => <div key={k} data-nature={nature.plus !== nature.minus ? nature.plus === k ? 'plus' : nature.minus === k ? 'minus' : undefined : undefined}><dt>{label}</dt><dd><i style={{ width: `${all[k] / top * 100}%` }} /></dd><b>{all[k]}</b></div>)}</dl>
    <ul class="facts">
      <li><Icon name="spark" /><span><b>{abilityName(m.ability)}</b><small>{abilityDescription(m.ability)}</small></span></li>
      <li>{m.item ? <ItemIcon pack={pack} id={m.item} size={26} /> : <Icon name="hand" />}<span><b>{m.item ? itemName(m.item) : "Pas d'objet"}</b><small>{m.item ? itemDescription(m.item) : 'Donne-lui un objet depuis le sac.'}</small></span>
        {m.item && <button disabled={locked} onClick={() => { game.say(take(save, m)); game.progressed(); }}>Reprendre</button>}</li>
      <li><Icon name="heart" /><span><b>Bonheur {m.friendship}/255</b><small>Nature {natureName(m.nature)}</small></span></li>
      <li><ItemIcon pack={pack} id={m.ball ?? 'pokeball'} size={26} /><span><b>{m.ot.id === save.playerId ? 'Attrapé par toi' : `Vient de ${m.ot.name}`}</b><small>{itemName(m.ball ?? 'pokeball')}</small></span></li>
    </ul>
    <div class="row">
      {!inBox && i > 0 && <button onClick={() => send({ side: 'party', index: 0 })}><Icon name="up" size={18} />Mettre en tête</button>}
      {!inBox && save.party.length > 1 && <button disabled={locked || (m.hp > 0 && alive <= 1)} onClick={() => send({ side: 'box', index: save.box.length })}><Icon name="box" size={18} />Vers la boîte</button>}
      {inBox && <button disabled={locked || save.party.length >= PARTY_SIZE} onClick={() => send({ side: 'party', index: save.party.length })}><Icon name="ball" size={18} />{save.party.length >= PARTY_SIZE ? 'Équipe pleine' : "Vers l'équipe"}</button>}
      {onHold && <button disabled={locked} onClick={onHold}><Icon name="swap" size={18} />Déplacer…</button>}
    </div></div>;
}

export function PartyPanel({ game, pack, boxes = false }: { game: Game; pack: Pack; /** Ouvre directement les boites (PC). */ boxes?: boolean }) {
  const { save } = game, [open, setOpen] = useState<string | null>(null), [box, setBox] = useState(boxes);
  useEffect(() => setBox(boxes), [boxes]);
  const shown = save.party.find(m => m.uid === open) ?? save.party[0];
  return <><div class="tabs" role="group" aria-label="Rangement"><button aria-pressed={!box} onClick={() => setBox(false)}><Icon name="ball" size={18} />Avec toi {save.party.length}/6</button><button aria-pressed={box} onClick={() => setBox(true)}><Icon name="box" size={18} />Boîte {save.box.length}</button>
      <span class="count" title="Pokédex : attrapés et vus"><Icon name="dex" size={18} />{Object.values(save.dex).filter(x => x === 2).length} attrapés, {Object.keys(save.dex).length} vus</span></div>
    {box ? <Storage game={game} pack={pack} /> : <div class="split">
      <div class="list">{save.party.map(m => <button key={m.uid} class="pickmon" aria-pressed={shown === m} onClick={() => setOpen(m.uid)}><MonRow pack={pack} mon={m} /></button>)}</div>
      {shown && <Sheet key={shown.uid} game={game} pack={pack} m={shown} inBox={false} onGone={() => setOpen(shown.uid)} />}
    </div>}</>;
}

/** Ou le pointeur lache un Pokemon : une case de l'equipe ou de la boite. */
function spotAt(x: number, y: number): Spot | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-side]');
  return el ? { side: el.dataset.side as Side, index: Number(el.dataset.index) } : null;
}
const spotKey = (s: Spot | null) => (s ? `${s.side}:${s.index}` : '');

/**
 * Rangement : l'equipe au-dessus de la boite. On glisse un Pokemon d'une case a l'autre (a la souris tout de suite,
 * au doigt apres un appui long), on le double-clique pour l'envoyer de l'autre cote, ou « Deplacer… » puis la case voulue.
 */
function Storage({ game, pack }: { game: Game; pack: Pack }) {
  const { save } = game, [open, setOpen] = useState<string | null>(null), [held, setHeld] = useState<string | null>(null), [find, setFind] = useState('');
  const [ghost, setGhost] = useState<{ species: string; x: number; y: number } | null>(null), [over, setOver] = useState('');
  const drag = useRef<{ uid: string; species: string; x: number; y: number; touch: boolean; on: boolean; timer?: number } | null>(null), dragged = useRef(false);
  const shown = [...save.party, ...save.box].find(m => m.uid === open) ?? null;
  const done = () => { game.refreshFollower(); game.progressed(); };
  const put = (uid: string, to: Spot) => { const no = moveMon(save, uid, to); if (no) game.say(no); else { setOpen(uid); done(); } setHeld(null); };
  const other = (m: Mon) => { const side = sideOf(save, m.uid); put(m.uid, side === 'box' ? { side: 'party', index: save.party.length } : { side: 'box', index: save.box.length }); };
  const pick = (m: Mon, to: Spot) => { if (dragged.current) return; if (held && held !== m.uid) put(held, to); else { setHeld(null); setOpen(m.uid); } };
  const empty = (to: Spot) => { if (held) put(held, to); };

  useEffect(() => {
    const stop = () => { const d = drag.current; if (d?.timer) clearTimeout(d.timer); drag.current = null; setGhost(null); setOver(''); };
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const far = Math.hypot(e.clientX - d.x, e.clientY - d.y);
      if (!d.on) { if (d.touch) { if (far > 8) stop(); return; } if (far < 5) return; d.on = true; }
      setGhost({ species: d.species, x: e.clientX, y: e.clientY }); setOver(spotKey(spotAt(e.clientX, e.clientY)));
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      if (d?.on) { const to = spotAt(e.clientX, e.clientY); dragged.current = true; setTimeout(() => { dragged.current = false; }, 50); if (to) put(d.uid, to); }
      stop();
    };
    // Au doigt, une fois le Pokemon souleve, la page ne doit plus defiler.
    const hold = (e: TouchEvent) => { if (drag.current?.on) e.preventDefault(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', stop); addEventListener('touchmove', hold, { passive: false });
    return () => { stop(); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', stop); removeEventListener('touchmove', hold); };
  }, []);
  const grab = (e: PointerEvent, m: Mon) => {
    if (e.button || isLocked(save, m.uid)) return;
    const d: NonNullable<typeof drag.current> = { uid: m.uid, species: m.species, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', on: false };
    drag.current = d;
    if (d.touch) d.timer = window.setTimeout(() => { if (drag.current === d) { d.on = true; navigator.vibrate?.(15); setGhost({ species: m.species, x: d.x, y: d.y }); } }, 280);
  };

  const slot = (m: Mon, at: Spot) => <button key={m.uid} class="slot" data-side={at.side} data-index={at.index} data-over={over === spotKey(at)} data-held={held === m.uid} data-locked={isLocked(save, m.uid)}
    aria-pressed={shown === m} aria-label={`${monName(m)} N. ${m.level}${at.side === 'party' ? ', équipe' : ''}`} title={`${monName(m)} : double-clic pour l’envoyer ${at.side === 'party' ? 'dans la boîte' : 'dans l’équipe'}`}
    onPointerDown={e => grab(e, m)} onClick={() => pick(m, at)} onDblClick={() => other(m)} onContextMenu={e => e.preventDefault()}>
    <MonIcon pack={pack} species={m.species} size={48} still={m.hp <= 0} /><small>{m.level}{m.shiny && ' ★'}</small></button>;
  const hole = (at: Spot, label: string) => <button key={spotKey(at)} class="slot hole" data-side={at.side} data-index={at.index} data-over={over === spotKey(at)} aria-label={label} disabled={!held && !ghost} onClick={() => empty(at)}><Icon name="plus" size={20} /></button>;
  const q = find.trim().toLowerCase(), boxed = save.box.map((m, i) => [m, i] as const).filter(([m]) => !q || monName(m).toLowerCase().includes(q));
  const order = (by: Order) => { sortBox(save, by, monName); done(); };

  return <div class="storage">
    <div class="pane">
      <h3><Icon name="ball" size={18} />Équipe {save.party.length}/{PARTY_SIZE}</h3>
      <div class="teamrow">{Array.from({ length: PARTY_SIZE }, (_, i) => save.party[i] ? slot(save.party[i], { side: 'party', index: i }) : hole({ side: 'party', index: i }, 'Case libre de l’équipe'))}</div>
      <h3><Icon name="box" size={18} />Boîte {save.box.length}
        <input class="find" type="search" placeholder="Chercher" aria-label="Chercher dans la boîte" value={find} onInput={e => setFind(e.currentTarget.value)} />
        <select aria-label="Trier la boîte" value="" onChange={e => { const v = e.currentTarget.value as Order | ''; if (v) order(v); e.currentTarget.value = ''; }}>
          <option value="">Trier…</option><option value="dex">N° Pokédex</option><option value="level">Niveau</option><option value="name">Nom</option></select></h3>
      <p class="hint">{held ? <>Où poser {monName([...save.party, ...save.box].find(m => m.uid === held)!)} ? Choisis une case. <button class="quiet" onClick={() => setHeld(null)}>Annuler</button></>
        : 'Glisse un Pokémon pour le ranger (appui long au doigt). Double-clic : il passe de l’autre côté.'}</p>
      <div class="boxgrid">{boxed.map(([m, i]) => slot(m, { side: 'box', index: i }))}{!q && hole({ side: 'box', index: save.box.length }, 'Au bout de la boîte')}
        {!save.box.length && <p class="empty"><Icon name="box" size={40} />La boîte est vide. Les Pokémon capturés y vont quand l'équipe est pleine.</p>}</div>
    </div>
    {shown ? <Sheet key={shown.uid} game={game} pack={pack} m={shown} inBox={sideOf(save, shown.uid) === 'box'} onGone={() => setOpen(shown.uid)} onHold={() => setHeld(shown.uid)} />
      : <p class="empty"><Icon name="ball" size={40} />Choisis un Pokémon pour voir sa fiche.</p>}
    {ghost && <span class="ghost" style={{ left: `${ghost.x}px`, top: `${ghost.y}px` }}><MonIcon pack={pack} species={ghost.species} size={56} /></span>}
  </div>;
}

/** Equipe toujours visible pendant l'exploration. */
export function PartyStrip({ game, pack, onOpen }: { game: Game; pack: Pack; onOpen: () => void }) {
  return <button class="strip" aria-label="État de tes Pokémon" onClick={e => { e.currentTarget.blur(); onOpen(); }}>{game.save.party.map(m => <span key={m.uid} data-ko={m.hp <= 0}><MonIcon pack={pack} species={m.species} size={36} still={m.hp <= 0} /><span class="grow"><small>{m.level}</small><HpBar hp={m.hp} max={maxHp(m)} /></span>{m.status && m.hp > 0 && <Status id={m.status} />}</span>)}</button>;
}
