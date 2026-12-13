/** Nomme les maisons et immeubles d'Atomia pour leur ouvrir une porte (content/interieurs/). Ne change rien d'autre ; peut etre relance. */
import fs from 'node:fs';

const FILE = 'content/maps/atomia.json';
export const DOORS: Record<string, [number, number]> = {
  'hydrogene-enfance': [310, 250], 'hydrogene-jardin': [315, 238], 'hydrogene-famille': [329, 246],
  'atome-sud-villa': [376, 269], 'atome-sud-tour': [354, 272], 'atome-sud-residence': [349, 271],
  'alluvial-marin': [275, 286], 'alluvial-filets': [283, 285],
  'cristallin-forge': [199, 263], 'cristallin-planeur': [176, 269],
  'covalence-jumelles': [179, 170], 'covalence-pension': [184, 169], 'covalence-potier': [201, 170],
  'salins-pilotis': [89, 175], 'gorges-fouilles': [422, 275],
  'metropole-villa': [298, 187], 'metropole-musee': [297, 153], 'metropole-television': [304, 152], 'metropole-atomique': [318, 154], 'metropole-bleu': [330, 156], 'metropole-gratte-ciel': [337, 154],
  'metropole-hotel': [300, 169], 'metropole-magasin': [322, 168], 'metropole-vert': [328, 168], 'metropole-solaire': [338, 169], 'metropole-beige': [307, 180], 'metropole-ecole': [304, 192], 'metropole-stade': [319, 187], 'metropole-brun': [338, 192], 'metropole-tour': [338, 180],
  'valence-etudiants': [399, 152], 'valence-manoir': [409, 144], 'valence-inventeur': [427, 150],
  'calcaires-dojo': [512, 179], 'calcaires-verger': [522, 167], 'alcalins-thermes': [448, 99], 'metallique-mineurs': [326, 84], 'aurore-enfance': [166, 103], 'dorsale-observatoire': [334, 134],
};

const text = fs.readFileSync(FILE, 'utf8'), map = JSON.parse(text) as { props: { x: number; y: number; id?: string }[] };
let n = 0;
for (const [id, [x, y]] of Object.entries(DOORS)) {
  const here = map.props.filter(p => p.x === x && p.y === y), p = here.find(q => q.id === id) ?? here.find(q => !q.id);
  if (!p) { console.error(`${id} : pas de bâtiment libre en ${x},${y}`); process.exitCode = 1; continue; }
  if (p.id !== id) { p.id = id; n++; }
}
if (!process.exitCode && n) fs.writeFileSync(FILE, JSON.stringify(map, null, 1) + (text.endsWith('\n') ? '\n' : ''));
console.log(`${n} portes nommées`);
