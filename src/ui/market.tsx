/** Comptoir du Masque : l'equipe et la boite en grille, la fiche du Pokemon choisi et le devis, puis la vente confirmee. */
import { useState } from 'preact/hooks';
import { appraise, sellMon, spare } from '../game/atomic.ts';
import type { Game } from '../game/game.ts';
import { dex, statsOf } from '../game/mons.ts';
import type { Mon } from '../game/types.ts';
import type { Pack } from '../world/assets.ts';
import { Money } from './bag.tsx';
import { Icon, ItemIcon, MonIcon, Sex, Types } from './icons.tsx';
import { MonImage } from './mon.tsx';
import { abilityName, itemName, monName, natureName } from './names.ts';
import { MoveCard, moveStyle, STATS } from './party.tsx';

type Sort = 'price' | 'level' | 'dex';
const money = (n: number) => `${n.toLocaleString('fr-FR')} ₽`;

export function MarketView({ game, pack }: { game: Game; pack: Pack }) {
  const { save } = game, [open, setOpen] = useState<string | null>(null), [sure, setSure] = useState(false), [sort, setSort] = useState<Sort>('price');
  const [many, setMany] = useState(false), [lot, setLot] = useState<string[]>([]), [sureLot, setSureLot] = useState(false);
  const [note, setNote] = useState('Montre-moi ce que tu as. Ta boîte aussi, je prends tout.');
  const ok = new Set(spare(save)), all = [...save.party, ...save.box], shown = all.find(m => m.uid === open) ?? null;
  const worth = new Map(all.map(m => [m, appraise(m, save)]));
  const chosen = all.filter(m => lot.includes(m.uid) && ok.has(m)), total = chosen.reduce((n, m) => n + worth.get(m)!.total, 0);
  const by = (a: Mon, b: Mon) => sort === 'price' ? worth.get(b)!.total - worth.get(a)!.total : sort === 'level' ? b.level - a.level : dex.species.get(a.species).num - dex.species.get(b.species).num;
  /** Un lot ne prend jamais tous les Pokemon en forme de l'equipe. */
  const toggle = (m: Mon) => {
    setSureLot(false);
    if (lot.includes(m.uid)) { setLot(lot.filter(u => u !== m.uid)); return; }
    if (!ok.has(m)) { setNote('Celui-là, je n’y touche pas : c’est ton dernier Pokémon en forme, ou il est promis dans un échange.'); return; }
    if (save.party.includes(m) && !save.party.some(o => o !== m && o.hp > 0 && !lot.includes(o.uid))) { setNote('Garde au moins un Pokémon en forme dans ton équipe : sans lui, tu ne repartirais pas.'); return; }
    setLot([...lot, m.uid]);
  };
  const pick = (m: Mon, e: MouseEvent) => { setOpen(m.uid); setSure(false); if (many || e.ctrlKey || e.metaKey || e.shiftKey) toggle(m); };
  /** Les objets tenus reviennent dans le sac : on le dit. */
  const back = (list: Mon[]) => { const items = list.flatMap(m => m.item ? [itemName(m.item)] : []); return items.length ? ` ${items.join(', ')} ${items.length > 1 ? 'reviennent' : 'revient'} dans ton sac.` : ''; };
  const sell = (m: Mon) => { const gain = sellMon(save, m); setOpen(null); setSure(false); setLot(lot.filter(u => u !== m.uid)); setNote(`Marché conclu : ${money(gain)}. ${monName(m)} s’en va dans une caisse percée de trous.${back([m])}`); game.sold(); };
  const sellLot = () => {
    let gain = 0;
    const gone: Mon[] = [];
    // Chacun est reverifie au moment de partir : l'equipe garde toujours un Pokemon en forme.
    for (const m of chosen) if (spare(save).includes(m)) { gain += sellMon(save, m); gone.push(m); }
    setLot([]); setSureLot(false); setOpen(null); setMany(false);
    setNote(`Marché conclu : ${gone.length} Pokémon pour ${money(gain)}. Ils partent ce soir, dans des caisses percées de trous.${back(gone)}`);
    game.sold();
  };
  const slot = (m: Mon) => <button key={m.uid} class="slot" aria-pressed={shown === m} data-locked={!ok.has(m)} data-lot={lot.includes(m.uid)} aria-label={`${monName(m)} N. ${m.level}, ${money(worth.get(m)!.total)}${lot.includes(m.uid) ? ', dans le lot' : ''}`} onClick={e => pick(m, e)}>
    {lot.includes(m.uid) && <span class="tick"><Icon name="check" size={14} /></span>}
    {m.item && <span class="holds" title={`Tient ${itemName(m.item)} : il revient dans ton sac`}><ItemIcon pack={pack} id={m.item} size={18} /></span>}
    <MonIcon pack={pack} species={m.species} size={48} still={m.hp <= 0} /><small>{m.level}{m.shiny && ' ★'}</small><small class="tag">{short(worth.get(m)!.total)}</small></button>;

  return <div class="modal"><div class="window market">
    <header><Icon name="coin" /><h2>Comptoir du Masque</h2><Money n={save.money} /><button class="shut" onClick={() => game.closeMarket()}>Quitter</button></header>
    <div class="body storage">
      <div class="pane">
        <div class="row lotmode"><button aria-pressed={many} onClick={() => { setMany(!many); setSureLot(false); }}><Icon name="check" size={18} />Choisir plusieurs</button>
          <small>{many ? 'Touche les Pokémon à mettre dans le lot.' : 'Ou Ctrl + clic.'}</small></div>
        <h3><Icon name="ball" size={18} />Équipe</h3>
        <div class="teamrow">{save.party.map(slot)}</div>
        <h3><Icon name="box" size={18} />Boîte {save.box.length}
          <select aria-label="Trier la boîte" value={sort} onChange={e => setSort(e.currentTarget.value as Sort)}>
            <option value="price">Les plus chers</option><option value="level">Niveau</option><option value="dex">N° Pokédex</option></select></h3>
        <div class="boxgrid">{[...save.box].sort(by).map(slot)}{!save.box.length && <p class="empty"><Icon name="box" size={40} />La boîte est vide.</p>}</div>
        {chosen.length > 0 && <div class="lot" role="region" aria-label="Lot à vendre">
          <p><b>Lot : {chosen.length} Pokémon</b><span class="sum">{money(total)}</span></p>
          {sureLot ? <><p class="names">{chosen.map(m => monName(m)).join(', ')} partiront pour de bon.{back(chosen)}</p>
            <div class="row"><button class="primary" autoFocus onClick={() => setSureLot(false)}>Non, je les garde</button><button class="danger" onClick={sellLot}>Oui, je vends le lot</button></div></>
            : <div class="row"><button onClick={() => { setLot([]); setSureLot(false); }}>Vider</button><button onClick={() => setSureLot(true)}><Icon name="coin" size={18} />Vendre le lot pour {money(total)}</button></div>}
        </div>}
        <p class="hint" role="status">{note}</p>
      </div>
      {shown ? <Appraisal key={shown.uid} pack={pack} m={shown} worth={worth.get(shown)!} can={ok.has(shown)} sure={sure} onSure={setSure} onSell={() => sell(shown)}
          inLot={lot.includes(shown.uid)} onLot={() => toggle(shown)} />
        : <p class="empty"><Icon name="coin" size={40} />Choisis un Pokémon : je te dis ce qu’il vaut.</p>}
    </div></div></div>;
}

