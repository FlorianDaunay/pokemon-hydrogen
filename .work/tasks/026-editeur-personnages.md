# 026 Éditeur de personnages
Statut : **faite en première version**, avis de Florian attendu | Modèle : opus

Onglet Personnages de `/editeur.html#personnages` (`src/editor/people.tsx`) pour modifier `content/characters.json`. Le dessin vient de `src/world/look.ts`.

## Fait
- Créer, créer au hasard, dupliquer, supprimer, renommer. Annuler, rétablir, enregistrer comme les autres onglets.
- Une vignette par choix, portée par le personnage en cours. Couleurs proposées ou libres. Aperçu animé dans les quatre sens.
- Mélange au hasard : les choix cochés « Garder » ne bougent pas.
- Suppression et changement d'identifiant refusés si un fichier de `content/` cite le personnage.
- Un personnage enregistré est proposé dans les onglets Équipes et Carte.

## Vérifié
- `test/e2e/characters.ts` (remet le fichier en état), `test/editor.test.ts` (choix existants, tirages valides).

## Pas fait
- Apparence du joueur : toujours héros ou héroïne du pack.
