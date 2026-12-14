# 027 Menu, parties, personnage, premier Pokémon
Statut : **faite**, avis de Florian attendu

- Écran titre : survol en direct de la région (`src/ui/flyover.tsx`, lieux dans `content/title.json`), aussi derrière le choix du lieu de départ. Pas de fichier vidéo : rien à ajouter au pack.
- Trois parties indépendantes (`src/save/store.ts`), sauvegarde version 3 avec migration testée.
- Personnage : protagonistes homme et femme des trois jeux, couleurs au choix (`src/world/outfit.ts`, `content/protagonists.json`).
- Premier Pokémon : trois questions classent un vivier de toutes les générations, et le jeu en propose trois de types différents. On peut en voir d'autres (`content/starters.json`).
- Personnages et Pokémon animés dans le menu, et respiration des Pokémon en combat.
