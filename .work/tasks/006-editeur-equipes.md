# 006 Éditeur d'équipes
Statut : **faite** | Modèle : sonnet | Dépend de : 002

Onglet Équipes de `/editeur.html` (`src/editor/teams.tsx`) pour modifier `content/trainers.json` (type `Trainer` dans `src/game/types.ts`).

- Liste filtrable des dresseurs. Par palier de badges : ajouter, dupliquer, supprimer, réordonner.
- Par Pokémon : espèce, niveau, 4 attaques, talent, nature, objet, IV, EV, shiny. Recherche par nom français.
- Attaques impossibles pour l'espèce signalées, mais autorisées.
- Aperçu de l'équipe réellement utilisée de 0 à 8 badges.
- Enregistrement direct dans le fichier (greffon Vite `editeur`, en développement seulement). Pas d'export : l'éditeur n'existe pas dans le site publié.

## Validation
Créer un dresseur à 3 paliers, recharger, retrouver les mêmes données : fait par `test/e2e/editor.ts`.
