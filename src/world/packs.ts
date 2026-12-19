/**
 * Versions du pack de graphismes (content/pack.json). `minimum` : en dessous, le jeu ne demarre pas.
 * `proof` : fichier qui trahit la version d'un pack construit avant la numerotation (data/pack.json). Inutile a partir de la version 5.
 */
import packJson from '../../content/pack.json';

export interface PackVersion { version: number; date: string; adds: string; proof?: string }
/** `ancien` : injouable. `jouable` : il manque des choses. `complet` : a jour. `recent` : fait pour un jeu plus recent que cette page. */
export type PackLevel = 'ancien' | 'jouable' | 'complet' | 'recent';
export const VERSIONS: PackVersion[] = packJson.versions, MINIMUM = packJson.minimum, CURRENT = VERSIONS.at(-1)!.version;

/** Version d'un pack sans numero : la derniere dont il contient la preuve, sans trou. */
export function guess(has: (path: string) => boolean): number {
  let n = VERSIONS[0].version;
  for (const v of VERSIONS.slice(1)) { if (!v.proof || !has(v.proof)) break; n = v.version; }
  return n;
}
export const levelOf = (version: number): PackLevel => version < MINIMUM ? 'ancien' : version < CURRENT ? 'jouable' : version > CURRENT ? 'recent' : 'complet';
/** Ce qui manque a un pack de cette version. */
export const missing = (version: number): string[] => VERSIONS.filter(v => v.version > version).map(v => v.adds);
