/** Pokedex : especes vues et attrapees, ou et quand les trouver, et ce qui rode ici en ce moment. */
import { useState } from 'preact/hooks';
import type { Game } from '../game/game.ts';
import { dex, speciesNum } from '../game/mons.ts';
import { DEX, DEX_SIZE, habitats, type Habitat, type Way } from '../game/pokedex.ts';
import { odds } from '../game/wild.ts';
import type { Pack } from '../world/assets.ts';
import { CLIMATE, SEASON_NAMES } from '../world/climate.ts';
import { Icon, MonIcon, Types } from './icons.tsx';
import { MonImage } from './mon.tsx';
import { speciesName } from './names.ts';

const WAYS: Record<Way, string> = { herbes: 'dans les herbes', eau: 'en surfant', peche: 'à la pêche', lave: 'sur la lave' };
const RODS = ['', 'Canne', 'Super Canne', 'Méga Canne'];
export const percent = (n: number): string => n >= 0.1 ? `${Math.round(n * 100)} %` : `${(n * 100).toFixed(1).replace('.', ',')} %`;
const num = (species: string) => String(speciesNum(species)).padStart(3, '0');
/** Derniere page ouverte, gardee tant que le jeu tourne. */
let last = { tab: 'ici' as 'ici' | 'tous', open: '' };

function Conditions({ h, species, badges }: { h: Habitat; species: string; badges: number }) {
  const list = [h.time && (h.time === 'nuit' ? 'La nuit seulement' : 'Le jour seulement'), h.seasons?.map(s => SEASON_NAMES[s]).join(', '), h.weathers?.map(w => CLIMATE.weathers[w].name).join(', '), h.way === 'peche' && (h.rod ?? 1) > 1 && `${RODS[h.rod!]} au minimum`, h.badges > badges && `À partir de ${h.badges} badge(s)`, h.until < badges && (h.from === species ? `Plus rare : à ${badges} badge${badges > 1 ? 's' : ''}, la plupart ont évolué` : `Plus ici : à ${badges} badges, il a déjà évolué`)].filter(Boolean);
  const steady = h.high - h.low < 0.005;
  return <li><b>{h.place}</b> <small>{WAYS[h.way]}, N. {h.levels[0] + badges * 3} à {h.levels[1] + badges * 3}</small>
    <span class="rate">{steady ? percent(h.high) : `${percent(h.low)} à ${percent(h.high)}`}<i style={{ width: `${Math.max(3, h.high * 100)}%` }} /></span>
    {list.length > 0 && <small class="need">{list.join(' · ')}</small>}
    {!steady && <small>Au mieux : {h.best.night ? 'la nuit' : 'le jour'}, {SEASON_NAMES[h.best.season].toLowerCase()}, {CLIMATE.weathers[h.best.weather].name.toLowerCase()}</small>}</li>;
}

export function DexPanel({ game, pack }: { game: Game; pack: Pack }) {
  const { dex: known, badges } = game.save, [tab, setTab] = useState(last.tab), [open, setOpen] = useState(last.open), [find, setFind] = useState('');
  last = { tab, open };
  const caught = Object.values(known).filter(x => x === 2).length, shown = open in known ? open : '';
  const cell = (id: string, extra?: string) => { const state = known[id] ?? 0; return <button key={id} class="dexcell" data-state={state} aria-pressed={shown === id} disabled={!state} aria-label={state ? `${speciesName(id)}${state === 2 ? ', attrapé' : ', vu'}` : `Numéro ${num(id)}, inconnu`} onClick={() => setOpen(id)}>
    <MonIcon pack={pack} species={id} size={40} still={!state} /><small>{extra ?? num(id)}</small>{state === 2 && <i class="got" />}</button>; };
  const here = game.habitat(), q = find.trim().toLowerCase();
  const list = DEX.filter(id => !q || (known[id] && speciesName(id).toLowerCase().includes(q)) || num(id).includes(q));
  return <><div class="tabs" role="group" aria-label="Pokédex"><button aria-pressed={tab === 'ici'} onClick={() => setTab('ici')}><Icon name="pin" size={18} />Ici, maintenant</button><button aria-pressed={tab === 'tous'} onClick={() => setTab('tous')}><Icon name="dex" size={18} />Tous</button>
      <span class="count">{caught} attrapés, {Object.keys(known).length} vus sur {DEX_SIZE}</span></div>
    <div class="split"><div>
      {tab === 'tous' ? <><input aria-label="Chercher" placeholder="Nom ou numéro" value={find} onInput={e => setFind(e.currentTarget.value)} /><div class="dexgrid">{list.map(id => cell(id))}</div></>
        : here.length ? here.map(({ way, spot }) => <section key={way}><h3>{WAYS[way][0].toUpperCase() + WAYS[way].slice(1)}</h3><div class="dexgrid">{odds(spot).sort((a, b) => b.chance - a.chance).map(m => cell(m.species, percent(m.chance)))}</div></section>)
          : <p class="empty"><Icon name="dex" size={40} />Aucun Pokémon sauvage ici.</p>}</div>
      {shown ? <article class="sheetmon dexsheet"><header><MonImage pack={pack} mon={{ species: shown, shiny: false, gender: 'M' }} size={112} /><div class="grow"><h3>{speciesName(shown)}</h3><p class="tags"><span class="lv">N° {num(shown)}</span><Types species={shown} /></p>
          <small>{known[shown] === 2 ? 'Attrapé' : 'Vu, pas encore attrapé'}</small><small>{dex.species.get(shown).heightm} m, {dex.species.get(shown).weightkg} kg</small></div></header>
        <h3>Où le trouver</h3>{habitats(shown).length ? <ul class="habitats">{habitats(shown).map((h, i) => <Conditions key={i} h={h} species={shown} badges={badges.length} />)}</ul> : <p>Introuvable à l’état sauvage : il s’obtient par évolution, en cadeau ou par échange.</p>}</article>
        : <p class="empty"><Icon name="dex" size={40} />Choisis un Pokémon déjà rencontré pour savoir où, quand et avec quelles chances il apparaît.</p>}</div></>;
}
