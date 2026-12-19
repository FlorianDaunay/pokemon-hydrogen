/** Sac, boutique, evolutions et apprentissage d'attaques. */
import { useState } from 'preact/hooks';
import { ITEMS } from '../battle/session.ts';
import { buy, give, holdable, pocket, price, sell, SHELVES, single, stock, usable, type Pocket, type Prompt } from '../game/bag.ts';
import type { Game } from '../game/game.ts';
import type { Mon } from '../game/types.ts';
import type { Pack } from '../world/assets.ts';
import { Icon, ItemIcon, type IconName } from './icons.tsx';
import { MonImage } from './mon.tsx';
import { itemDescription, itemName, monName, moveDescription, moveName, speciesName } from './names.ts';
import { MonRow, MoveCard, moveStyle } from './party.tsx';

export const Money = ({ n }: { n: number }) => <span class="money"><Icon name="coin" size={18} />{n.toLocaleString('fr-FR')} ₽</span>;

export const POCKETS: Record<Pocket, [string, IconName]> = {
  soins: ['Soins', 'cross'], balls: ['Balls', 'ball'], combat: ['Combat', 'sword'], baies: ['Baies', 'berry'], tenus: ['À tenir', 'hand'], outils: ['Divers', 'spark'], tresors: ['À vendre', 'gem'], ct: ['CT et CS', 'disc'], cles: ['Objets clés', 'key'],
};
/** Onglets des poches, avec le nombre d'objets de chacune. Sans `full`, les poches vides disparaissent. */
export function Pockets({ ids, now, onPick, full = true }: { ids: string[]; full?: boolean; now: Pocket; onPick: (p: Pocket) => void }) {
  return <div class="pockets" role="group" aria-label="Poches">{(Object.keys(POCKETS) as Pocket[]).map(p => {
    const n = ids.filter(id => pocket(id) === p).length;
    return (full || n > 0) && <button key={p} aria-pressed={p === now} disabled={!n} aria-label={`${POCKETS[p][0]} (${n})`} title={POCKETS[p][0]} onClick={() => onPick(p)}><Icon name={POCKETS[p][1]} /><small>{POCKETS[p][0]}</small></button>;
  })}</div>;
}
/** Poche ouverte : la derniere choisie, ou la premiere qui contient quelque chose. */
export const openPocket = (ids: string[], wanted: Pocket | null): Pocket => ids.some(id => pocket(id) === wanted) ? wanted! : (Object.keys(POCKETS) as Pocket[]).find(p => ids.some(id => pocket(id) === p)) ?? 'soins';

/** Remplacer une attaque par une nouvelle. */
export function Learn({ mon, move, onChoose }: { mon: Mon; move: string; onChoose: (forget: number | null) => void }) {
  return <div class="learn">
    <p><b>{monName(mon)}</b> veut apprendre <b>{moveName(move)}</b>, mais connaît déjà quatre attaques.</p>
    <div class="movecard new" style={moveStyle(move)}><MoveCard move={move} /><small class="desc">{moveDescription(move)}</small></div>
    <p>Laquelle oublier ?</p>
    <div class="moves">{mon.moves.map((m, i) => <button key={m.id} class="movecard" style={moveStyle(m.id)} title={moveDescription(m.id)} onClick={() => onChoose(i)}><MoveCard move={m.id} pp={m.pp} /></button>)}</div>
    <button class="quiet" onClick={() => onChoose(null)}>Ne pas apprendre {moveName(move)}</button>
  </div>;
}

export function PromptView({ game, pack, prompt }: { game: Game; pack: Pack; prompt: Prompt }) {
  const m = game.owned(prompt.uid);
  if (!m) return null;
  return <div class="modal"><div>{prompt.t === 'learn' ? <Learn mon={m} move={prompt.move} onChoose={n => game.answerPrompt(n)} /> : <>
    <h2>Quoi ? {monName(m)} évolue !</h2>
    <div class="evolve"><MonImage pack={pack} mon={m} size={144} /><Icon name="next" size={36} /><MonImage pack={pack} mon={{ ...m, species: prompt.to }} size={144} /></div>
    <div class="row"><button class="primary" autofocus onClick={() => game.answerPrompt(true)}>Évoluer en {speciesName(prompt.to)}</button><button onClick={() => game.answerPrompt(false)}>Empêcher l'évolution</button></div>
  </>}</div></div>;
}

