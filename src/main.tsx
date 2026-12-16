import { render } from 'preact';
import { Store } from './save/store.ts';
import { App } from './ui/app.tsx';
import { install } from './input/controls.ts';

// Avant tout autre ecouteur : les touches changees sont traduites ici.
install();

const root = document.getElementById('app')!;
const message = (text: string) => render(<main class="title"><h1><small>Pokémon</small>Hydrogen</h1><p>{text}</p></main>, root);

// L'editeur vient d'enregistrer : on recharge, et la partie reprend au meme endroit.
import.meta.hot?.on('hydrogen:contenu', () => {
  const p = (window as unknown as { game?: { save: { pos: { map: string; x: number; y: number } } } }).game?.save.pos, u = new URL(location.href);
  if (p) u.searchParams.set('ici', `${p.map},${p.x},${p.y}`);
  history.replaceState(null, '', u);
  location.reload();
});

async function run(): Promise<void> {
  // Demande au navigateur de ne jamais effacer les sauvegardes pour gagner de la place.
  void navigator.storage?.persist?.();
  const store = await Store.open();
  render(null, root);
  render(<App store={store} />, root);
  await new Promise(() => {}); // garde le verrou tant que l'onglet est ouvert
}

const failed = (e: unknown) => message(`Impossible d'ouvrir les sauvegardes de ce navigateur (${(e as Error).message}). La navigation privée stricte peut les bloquer.`);

// Un seul onglet actif : deux onglets ecraseraient mutuellement leur progression.
navigator.locks.request('hydrogen', { ifAvailable: true }, async lock => {
  if (lock) return run();
  message('Le jeu est déjà ouvert dans un autre onglet. Ferme-le et la partie reprendra ici.');
  void navigator.locks.request('hydrogen', run).catch(failed);
}).catch(failed);
