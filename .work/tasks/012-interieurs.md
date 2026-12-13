# 012 Intérieurs, première arène, souterrain
Statut : première version faite, retour de Florian attendu | Modèle : opus | Dépend de : 003, 004, 007

## Où modifier
- Centre et Boutique : `node tools/interiors.ts` (pièces de Platine). Portes : `interior` et `entry` dans `content/props.json`.
- Arène : dessin en texte dans `tools/arene-cristallin.ts`, puis relancer ce script. Règles des rochers et du vent : `src/world/puzzle.ts`.
- Dresseurs, répliques, équipes par paliers : `content/trainers.json` (`cristallin*`).
- Souterrain : `tools/atomia/souterrain.ts` (après `generate.ts`). Entrées : `tools/atomia/entrees.ts` (bouches de grotte dans un relief, station des eaux en ville, sorties éclairées dessous).
- Nouvelle arène : créer `arene-<ville>.json`, l'ajouter à `src/game/places.ts`, ajouter ses salles au test `places.test.ts`.

## Reste
- Champion à dessiner et à nommer (`char: template`, nom « ??? »). Idem sbire de la Team Atomic.
- Étage du Centre (arènes : tâche 023, maisons : tâche 025), QG Team Atomic derrière l'antichambre.
- Sub-Atoma : vraie ville (Centre, quêtes).
- Équilibrage des équipes non joué de bout en bout.

## Réveil après une défaite (12/12/2026)
Entrer dans un Centre (`wake` dans `centre.json`) en fait le lieu de réveil. Après un K.O. total, le joueur s'y réveille et l'infirmière lui parle. Sans Centre visité : le plus proche (`refuge` dans `places.ts`).
