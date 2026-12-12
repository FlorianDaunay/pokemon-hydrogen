# 003 Pack de graphismes
Statut : en cours | Modèle : sonnet pour les extracteurs, opus pour l'index des suiveurs | Dépend de : 001

Compléter `tools/rom/build-pack.ts` : sprites de combat des 649 Pokémon (face, dos, shiny, femelles), suiveurs, personnages, icônes, tous les bâtiments. Regrouper dans un seul fichier importable dans le navigateur (décision 7).

## Validation
Rapport listant chaque Pokémon et les images manquantes. Planches de contrôle relues à l'oeil.

## Journal
- 12/12 : `npm run pack` produit 9,2 Mio : 649 Pokémon (face, dos, shiny, femelles) sans manquant, 590 bâtiments, personnages, 566 planches de suiveurs, noms français.
- 12/12 : table des suiveurs (493 espèces et femelles), décors et socles de combat, `content/species.json`.

## Reste
- Portes du Centre Pokémon, de la Boutique et de l'Arène : modèles animés, affichées en gris.
- Icônes d'équipe.
