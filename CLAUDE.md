# Pokémon Hydrogen

Fangame Pokémon web (TypeScript, Vite, Three.js, Preact), multijoueur P2P, pour un groupe de potes. Répondre en français.

- **Avant de travailler : lire `.work/STATE.md`**, puis la fiche de la tâche. Les choix déjà faits sont dans `.work/DECISIONS.md`.
- Mettre à jour la fiche et `STATE.md` à la fin de chaque tâche.
- `roms/` et `packs/` sont ignorés par git et ne doivent jamais être commités ni publiés.
- Contenu du jeu = JSON dans `content/`, jamais codé en dur dans `src/`.
- Toute modification du format de sauvegarde passe par une migration testée (`src/save/`). Perdre une sauvegarde est le pire bug possible.
- `tools/` est exécuté directement par Node : TypeScript effaçable seulement (pas d'`enum`, pas de propriétés de constructeur), imports avec extension `.ts`.
- Vérifier avec `npm run typecheck` et `npm test`.