export function BagPanel({ game, pack }: { game: Game; pack: Pack }) {
  const { save } = game, [item, setItem] = useState<{ id: string; use: boolean } | null>(null), [target, setTarget] = useState<Mon | null>(null);
  const [wanted, setPocket] = useState<Pocket | null>(null), [open, setOpen] = useState<string | null>(null);
  const ids = Object.keys(save.bag).filter(id => save.bag[id] > 0), now = openPocket(ids, wanted), list = ids.filter(id => pocket(id) === now);
  // CS puis CT, par numero.
  if (now === 'ct') list.sort();
  const left = item ? save.bag[item.id] ?? 0 : 0;
  const run = (uid?: string, move?: string) => {
    const r = game.use(item!.id, uid, move);
    if (r.text) game.say(r.text);
    setTarget(null);
    if (!save.bag[item!.id] || r.prompts) setItem(null);
  };
  const line = (id: string, n: number) => <><ItemIcon pack={pack} id={id} size={40} /><span class="grow"><b>{itemName(id)}</b></span>{!single(id) && <span class="qty">× {n}</span>}</>;
  if (item && left > 0) return <div class="target"><div class="line">{line(item.id, left)}</div>
    {target ? <><p>Pour quelle attaque ?</p><div class="moves">{target.moves.map(m => <button key={m.id} class="movecard" style={moveStyle(m.id)} onClick={() => run(target.uid, m.id)}><MoveCard move={m.id} pp={m.pp} /></button>)}</div></>
      : <><p>{item.use ? "L'utiliser sur qui ?" : 'Le donner à qui ?'}</p><div class="list">{save.party.map(m => <button key={m.uid} class="pickmon" onClick={() => {
        if (!item.use) { game.say(give(save, item.id, m)); game.progressed(); setItem(null); } else if (ITEMS[item.id].pp && !ITEMS[item.id].allMoves) setTarget(m); else run(m.uid);
      }}><MonRow pack={pack} mon={m} /></button>)}</div></>}
    <button class="quiet" onClick={() => target ? setTarget(null) : setItem(null)}><Icon name="back" size={18} />Retour</button></div>;
  return <><Pockets ids={ids} now={now} onPick={p => { setPocket(p); setOpen(null); }} />
    <div class="tabs"><h3>{POCKETS[now][0]}</h3><span class="count"><Money n={save.money} /></span></div>
    {!ids.length && <p class="empty"><Icon name="bag" size={40} />Ton sac est vide.</p>}
    <div class="list">{list.map(id => <article class="item" key={id} data-open={open === id}>
      <button class="line" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>{line(id, save.bag[id])}</button>
      {open === id && <div class="more"><p>{itemDescription(id)}</p><div class="row">
        {usable(id) && <button class="primary" onClick={() => { const i = ITEMS[id]; if (i.repel || i.allParty || i.rod || i.bike) { const { text } = game.use(id); if (text) game.say(text); } else setItem({ id, use: true }); }}>Utiliser</button>}
        {holdable(id) && <button onClick={() => setItem({ id, use: false })}><Icon name="hand" size={18} />Donner</button>}</div></div>}</article>)}</div></>;
}

export function ShopView({ game, pack }: { game: Game; pack: Pack }) {
  const { save } = game, shelf = typeof game.shop === 'string' ? SHELVES[game.shop] : null, [selling, setSelling] = useState(false), [note, setNote] = useState('Bienvenue ! Que veux-tu ?'), [wanted, setPocket] = useState<Pocket | null>(null), [seen, setSeen] = useState<string | null>(null);
  const ids = selling ? Object.keys(save.bag).filter(id => price(id) > 0 && !single(id)) : shelf?.items ?? stock(save.badges.length), now = openPocket(ids, wanted), list = ids.filter(id => pocket(id) === now);
  const deal = (id: string, n: number) => { setSeen(null); setNote(selling ? sell(save, id, n) : buy(save, id, n)); game.progressed(); };
  const close = () => { game.closeShop(); game.refreshFollower(); game.say('Merci et à bientôt !'); };
  return <div class="modal"><div class="window shop">
    <header><Icon name="coin" /><h2>{shelf?.name ?? 'Boutique'}</h2><Money n={save.money} /><button class="shut" onClick={close}>Quitter</button></header>
    <div class="body">
      <div class="tabs" role="group"><button aria-pressed={!selling} onClick={() => setSelling(false)}><Icon name="download" size={18} />Acheter</button><button aria-pressed={selling} onClick={() => setSelling(true)}><Icon name="upload" size={18} />Vendre</button></div>
      <Pockets ids={ids} now={now} onPick={setPocket} />
      <div class="goods">{!list.length && <p class="empty">Rien à vendre.</p>}{list.map(id => <article class="line" key={id} onPointerEnter={() => setSeen(id)}>
        <ItemIcon pack={pack} id={id} size={40} /><span class="grow"><b>{itemName(id)}</b><small>{save.bag[id] ? `Tu en as ${save.bag[id]}` : 'Tu n’en as pas'}</small></span><Money n={selling ? Math.floor(price(id) / 2) : price(id)} />
        <button aria-label={`${selling ? 'Vendre' : 'Acheter'} 1`} disabled={!selling && (save.money < price(id) || single(id) && !!save.bag[id])} onFocus={() => setSeen(id)} onClick={() => deal(id, 1)}>×1</button>
        {!single(id) && <button aria-label={`${selling ? 'Vendre' : 'Acheter'} 10`} disabled={selling ? (save.bag[id] ?? 0) < 10 : save.money < price(id) * 10} onClick={() => deal(id, 10)}>×10</button>}</article>)}</div>
      <p class="hint" role="status">{seen ? itemDescription(seen) : note}</p>
    </div></div></div>;
}
