# 014 Pokémon sauvages visibles
Statut : **faite** | Modèle : opus

Demande de Florian : certains sauvages se promènent autour de leur point d'apparition, bougent de temps en temps, débordent un peu des hautes herbes (jamais sur un chemin ni un obstacle). Contact, dans un sens ou dans l'autre = combat. Chromatiques visibles, avec un effet brillant discret.

## Fait
`src/world/roam.ts` (règles, testées), affichage dans `game.ts`. 7 au maximum, 4 cases autour du point d'apparition, 2 cases hors des herbes. Propres à chaque joueur. Les rencontres au hasard dans les herbes restent. Suiveurs 494 à 649 fabriqués depuis les sprites de combat de Blanche. Test : `test/e2e/wild.ts`.

Depuis 018 : 12 sauvages au plus, créés en priorité devant le joueur, ceux laissés derrière disparaissent. Chacun reste dans son élément (herbe ou eau).

Repousse épuisé : le jeu propose d'en reprendre un, le dernier utilisé d'abord (`worn` dans `game.ts`).

Repousse et sauvages visibles : les plus faibles ne viennent plus au contact, mais marcher sur l'un d'eux lance toujours le combat (avant, il disparaissait).

## Plateaux inaccessibles (26/12/2026)
« Aucun moyen d'atteindre le Carchacrok là. » Les sauvages visibles apparaissaient sur n'importe quelle herbe haute autour de l'écran, y compris sur un plateau entouré de falaises. Ils n'apparaissent plus que sur une case que le joueur peut atteindre depuis là où il est, à pied, en sautant ou à la nage (`reachableNear` dans `src/world/roam.ts`, calculé dans un cadre autour du joueur et refait tous les 6 pas : la carte entière prend 0,6 s). `test/climate.test.ts` : 300 apparitions sur la région, aucune hors de portée.
