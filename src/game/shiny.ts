/** Chances de croiser un chromatique (content/chromatiques.json). */
import data from '../../content/chromatiques.json';
import type { Save } from './types.ts';

/** `cache` et `visible` : un sur combien. Le charme multiplie la chance. */
export const SHINY = data as { cache: number; visible: number; charme: number; objet: string };

/** Les sauvages qu'on voit marcher sur la carte brillent plus souvent que ceux des hautes herbes, de l'eau ou de la peche. */
export const shinyChance = (s: Save, visible: boolean): number => (s.bag[SHINY.objet] > 0 ? SHINY.charme : 1) / (visible ? SHINY.visible : SHINY.cache);
