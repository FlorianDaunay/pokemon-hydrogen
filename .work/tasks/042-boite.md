# 042 Boîte : vente depuis la boîte, rangement à la souris et au doigt
Statut : **faite** le 16/12/2026, avis de Florian attendu | Modèle : opus

## Demande
« Pour la vente de Pokémon, il faudrait avoir accès à la boîte, pas que l'équipe. Améliore l'UI boîte, qu'on puisse facilement bouger ce qu'il y a dedans + équipe. »

## Fait
- Team Atomic : `spare()` propose l'équipe (sans le dernier Pokémon en forme) et toute la boîte, sauf un Pokémon promis dans un échange en cours. Les listes de livraison et de revente précisent « boîte ».
- `src/game/storage.ts` : `moveMon` (réordonner dans un même côté, échanger avec un Pokémon de l'autre côté, poser sur une place libre), refus pour une équipe pleine, une équipe sans Pokémon en forme ou un Pokémon promis. `sortBox` : Pokédex, niveau ou nom.
- Onglet Boîte de l'équipe : rangée de l'équipe (6 places) au-dessus de la grille de la boîte, recherche et tri. Glisser-déposer à la souris (après 5 px) et au doigt (appui long de 0,28 s, vibration), double-clic pour passer de l'autre côté, bouton « Déplacer… » dans la fiche puis clic sur la destination.

## Vérifié
- `test/storage.test.ts`, cas de la boîte dans `test/atomic.test.ts`.
- `test/e2e/storage.ts` : glisser vers une place libre, sur un Pokémon (échange), double-clic, mode « Déplacer… », tri par niveau.
