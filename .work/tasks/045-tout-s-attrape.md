# 045 Tout s'attrape : refuges des starters, nouveaux biomes
Statut : **faite** le 19/12/2026, à jouer par Florian | Modèle : opus

## Demande
« Je veux que tous les pokemons non légendaire soient obtenable. Même les starters, qu'on puisse les retrouver dans des zones spécifiques pas faciles d'accès. Utilise un max les conditions jour nuit saison météo pour une grosse diversité, tout en gardant la logique des biomes. Ajoute des biomes si nécessaire. »

## Fait
- `content/encounters.json` refait : 1592 apparitions, dont 769 liées à l'heure, la saison ou la météo. Toute espèce non légendaire se trouve sauvage ou s'obtient en faisant évoluer un sauvage (156 manquaient).
- Quatre biomes, sans rien réimporter : textures d'un biome du pack reteintées à l'ouverture (`src/world/teintes.ts`), arbres dessinés par le jeu (`src/world/flore.ts`).

| Lieu | Biome | Accès | Starters |
|---|---|---|---|
| Bambouseraie des Brumes, au-dessus de Covalence | bambous | à pied, première moitié | |
| Savane Dorée, au nord | savane | à pied, 4 Badges | |
| Île des Lianes, au-delà du courant du sud-est | jungle | Surf, 4 Badges | Plante |
| Mangrove du Couchant, sur son plateau à l'ouest | mangrove | CS Cascade | Eau |
| Forge du Volcan, agrandie, avec de l'herbe brûlée | volcan | surf sur la lave, 4 Badges | Feu |
| Eaux glacées (surf) et fonds glacés (Plongée) | neige, glaces | Surf | Tiplouf |

  Gobou se trouve aussi dans les fonds vaseux (Plongée, après la Cascade).
- Chaque starter des trois grands refuges a sa saison, plus une heure ou une météo. Il y a un starter Plante, un Feu et un Eau à chaque saison.
- 7 dresseurs, 4 PNJ, objets, musiques et météo propres aux nouveaux lieux (`tools/atomia/refuges.ts`, à ne lancer qu'une fois ; carte d'avant dans `packs/copies/`).
- Un sauvage sur trois environ garde sa première forme (`YOUNG` dans `wild.ts`) : avant, les formes de base disparaissaient avec les Badges.
- La nuit compte sous la mer, jamais sous terre. Les saisons comptent partout.
- Pokédex, guide public et éditeur (Apparitions, Carte) connaissent les conditions et les nouveaux biomes.

## Vérifié
- `test/refuges.test.ts` : obtention de chaque espèce en essayant vraiment chaque évolution (objets en vente, échange au Câble Link, attaques, amitié, lieux) ; aucune apparition impossible ou en double ; du choix partout à tout moment ; accès des refuges ; saisons des starters.
- `test/e2e/refuges.ts` : cascade fermée puis remontée au clavier, débarquement, combat dans les cinq lieux. Vues de jour et de nuit relues.

## À voir
- Équilibre des taux, niveaux des dresseurs : jamais joués par un humain.
- Les tables `souterrain` (surf et pêche) ne servent à rien pour l'instant : aucune mare n'est dessinée dans ce biome.
- Les tests dans Edge en rendu logiciel font parfois planter l'onglet après une minute de combat à 3 images/s. Même chose avant cette tâche ; pas vu avec la carte graphique (3 passages).
