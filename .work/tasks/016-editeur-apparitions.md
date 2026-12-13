# 016 Éditeur des taux d'apparition
Statut : **faite** | Modèle : opus

Demande de Florian : régler le taux d'apparition de chaque espèce à chaque endroit.

## Fait
Onglet Apparitions de `/editeur.html` (`src/editor/spawns.tsx`). `content/encounters.json` : une table par biome, et une table par lieu qui la remplace. Par espèce : taux, moment, saisons, météo. Chances réelles affichées pour l'heure, la saison et la météo choisies.

Depuis 018 : sélecteur Hautes herbes / Surface / Pêche, avec la canne requise.
