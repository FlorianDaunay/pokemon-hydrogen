/** Editeur local : `npm run dev`, puis /editeur.html. Absent du site publie. */
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { loadNames } from '../ui/names.ts';
import { Pack } from '../world/assets.ts';
import { unsaved } from './kit.tsx';
import { ChampionEditor } from './champions.tsx';
import { MapEditor } from './maps.tsx';
import { MusicEditor } from './music.tsx';
import { People } from './people.tsx';
import { QuestEditor } from './quests.tsx';
import { SaveEditor } from './saves.tsx';
import { Spawns } from './spawns.tsx';
import { Teams } from './teams.tsx';

const TABS = { carte: 'Carte', equipes: 'Équipes', champions: 'Champions', personnages: 'Personnages', apparitions: 'Apparitions', quetes: 'Quêtes', musique: 'Musique', partie: 'Partie' };
type Tab = keyof typeof TABS;
const asked = location.hash.slice(1);

async function open(): Promise<Pack> {
  const r = await fetch('/__pack');
  if (!r.ok) throw new Error('Graphismes absents : lancer d’abord « npm run pack ».');
  const pack = await Pack.from(await r.arrayBuffer());
  loadNames(pack);
  return pack;
}

function Editor() {
  const [pack, setPack] = useState<Pack>(), [error, setError] = useState(''), [tab, setTab] = useState<Tab>(asked in TABS ? asked as Tab : 'carte');
  useEffect(() => { open().then(setPack, e => setError(String(e.message))); }, []);
  if (!pack) return <p class={error ? 'error' : ''}>{error || 'Chargement...'}</p>;
  const go = (t: Tab) => {
    if (t === tab || (unsaved.size && !confirm('Des modifications ne sont pas enregistrées. Changer d’onglet les perdrait. Continuer ?'))) return;
    unsaved.clear();
    history.replaceState(null, '', `#${t}`);
    setTab(t);
  };
  return <div class="editor"><header><h1>Éditeur Hydrogen</h1><div class="tabs">{(Object.keys(TABS) as Tab[]).map(t => <button key={t} aria-pressed={tab === t} onClick={() => go(t)}>{TABS[t]}</button>)}</div><a href="/" target="hydrogen">Ouvrir le jeu</a></header>
    {tab === 'carte' ? <MapEditor pack={pack} /> : tab === 'equipes' ? <Teams pack={pack} /> : tab === 'champions' ? <ChampionEditor pack={pack} /> : tab === 'personnages' ? <People pack={pack} /> : tab === 'apparitions' ? <Spawns pack={pack} /> : tab === 'quetes' ? <QuestEditor /> : tab === 'musique' ? <MusicEditor pack={pack} /> : <SaveEditor pack={pack} />}</div>;
}
render(<Editor />, document.getElementById('app')!);
