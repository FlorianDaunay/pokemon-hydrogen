/** Sac, boutique, equipe, boite, evolutions et apprentissage d'attaques. */
import { useState } from 'preact/hooks';
import { ITEMS } from '../battle/session.ts';
import { buy, give, holdable, price, sell, stock, take, usable, type Prompt } from '../game/bag.ts';
import type { Game } from '../game/game.ts';
import { expRatio } from '../game/growth.ts';
import { basePp, dex, maxHp } from '../game/mons.ts';
import type { Mon } from '../game/types.ts';
import { isLocked } from '../net/trade.ts';
import type { Pack } from '../world/assets.ts';
import { HpBar, MonImage } from './mon.tsx';
import { abilityName, itemName, monName, moveDescription, moveName, natureName, speciesName, typeName } from './names.ts';

const money = (n: number) => `${n.toLocaleString('fr-FR')} ₽`;

/** Remplacer une attaque par une nouvelle. */
export function Learn({ mon, move, onChoose }: { mon: Mon; move: string; onChoose: (forget: number | null) => void }) {
  const d = dex.moves.get(move);
  return <div class="learn">
    <p><b>{monName(mon)}</b> veut apprendre <b>{moveName(move)}</b> ({typeName(d.type)}{d.basePower > 0 && `, puissance ${d.basePower}`}), mais connaît déjà quatre attaques. Laquelle oublier ?</p>
    <p><small>{moveDescription(move)}</small></p>
    <div class="row">{mon.moves.map((m, i) => <button key={m.id} title={moveDescription(m.id)} onClick={() => onChoose(i)}>{moveName(m.id)}</button>)}
      <button class="quiet" onClick={() => onChoose(null)}>Ne pas apprendre {moveName(move)}</button></div>
  </div>;
}

export function PromptView({ game, pack, prompt }: { game: Game; pack: Pack; prompt: Prompt }) {
  const m = game.owned(prompt.uid);
  if (!m) return null;
  return <div class="modal"><div>{prompt.t === 'learn' ? <Learn mon={m} move={prompt.move} onChoose={n => game.answerPrompt(n)} /> : <>
    <h2>Quoi ? {monName(m)} évolue !</h2>
    <div class="evolve"><MonImage pack={pack} mon={m} size={144} /><span aria-hidden="true">→</span><MonImage pack={pack} mon={{ ...m, species: prompt.to }} size={144} /></div>
    <div class="row"><button class="primary" autofocus onClick={() => game.answerPrompt(true)}>Évoluer en {speciesName(prompt.to)}</button><button onClick={() => game.answerPrompt(false)}>Empêcher l'évolution</button></div>
  </>}</div></div>;
}

export function BagPanel({ game, pack }: { game: Game; pack: Pack }) {
  const { save } = game, [item, setItem] = useState<{ id: string; use: boolean } | null>(null), [target, setTarget] = useState<Mon | null>(null);
  const entries = Object.entries(save.bag).filter(([, n]) => n > 0);
  const left = item ? save.bag[item.id] ?? 0 : 0;
  const run = (uid?: string, move?: string) => {
    const r = game.use(item!.id, uid, move);
    if (r.text) game.say(r.text);
    setTarget(null);
    if (!save.bag[item!.id] || r.prompts) setItem(null);
  };
  if (item && left > 0) return <><h2>{itemName(item.id)} <small>× {left}</small></h2>
    {target ? <>{target.moves.map(m => <p key={m.id}><button onClick={() => run(target.uid, m.id)}>{moveName(m.id)}, PP {m.pp}/{basePp(m.id)}</button></p>)}</>
      : <><p>{item.use ? "L'utiliser sur qui ?" : 'Le donner à qui ?'}</p>{save.party.map(m => <button key={m.uid} class="pickmon" onClick={() => {
        if (!item.use) { game.say(give(save, item.id, m)); game.progressed(); setItem(null); } else if (ITEMS[item.id].pp && !ITEMS[item.id].allMoves) setTarget(m); else run(m.uid);
      }}><MonImage pack={pack} mon={m} size={44} /><span class="grow"><b>{monName(m)}</b> N. {m.level}<HpBar hp={m.hp} max={maxHp(m)} /></span><small>{m.hp}/{maxHp(m)}</small></button>)}</>}
    <p><button class="quiet" onClick={() => target ? setTarget(null) : setItem(null)}>Retour</button></p></>;
  return <><h2>Sac</h2><p>{money(save.money)}</p>
    {!entries.length && <p>Ton sac est vide.</p>}
    {entries.map(([id, n]) => <article class="line" key={id}><span class="grow"><b>{itemName(id)}</b> × {n}</span>
      {usable(id) && <button onClick={() => { const i = ITEMS[id]; if (i.repel || i.allParty || i.rod) { const { text } = game.use(id); if (text) game.say(text); } else setItem({ id, use: true }); }}>Utiliser</button>}
      {holdable(id) && <button onClick={() => setItem({ id, use: false })}>Donner</button>}</article>)}</>;
}

