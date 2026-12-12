# 015 Jour, nuit, saisons, météo
Statut : **faite** | Modèle : opus

Demande de Florian : 10 min de jour, 10 min de nuit, avec aube et crépuscule. Une saison = un jour. Météo et effets propres à chaque région.

## Fait
Réglages dans `content/climate.json`, calcul dans `src/world/climate.ts` depuis l'horloge (identique chez tous les joueurs), effets dans `src/world/sky.ts`. La météo agit en combat et sur les espèces présentes. Saison : un jour réel, change à minuit. Essais en développement : `window.climate.hour / season / weather`.