/** Prix court sous une icone : 12 k, 1,2 M. */
const short = (n: number) => n >= 1e6 ? `${(n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M` : n >= 1e4 ? `${Math.round(n / 1000)} k` : n.toLocaleString('fr-FR');

function Appraisal({ pack, m, worth, can, sure, onSure, onSell, inLot, onLot }: { pack: Pack; m: Mon; worth: ReturnType<typeof appraise>; can: boolean; sure: boolean; onSure: (v: boolean) => void; onSell: () => void; inLot: boolean; onLot: () => void }) {
  const all = statsOf(m), top = Math.max(...Object.values(all)), nature = dex.natures.get(m.nature);
  return <div class="sheetmon">
    <header><MonImage pack={pack} mon={m} size={112} />
      <div class="grow"><h3>{monName(m)} <Sex of={m.gender} />{m.shiny && <span class="shiny" title="Chromatique">★</span>}</h3>
        <p class="tags"><span class="lv">N. {m.level}</span><Types species={m.species} /></p>
        <small>Nature {natureName(m.nature)} · {abilityName(m.ability)}</small>
        {m.item && <small class="held"><ItemIcon pack={pack} id={m.item} size={20} />{itemName(m.item)} (te revient)</small>}</div></header>
    <dl class="stats ivs">{STATS.map(([k, label]) => <div key={k} data-nature={nature.plus !== nature.minus ? nature.plus === k ? 'plus' : nature.minus === k ? 'minus' : undefined : undefined}>
      <dt>{label}</dt><dd><i style={{ width: `${all[k] / top * 100}%` }} /></dd><b>{all[k]}</b><span class="iv" data-max={m.ivs[k] === 31} title="IV, de 0 à 31">IV {m.ivs[k]}</span></div>)}</dl>
    <div class="moves">{m.moves.map(x => <span key={x.id} class="movecard" style={moveStyle(x.id)}><MoveCard move={x.id} /></span>)}</div>
    <table class="quote"><tbody>{worth.terms.map(t => <tr key={t.label}><td>{t.label}</td><td>{t.times ? `× ${t.value.toLocaleString('fr-FR')}` : `+ ${money(t.value)}`}</td></tr>)}
      <tr class="sum"><td>Le Masque en donne</td><td>{money(worth.total)}</td></tr></tbody></table>
    {!can ? <p class="hint">Celui-là, je n’y touche pas : c’est ton dernier Pokémon en forme, ou il est promis dans un échange.</p>
      : sure ? <div class="row"><button class="primary" autoFocus onClick={() => onSure(false)}>Non, je le garde</button><button class="danger" onClick={onSell}>Oui, je le vends</button></div>
      : <div class="row"><button onClick={() => onSure(true)}><Icon name="coin" size={18} />Vendre pour {money(worth.total)}</button><button onClick={onLot}><Icon name={inLot ? 'minus' : 'plus'} size={18} />{inLot ? 'Retirer du lot' : 'Ajouter au lot'}</button></div>}
    {sure && <p class="hint">{monName(m)} partira pour de bon. Tu ne le reverras pas.{m.item && ` ${itemName(m.item)} revient dans ton sac.`}</p>}
  </div>;
}
