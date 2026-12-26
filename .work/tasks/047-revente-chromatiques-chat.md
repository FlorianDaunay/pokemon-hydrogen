# 047 Comptoir du Masque, chromatiques, chat et annonces
Statut : **faite** le 26/12/2026, avis de Florian attendu | Modèle : opus

## Demande
« Pour l'acheteur de Pokémon de la Team Atomic, un meilleur menu, pour voir la boîte et les stats du Pokémon. Revois les prix : un légendaire, un shiny… devrait valoir énormément plus. Les shiny ont-ils été inclus ? Je n'en ai pas vu : un meilleur taux pour les Pokémon visibles sur la map. Après la Ligue, un Charme Chroma qui divise par 2 la rareté. »
Puis : « un petit chat, et un message global quand un joueur a réussi quelque chose d'important (arène, légendaire capturé, Ligue…) sans spoil. »

## Fait
- **Comptoir du Masque** (`src/ui/market.tsx`) : équipe et boîte en grille avec le prix sous chaque icône, tri (les plus chers, niveau, Pokédex), fiche (statistiques, IV, nature, talent, attaques, objet tenu qui revient), devis détaillé ligne par ligne, vente en deux clics (« Non » en premier). Plusieurs ventes d’affilée, puis « Quitter » : le Masque fait le compte. Sans écran (tests), l’ancienne liste reste.
- **Prix** (`appraise` dans `src/game/atomic.ts`, réglages dans `content/atomic.json`) : voir décision 108. Exemple : Raikou chromatique N. 40 ≈ 2,6 M ₽, Rattata chromatique ≈ 25 000 ₽.
- **Chromatiques** : ils existaient déjà (1 sur 4 096, étincelles sur la carte, ★ partout), mais trop rares pour en voir. Décision 109, `src/game/shiny.ts`.
- **Charme Chroma** (`shinycharm`, objet clé, icône du Morceau d’Étoile) donné par Marya (`content/interieurs/ligue.json`).
- **Chat** (`src/ui/chat.tsx`) : en bas au milieu (en haut sur écran tactile), les dernières lignes s’effacent après 10 s ; T ou la bulle ouvre l’historique et la saisie. Échap ferme.
- **Annonces** (`src/net/news.ts`) : décision 110. Nouveau canal `news` dans `src/net/mesh.ts`, messages vérifiés à la réception. Petit jingle chez les autres.

## Vérifié
- `test/atomic.test.ts` : prix des légendaires, fabuleux, chromatiques, IV ; points de confiance ; Charme Chroma donné une fois, y compris aux anciens Maîtres.
- `test/news.test.ts` : exploits repérés une fois, textes sans nom d’arène ni d’espèce, messages reçus nettoyés.
- `test/e2e/atomic.ts` : comptoir ouvert, devis d’un Raikou chromatique, vente confirmée.
- `test/e2e/chat.ts` (nouveau) : deux navigateurs, message tapé avec T (le joueur ne bouge pas), badge annoncé, réponse par la bulle.

## Pas encore fait
- Pas de touche réglable ni de bouton manette pour le chat (T fixe).
- Coupes gagnées et rangs de la Team non annoncés.

## Vente par lot (26/12/2026)
« Pouvoir en sélectionner plusieurs d'un coup, et voir le total avant de confirmer. » Bouton « Choisir plusieurs » (ou Ctrl/Maj + clic, ou « Ajouter au lot » dans la fiche) : coche sur les icônes, cadre « Lot : n Pokémon » avec le total, « Vendre le lot » puis confirmation qui nomme chacun. Le lot ne peut jamais prendre tous les Pokémon en forme de l'équipe ; chacun est revérifié au moment de partir. `test/e2e/atomic.ts` vend un lot de deux et compare le total affiché.

## Objets tenus à la revente (26/12/2026)
Ils revenaient déjà dans le sac ; le comptoir le dit maintenant : icône de l'objet sur la case, rappel à la confirmation (seul ou en lot) et après la vente. Test dans `test/atomic.test.ts`.

## Chat en combat (26/12/2026)
Le chat et les annonces passent devant l'écran de combat, en haut à droite ; T marche aussi en combat. `test/e2e/chat.ts` le vérifie.

## Escaliers (26/12/2026)
« Certains escaliers sont mal placés. »
- 14 escaliers de la région ne reliaient pas deux niveaux voisins : 9 posés un niveau trop haut, 2 décalés d’une case dans la neige (Sanctuaire Gelé, à plat sur le plateau), 1 qui montait à l’envers et 1 bout de volée contre la falaise (Dorsale), 1 palier sur un arbre (marais), 1 palier du haut au niveau du bas (jungle). Les 2 qui sortent du lac de l’automne restent : c’est voulu.
- Volées de 3 cases et plus (54) : les cases du milieu prennent le milieu de la texture, plus de bordure au milieu de la volée. Une volée d’une case prend la texture entière.
- `test/stairs.test.ts` : chaque escalier, sur toutes les maps, a son bas au même niveau et son haut un niveau au-dessus.
