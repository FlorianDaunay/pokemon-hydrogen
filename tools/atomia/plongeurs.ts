/**
 * Fonds marins : plus de passants en tenue de ville. Des plongeurs en combinaison, masque et bouteille,
 * et des nageurs portés par leur Pokémon, comme le joueur. `node tools/atomia/plongeurs.ts [--essai]`, une seule fois.
 */
import { Carver, type Pt } from './carve.ts';

const c = new Carver('fonds');
if (c.map.npcs.some(n => n.ride)) { console.error('Les plongeurs sont déjà là.'); process.exit(1); }

// --- Tenues : chaque personnage des fonds devient plongeur ---
const DIVERS: Record<string, { char: string; ride?: string }> = {
  'plongeuse-recif': { char: 'plongeuse' },
  'plongeur-siphon': { char: 'plongeur' },
  'cite-archeologue': { char: 'archeologue-plongee' },
  'cite-neptune': { char: 'plongeur', ride: 'sharpedo' },
  'cite-corine': { char: 'plongeuse', ride: 'mantine' },
  'abysses-nautile': { char: 'plongeur-abysses', ride: 'wailmer' },
};
for (const n of c.map.npcs) if (DIVERS[n.id]) Object.assign(n, DIVERS[n.id]);
const left = c.map.npcs.filter(n => !n.id.startsWith('objet-') && !DIVERS[n.id] && !n.id.startsWith('legende'));
if (left.length) console.log(`Restent en tenue d'origine : ${left.map(n => `${n.id} (${n.char})`).join(', ')}`);

// --- Nageurs sur leur Pokemon, un par grande salle ---
const at = (name: string): Pt => { const p = c.map.places!.find(q => q.name === name); if (!p) throw new Error(`Lieu inconnu : ${name}`); return [p.x, p.y]; };
const spot = (name: string, dx: number, dy: number): Pt => {
  const [x, y] = at(name), p = c.nearest(x + dx, y + dy, (a, b) => !c.npcAt(a, b, 3) && !c.propAt(a, b, 1) && !c.covered(a, b) && c.map.dives!.every(d => Math.abs(d.x - a) > 3 || Math.abs(d.y - b) > 3), 12);
  if (!p) throw new Error(`${name} : pas de place`);
  return p;
};
const rider = (id: string, char: string, ride: string, place: string, dx: number, dy: number, dir: 'up' | 'down' | 'left' | 'right', ...say: string[]) => {
  const [x, y] = spot(place, dx, dy);
  c.npc({ id, char, ride, x, y, dir, cry: ride, script: say.map(t => ({ say: t })) });
};
rider('nageuse-lokhlass', 'plongeuse', 'lapras', 'Récif des Îles', -6, 2, 'right',
  'Lokhlass me porte depuis que j’ai six ans. Sous l’eau, il chante, et les Poissirène viennent écouter.',
  'Si ton Pokémon fatigue, remonte par une tache de lumière. On ne force jamais une monture.');
rider('nageur-milobellus', 'plongeur', 'milotic', 'Fond du Lac Central', 4, -2, 'left',
  'Le lac est plus profond qu’il n’en a l’air. Milobellus connaît tous les passages.',
  'La Rivière engloutie descend jusqu’à la baie. Suis le sable, il ne ment pas.');
rider('nageur-demanta', 'plongeur-abysses', 'mantine', 'Fumeurs de l’Est', -5, 3, 'right',
  'Près des fumeurs, l’eau est chaude. Démanta adore planer au-dessus des cheminées.',
  'Ne touche pas les roches noires : elles brûlent, même ici.');
rider('nageuse-wailmer', 'plongeuse', 'wailmer', 'Dorsale engloutie', 6, 1, 'left',
  'La Dorsale continue sous la mer, tu savais ? Ici, ce sont les sommets d’une montagne noyée.',
  'Wailmer gonfle quand il a peur. Alors je lui parle tout bas.');
rider('nageur-kingdra', 'plongeur', 'kingdra', 'Abysses du Nord', -8, -3, 'down',
  'Les Abysses... Il paraît qu’un temple dort plus loin, au bout d’un boyau.',
  'Hyporoi n’aime pas y aller. Il se retourne sans arrêt, comme si quelqu’un nous suivait.');

c.save('Plongeurs et nageurs installés.');
