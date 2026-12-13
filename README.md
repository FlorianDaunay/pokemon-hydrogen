# Pokémon Hydrogen

Fangame Pokémon multijoueur dans le navigateur, entre potes. Projet non officiel et sans but lucratif, sans lien avec Nintendo, Game Freak ou The Pokémon Company.

## Développer

1. `npm install`
2. Placer ses ROMs de Platine, SoulSilver et Blanche dans `roms/` (noms libres, `.nds` ou `.bin`).
3. `npm run pack` crée `packs/hydrogen.pack` (graphismes et noms français).
4. `npm run dev`

## Éditeur

Avec `npm run dev`, ouvrir `/editeur.html` : carte, équipes des dresseurs, taux d'apparition, et création d'une partie à importer. Les trois premiers onglets enregistrent directement dans `content/`. Les 30 versions précédentes de chaque fichier sont dans `packs/copies/`. Il n'est pas dans le site publié.

`npm test` et `npm run typecheck` vérifient le code. `roms/` et `packs/` ne sont jamais commités.

## Publier

Chaque envoi sur GitHub lance les tests et la construction. Un envoi sur `main` met ensuite le site en ligne : https://floriandaunay.github.io/pokemon-hydrogen/. Réglage à faire une seule fois : Settings > Pages > Source > GitHub Actions.

## Jouer

Ouvrir le site, choisir `hydrogen.pack` à la première visite, créer sa partie. Flèches ou ZQSD pour marcher, Maj pour courir, Entrée ou Espace pour parler, Échap pour le menu. Face à l'eau, la même touche permet de pêcher ou de surfer, et de plonger sur l'eau sombre.