export function ShopView({ game }: { game: Game }) {
  const { save } = game, [selling, setSelling] = useState(false), [note, setNote] = useState('Bienvenue ! Que veux-tu ?');
  const list = selling ? Object.keys(save.bag).filter(id => price(id) > 0) : stock(save.badges.length);
  const deal = (id: string, n: number) => { setNote(selling ? sell(save, id, n) : buy(save, id, n)); game.progressed(); };
  const close = () => { game.closeShop(); game.refreshFollower(); game.say('Merci et à bientôt !'); };
  return <div class="modal"><div class="shop">
    <header class="row"><h2>Boutique</h2><b>{money(save.money)}</b></header>
    <p role="status">{note}</p>
    <div class="row"><button aria-pressed={!selling} onClick={() => setSelling(false)}>Acheter</button><button aria-pressed={selling} onClick={() => setSelling(true)}>Vendre</button></div>
    <div class="goods">{!list.length && <p>Rien à vendre.</p>}{list.map(id => <article class="line" key={id}>
      <span class="grow"><b>{itemName(id)}</b>{save.bag[id] ? ` (${save.bag[id]})` : ''}</span><span>{money(selling ? Math.floor(price(id) / 2) : price(id))}</span>
      <button disabled={!selling && save.money < price(id)} onClick={() => deal(id, 1)}>1</button>
      <button disabled={selling ? (save.bag[id] ?? 0) < 10 : save.money < price(id) * 10} onClick={() => deal(id, 10)}>10</button></article>)}</div>
    <div class="row"><button class="primary" onClick={close}>Quitter</button></div>
  </div></div>;
}

export function PartyPanel({ game, pack }: { game: Game; pack: Pack }) {
  const { save } = game, [open, setOpen] = useState<string | null>(null), [box, setBox] = useState(false);
  const move = (f: () => void) => { f(); game.refreshFollower(); game.progressed(); };
  const alive = save.party.filter(m => m.hp > 0).length;
  const card = (m: Mon, i: number, inBox: boolean) => {
    const locked = isLocked(save, m.uid), shown = open === m.uid;
    return <article key={m.uid}><button class="pickmon plain" aria-expanded={shown} onClick={() => setOpen(shown ? null : m.uid)}>
      <MonImage pack={pack} mon={m} size={64} /><span class="grow"><b>{monName(m)}</b> N. {m.level}{m.shiny && ' ★'}<HpBar hp={m.hp} max={maxHp(m)} /><small>{m.hp} / {maxHp(m)} PV{m.item && `, tient ${itemName(m.item)}`}</small></span></button>
      {shown && <div class="sheet">
        <p><small>{dex.species.get(m.species).types.map(typeName).join(' / ')}, {abilityName(m.ability)}, nature {natureName(m.nature)}. {m.level < 100 && `Prochain niveau : ${Math.round(expRatio(m) * 100)} %. `}Bonheur : {m.friendship}/255. Dresseur : {m.ot.name}{m.ball && `, ${itemName(m.ball)}`}</small></p>
        <p><small>{m.moves.map(x => `${moveName(x.id)} (${x.pp}/${basePp(x.id)})`).join(', ')}</small></p>
        <div class="row">
          {!inBox && i > 0 && <button onClick={() => move(() => { save.party.splice(i, 1); save.party.unshift(m); })}>Mettre en tête</button>}
          {!inBox && save.party.length > 1 && <button disabled={locked || (m.hp > 0 && alive <= 1)} onClick={() => move(() => { save.party.splice(i, 1); save.box.push(m); })}>Vers la boîte</button>}
          {inBox && <button disabled={locked || save.party.length >= 6} onClick={() => move(() => { save.box.splice(save.box.indexOf(m), 1); save.party.push(m); })}>{save.party.length >= 6 ? 'Équipe pleine' : "Vers l'équipe"}</button>}
          {m.item && <button disabled={locked} onClick={() => { game.say(take(save, m)); game.progressed(); }}>Reprendre l'objet</button>}
        </div></div>}
    </article>;
  };
  return <><h2>Équipe</h2><div class="row"><button aria-pressed={!box} onClick={() => setBox(false)}>Équipe ({save.party.length})</button><button aria-pressed={box} onClick={() => setBox(true)}>Boîte ({save.box.length})</button></div>
    {box ? save.box.length ? save.box.map((m, i) => card(m, i, true)) : <p>La boîte est vide. Les Pokémon capturés y vont quand l'équipe est pleine.</p> : save.party.map((m, i) => card(m, i, false))}
    <p><small>Pokédex : {Object.values(save.dex).filter(x => x === 2).length} attrapés, {Object.keys(save.dex).length} vus</small></p></>;
}
