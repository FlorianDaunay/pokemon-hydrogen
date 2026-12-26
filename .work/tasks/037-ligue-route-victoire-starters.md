# 037 Ligue grandiose, allées impaires, Route Victoire, starters, animations, Câble Link
Statut : **faite en première version**, à jouer par Florian
Modèle : opus
Dépend de : 033, 027

## Objectif (demande de Florian du 15/12/2026)
1. Intérieur de la Ligue grandiose (plus de portes métalliques ni de vieux escaliers).
2. Allées impaires : 1 ou 3 cases devant une porte, statues symétriques, intérieur comme extérieur.
3. PNJ des intérieurs replacés : celui qui ouvre la porte se tient à côté, personne dans l'axe de l'entrée.
4. Route Victoire costaude, décor stylé, Topdresseurs à thème.
5. Starters : questions moins évidentes, choix cachés jusqu'à la fin, pool de 27.
6. Animations d'attaques, cris, capture, écran après capture et surnom (starter compris).
7. Câble Link : échange simulé, objet tenu compris.

## Fichiers
- `tools/atomia/allees.ts` (allées recentrées, escaliers et chemins de 2 élargis à 3), `tools/atomia/victoire.ts` (Route Victoire, refuse de tourner deux fois).
- `content/interieurs/ligue.json`, `content/furniture.json` (portail, escalier d'honneur, braseros, piliers, objets lumineux), `src/world/tiles.ts` (sols et murs des six salles, grille dorée).
- `src/game/rooms.ts` : portail `P` dans le mur du fond, meubles lumineux dans les salles sombres (`dark`), plusieurs ascenseurs.
- `content/trainers.json` (8 Topdresseurs `victoire-*`), `content/encounters.json` (« Route Victoire », niv. 48-54).
- Commit précédent (d295083) : Câble Link, starters, cris, bruitages, animations, capture, surnoms.

## Spécification
- Ligue : hall de marbre blanc et or, tapis rouge sur l'axe, porte dorée entre deux braseros, hôtesse et huissier de chaque côté. Salles du Conseil sombres, chacune à son thème (basalte et monolithes, circuits et bobines, crypte et flammes vertes, temple et lanternes), portail doré au fond, escalier d'honneur au sol pour redescendre. Salle du Maître : ciel étoilé, vitraux, cristaux.
- Route Victoire : massif au sud de l'île de la Ligue. Pont suspendu depuis la Dorsale, montée en spirale par des sentiers, 8 Topdresseurs (pluie, soleil, sable, grêle, vitesse, distorsion, fées, gardien du sanctuaire), sanctuaire au sommet, grand escalier puis Pont des Champions vers l'esplanade de la Ligue. Pas de raccourci : vérifié par le script.
- Starters (27) : Bulbizarre, Germignon, Arcko, Tortipouss, Vipélierre, Salamèche, Héricendre, Poussifeu, Ouisticram, Gruikui, Carapuce, Kaiminus, Gobou, Tiplouf, Moustillon, Pikachu, Évoli, Riolu, Caninos, Goupix, Tarsal, Fantominus, Zorua, Lixy, Goinfrex, Stalgamin, Osselait.

## Critères
- `npm test` 170/170, `npm run typecheck` sans erreur.
- `test/e2e/legends.ts` (Ligue entière au clavier, adapté au nouveau plan), `battle.ts`, `phone.ts`, `rooms.ts` : OK le 15/12/2026.

## Journal
- 15/12 : 37 allées recentrées, 16 escaliers élargis. Restent 78 escaliers de 2 cases (taillés dans des tranchées, les élargir crée des pièges) et les doubles portes (boutique, musée) avec une allée de 4.
- 15/12 : Route Victoire : massif de 3 441 cases, chemin de 992. Parcourue en vues, pas jouée à pied de bout en bout.
- 15/12 : quatre PNJ sortis de l'axe de la porte (colocation, marin, maison aux volets clos, musée). Le maître du dojo reste face à l'entrée, exprès.

## Ascenseur (26/12/2026)
« Une fois la Ligue finie, il ne faut pas pouvoir revenir à la boss directement. » L’ascenseur du hall ne monte à la salle de Marya qu’après l’avoir battue dans le défi en cours (`serie.ligue.5`) : il sert à redescendre. Avant, il suffisait d’avoir vaincu la Ligue une fois. Contrôlé par `test/places.test.ts`.
