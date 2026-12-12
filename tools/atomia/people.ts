/** Habitants et dresseurs de la region. Chacun est pose sur la case libre la plus proche de `near`, dans la zone `area`, hors des chemins. */
import type { Npc } from '../../src/world/map.ts';
import type { Pt } from './plan.ts';

export interface Person extends Omit<Npc, 'x' | 'y'> { area: string; /** En pixels du croquis. */ near: Pt }

export const PEOPLE: Person[] = [
  { id: 'fille', char: 'pl5', area: 'Bourg Hydrogène', near: [677, 543], dir: 'down', script: [
    { if: { quest: 'reperage', step: 1 }, then: [
      { if: { flag: 'reperage.fin' }, then: [{ say: 'Merci encore, {joueur} !' }], else: [{ say: 'Tu les as vus tous les deux ? Merci {joueur}, voilà une Potion.' }, { give: 'potion' }, { set: 'reperage.fin' }] },
    ], else: [{ say: 'Salut {joueur} ! Tu peux aller voir mon frère à Port Alluvial et le randonneur du Quartier Atome-Sud ? Commence par qui tu veux.' }, { quest: 'reperage' }] },
  ] },
  { id: 'garcon', char: 'pl2', area: 'Port Alluvial', near: [588, 642], dir: 'down', script: [{ say: 'J’adore regarder les bateaux ! Dis à ma sœur que je rentre bientôt.' }, { set: 'reperage.port' }] },
  { id: 'randonneur', char: 'pl19', area: 'Quartier Atome-Sud', near: [770, 600], dir: 'down', script: [{ say: 'J’ai marché depuis les Gorges. On raconte que la Team Atomic prépare un sale coup...' }, { set: 'reperage.atome-sud' }] },
  { id: 'tom', char: 'pl2', area: 'Route 1', near: [705, 495], dir: 'down', trainer: 'route1-tom' },
];
