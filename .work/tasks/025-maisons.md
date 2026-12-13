# 025 Maisons et immeubles
Statut : première version faite, à jouer par Florian | Modèle : opus | Dépend de : 010, 012

39 bâtiments ouverts, 84 pièces : 96 habitants, 29 combats que l'on peut refuser, 23 objets au sol, 14 cadeaux, 16 objets cachés dans des meubles, 2 quêtes (« Le cahier d'Isotopia », « Pikachu a découché »).

## Où modifier
- **Contenu** : `content/interieurs/<ville>.json`, un plan en lettres par étage. `=` mur, `.` et `,` les deux sols, `E` sortie, `1` à `9` les entrées de `people` dans l'ordre. Les autres lettres sont les meubles de `content/furniture.json` ; un meuble de 2 cases s'écrit avec deux fois sa lettre. `keys` ajoute des lettres propres à l'étage. `looks` : ce qu'on lit en examinant un meuble.
- `people` : `say` ; `pokemon` pour un Pokémon ; `duel` + `ask` + `no` (combat proposé) ; `find` (objet au sol) ; `gift` + `after` (cadeau unique) ; `script` libre.
- **Étages** : `"0"`, `"1"`, `"-1"`... Escaliers `U` (monte) et `W` (descend) entre étages voisins ; ascenseur `A` entre tous les étages qui en ont un, numéros libres (la Tour a 0, 12, 18 et 30). `needs` et `refuse` ferment un étage.
- **Portes** : nom du bâtiment dans `tools/atomia/portes.ts` (à relancer), colonne de la porte (`entry`) et porte ajoutée (`door`) dans `content/props.json`.
- Sols et murs dessinés : `piece-*` et `mur-*` dans `src/world/tiles.ts`. Lecture des plans : `src/game/rooms.ts`. Rendu : `chamber` dans `src/world/terrain.ts`.
- Dresseurs : `content/trainers.json`, en fin de fichier.

## Histoire posée ici (cohérente avec 010)
- La boss a grandi aux Cimes d'Aurore (« La maison aux volets clos »). Hiver des grands froids, trois semaines sans chauffage, un petit frère de quatre ans. Rien n'est dit, tout se lit sur les meubles. Son nom n'apparaît jamais.
- La Tour Atomique est la façade publique de la Team : « Atomic Énergie, votre chaleur, notre métier ». Le 30e étage s'ouvre après la quête « Fission ».
- Isotopia : les habitants ont rendormi la lumière et accepté le froid. La boss a lu l'inscription, jamais la dernière page.

## Vérifié
- `npm test` : chaque porte, escalier, étage, habitant, objet et meuble parlant est atteignable ; personne derrière un meuble haut ; quêtes finissables ; textures présentes.
- `test/e2e/houses.ts` : au clavier, porte, escalier, objet, fouille, combat refusé puis accepté, ascenseur, étage fermé, reprise à l'étage, quête de la peluche.
- `test/e2e/rooms.ts <dossier> [début du nom] [tel]` : photo de chaque pièce. Les 84 ont été relues à l'écran une fois.

## Reste
- Ton, difficulté des 29 combats et valeur des objets : jamais joués par un humain.
- L'éditeur de carte ne sait pas modifier ces pièces : on édite le JSON, le jeu se recharge.
- Étage des Centres.
