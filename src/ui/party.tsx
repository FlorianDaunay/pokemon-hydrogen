/** Equipe, boites et fiche d'un Pokemon. */
import { useEffect, useState } from 'preact/hooks';
import { take } from '../game/bag.ts';
import type { Game } from '../game/game.ts';
import { expRatio } from '../game/growth.ts';
import { basePp, dex, maxHp, speciesNum, statsOf } from '../game/mons.ts';
import type { Mon, MoveSlot, Stats } from '../game/types.ts';
import { isLocked } from '../net/trade.ts';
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

/** Une attaque : couleur et symbole du type, categorie, puissance, PP. */
export function MoveCard({ move, pp }: { move: MoveSlot['id']; pp?: number }) {
  const d = dex.moves.get(move);
  return <><span class="movetype"><TypeGlyph type={d.type} size={20} /></span>
    <span class="grow"><b>{moveName(move)}</b><small><Kind kind={d.category} />{d.basePower > 0 ? `${d.basePower}` : ''}{pp !== undefined && <span class="pp" data-low={pp <= basePp(move) / 4}>PP {pp}/{basePp(move)}</span>}</small></span></>;
}
export const moveStyle = (move: string) => ({ '--t': TYPE_COLORS[dex.moves.get(move).type] });

const STATS: [keyof Stats, string][] = [['hp', 'PV'], ['atk', 'Attaque'], ['def', 'Défense'], ['spa', 'Atq. Spé.'], ['spd', 'Déf. Spé.'], ['spe', 'Vitesse']];

function Sheet({ game, pack, m, inBox, onGone }: { game: Game; pack: Pack; m: Mon; inBox: boolean; onGone: () => void }) {
  const { save } = game, locked = isLocked(save, m.uid), all = statsOf(m), top = Math.max(...Object.values(all)), nature = dex.natures.get(m.nature), i = save.party.indexOf(m);
  const [move, setMove] = useState<string | null>(null), [naming, setNaming] = useState(false);
  const alive = save.party.filter(x => x.hp > 0).length, act = (f: () => void) => { f(); game.refreshFollower(); game.progressed(); onGone(); };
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
      {!inBox && i > 0 && <button onClick={() => act(() => { save.party.splice(i, 1); save.party.unshift(m); })}><Icon name="up" size={18} />Mettre en tête</button>}
      {!inBox && save.party.length > 1 && <button disabled={locked || (m.hp > 0 && alive <= 1)} onClick={() => act(() => { save.party.splice(i, 1); save.box.push(m); })}><Icon name="box" size={18} />Vers la boîte</button>}
      {inBox && <button disabled={locked || save.party.length >= 6} onClick={() => act(() => { save.box.splice(save.box.indexOf(m), 1); save.party.push(m); })}><Icon name="ball" size={18} />{save.party.length >= 6 ? 'Équipe pleine' : "Vers l'équipe"}</button>}
    </div></div>;
}

export function PartyPanel({ game, pack, boxes = false }: { game: Game; pack: Pack; /** Ouvre directement les boites (PC). */ boxes?: boolean }) {
  const { save } = game, [open, setOpen] = useState<string | null>(null), [box, setBox] = useState(boxes);
  useEffect(() => setBox(boxes), [boxes]);
  const list = box ? save.box : save.party, shown = list.find(m => m.uid === open) ?? (box ? null : list[0]);
  return <><div class="tabs" role="group" aria-label="Rangement"><button aria-pressed={!box} onClick={() => setBox(false)}><Icon name="ball" size={18} />Avec toi {save.party.length}/6</button><button aria-pressed={box} onClick={() => setBox(true)}><Icon name="box" size={18} />Boîte {save.box.length}</button>
      <span class="count" title="Pokédex : attrapés et vus"><Icon name="dex" size={18} />{Object.values(save.dex).filter(x => x === 2).length} attrapés, {Object.keys(save.dex).length} vus</span></div>
    <div class="split">
      <div class={box ? 'boxgrid' : 'list'}>{box
        ? save.box.length ? save.box.map(m => <button key={m.uid} class="slot" aria-pressed={shown === m} aria-label={`${monName(m)} N. ${m.level}`} title={monName(m)} onClick={() => setOpen(m.uid)}><MonIcon pack={pack} species={m.species} size={48} still={m.hp <= 0} /><small>{m.level}{m.shiny && ' ★'}</small></button>)
          : <p class="empty"><Icon name="box" size={40} />La boîte est vide. Les Pokémon capturés y vont quand l'équipe est pleine.</p>
        : save.party.map(m => <button key={m.uid} class="pickmon" aria-pressed={shown === m} onClick={() => setOpen(m.uid)}><MonRow pack={pack} mon={m} /></button>)}</div>
      {shown ? <Sheet key={shown.uid} game={game} pack={pack} m={shown} inBox={box} onGone={() => setOpen(box ? null : shown.uid)} /> : box && save.box.length > 0 && <p class="empty"><Icon name="ball" size={40} />Choisis un Pokémon.</p>}
    </div></>;
}

/** Equipe toujours visible pendant l'exploration. */
export function PartyStrip({ game, pack, onOpen }: { game: Game; pack: Pack; onOpen: () => void }) {
  return <button class="strip" aria-label="État de tes Pokémon" onClick={e => { e.currentTarget.blur(); onOpen(); }}>{game.save.party.map(m => <span key={m.uid} data-ko={m.hp <= 0}><MonIcon pack={pack} species={m.species} size={36} still={m.hp <= 0} /><span class="grow"><small>{m.level}</small><HpBar hp={m.hp} max={maxHp(m)} /></span>{m.status && m.hp > 0 && <Status id={m.status} />}</span>)}</button>;
}
