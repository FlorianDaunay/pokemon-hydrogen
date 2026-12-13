# 022 Revanches des champions
Statut : **faite** pour le seul champion existant | Modèle : opus

- `content/champions.json` : pour chaque champion, ses lieux (avec indice), ses répliques, ses récompenses, son as et sa réserve (8 à 14 Pokémon en comptant l'as). `hours` : durée entre deux déplacements (3 h réelles).
- `src/game/champions.ts` : lieu et équipe tirés selon l'heure. Un champion battu n'est qu'à un endroit à la fois, son arène comprise. Une victoire possible par période.
- Équipe de 3 à 6 selon les badges, l'as toujours en dernier et deux niveaux au-dessus. +1 niveau par victoire, jusqu'à +10. Stades d'évolution adaptés au niveau.
- Indices dans le panneau Quêtes. Drapeaux : `revanche.<id>` et `revanche.<id>.gains` (pas de changement de format de sauvegarde).
- Essais : `window.champions.turn = n` en développement. Tests : `test/champions.test.ts`, `test/e2e/rematch.ts`.

## Reste
- Une entrée par nouveau champion, quand ses types et son histoire seront choisis.
- Pas encore modifiable dans l'éditeur.
