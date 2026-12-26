# 018 Surf, pêche, cascades, plongée
Statut : **faite** | Modèle : opus

Demandes de Florian : surf et pêche ; cascades de tailles variées, descendues dans le courant et remontées avec Cascade, sans point bloquant ; plongée, réseau sous-marin relié au souterrain ; seules les espèces d'eau sur l'eau ; gouttes et brins d'herbe sous les Pokémon et les joueurs.

## Progression
| Objet | Où | Condition |
|---|---|---|
| Canne | pêcheur de Port Alluvial (270,300) | aucune |
| CS Surf | navigatrice de Port Alluvial (290,305) | 1 badge |
| CS Cascade | Marina, grande île du sud-ouest (84,293) | la battre |
| Super Canne | ermite (63,257) | Surf |
| CS Plongée | îlot du Lac Central (273,158) | Cascade |
| Méga Canne | île volcanique du nord-est (566,78) | partie 2 |

- Monture : premier Pokémon de l'équipe qui peut apprendre Surf, sinon un Lokhlass prêté. L'état « sur l'eau » se déduit du terrain : format de sauvegarde inchangé.
- Savoir surfer, remonter ou plonger : avoir la CS, ou un Pokémon de l'équipe qui connaît l'attaque (`able` dans `src/game/bag.ts`). Retenu au départ sur l'eau (`flags['sait.*']`) pour ne jamais rester coincé.
- Courants à 4 et 8 badges : le surf ne contourne pas les cols.
- `fonds` : 10 salles, 9 points de plongée. Lac Central, Égouts et Baie reliés en partie 1 ; Sub-Atoma, Cratère et Nord en partie 2.

## Code
- Règles de déplacement : `World.move`, `reachable`, `currents`, `dives` (`src/world/map.ts`). Effets : `src/world/effects.ts`.
- Eaux d'Atomia : `tools/atomia/water.ts` (ajout unique, déjà appliqué) et `waters.ts`. Fonds : `tools/atomia/fonds.ts`.
- Tests : `test/water.test.ts` explore chaque case avec et sans Cascade à 0, 4 et 8 badges (aucune case sans retour, aucun col contourné). `test/e2e/water.ts` dans le navigateur.

## Reste
- Le pack a changé : redistribuer `hydrogen.pack`.

Passages sous l'eau et sous terre : au moins deux cases de large partout (test), coraux et rochers seulement au large. Florian avait été bloqué par un corail au nord du Siphon de Sub-Atoma.

## Pontons (26/12/2026)
« Ici, je ne devrais pas être sur mon Pokémon de surf, je suis sur le pont. » 121 cases de pont sur 127 sont au niveau de l'eau : en surfant vers elles, le jeu faisait passer « dessous », le joueur restait sur sa monture par-dessus le tablier. Désormais, un pont au niveau de l'eau est un ponton : on y monte en descendant de sa monture, et on en repart à la nage. Sous un pont d'au moins un niveau (celui de la rivière au nord des Gorges, 476-477,235), on passe toujours dessous : c'est la seule sortie de ce bras de rivière. `test/water.test.ts`.
