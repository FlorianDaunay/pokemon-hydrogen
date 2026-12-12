# 007 Carte de la région
Statut : faite en première version, en attente du retour de Florian | Modèle : opus | Dépend de : croquis

Région d'Atomia, 640 x 352 cases, d'après `.work/refs/croquis-atomia.jpg`.

- **Modifier la région** : `tools/atomia/plan.ts` (positions en pixels du croquis), puis `node tools/atomia/generate.ts`. Ce script écrase `content/maps/atomia.json` : ne plus le lancer une fois que l'éditeur (008) aura servi à peaufiner la map.
- **Relire** : `npm run dev`, bouton Carte, clic pour se téléporter (développement seulement). Captures de tous les lieux : `node test/e2e/tour.ts <dossier>`.

## Écarts voulus avec le croquis
- La Dorsale, chaîne continue d'une côte à l'autre, sépare les deux parties. Trois cols gardés (4 badges) : Nord, Est, Sud. Chacun suffit pour atteindre toute la partie 2.
- Arène 4 (Gorges) déplacée côté partie 1 et arène 8 (Aurore) côté partie 2, comme le veut leur numéro.
- La Ligue est gardée par un poste à 8 badges.

## Contrôles automatiques (générateur et `npm test`)
Depuis chaque départ : 4 arènes sans badge, 8 avec 4 badges, Ligue avec 8.

## Pas encore placé
QG Team Atomic (l'île du cratère existe, sans accès), phare, pont métallique, ruines, îles du sud-ouest, château de la Ligue, panneaux, dresseurs.
