/**
 * Salons du multijoueur : un code court a se dire de vive voix, garde par le navigateur.
 * Un lien `#salon=...` (ou `?salon=...`) reste accepte, et devient le salon garde.
 */

/** Salon de ceux qui n'ont pas de code : tout le monde s'y voit. */
export const PUBLIC = 'hydrogen';
/** Sans I, O ni chiffres : rien a confondre en le lisant ou en le dictant. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const STORE = 'hydrogen.salon';

/** Nouveau code de 5 lettres. */
export function newCode(random: () => number = Math.random): string {
  return Array.from({ length: 5 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join('');
}

/** Code tape par un joueur : majuscules, sans espaces ni ponctuation. Vide s'il est trop court. */
export function cleanCode(typed: string): string {
  const code = typed.normalize('NFD').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  return code.length >= 4 ? code : '';
}

/** Salon donne par l'adresse de la page, ou vide. */
export function linkRoom(hash: string, search: string): string {
  return (new URLSearchParams(hash.slice(1)).get('salon') || new URLSearchParams(search).get('salon') || '').trim().slice(0, 60);
}

/** Salon au chargement : celui du lien, sinon le dernier utilise, sinon le salon commun. */
export function startRoom(): string {
  const link = linkRoom(location.hash, location.search);
  if (link) { remember(link); return link; }
  try { return localStorage.getItem(STORE) || PUBLIC; } catch { return PUBLIC; }
}

export function remember(room: string): void {
  try { if (room === PUBLIC) localStorage.removeItem(STORE); else localStorage.setItem(STORE, room); } catch { /* stockage refuse : le salon vaut pour la session */ }
}

/** Salon choisi dans le jeu : il est garde, et l'adresse ne garde plus l'ancien lien, qui primerait au rechargement. */
export function choose(room: string): void {
  remember(room);
  const params = new URLSearchParams(location.search);
  params.delete('salon');
  const search = params.size ? `?${params}` : '';
  history.replaceState(null, '', `${location.pathname}${search}`);
}
