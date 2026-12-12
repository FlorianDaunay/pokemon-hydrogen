# 008 Éditeur de map
Statut : **faite en première version** | Modèle : opus | Dépend de : 007

Même moteur de rendu que le jeu. Pinceau de terrain, hauteur, collisions, bâtiments (catalogue avec aperçu), PNJ, accès, rencontres. Annuler/rétablir, copier/coller une zone, tester la map depuis la case sélectionnée.

## Fait
Onglet Carte de `/editeur.html` (`src/editor/`).
- `mapdoc.ts` (modèle, sans affichage, testé), `paint.ts` (dessin vu de dessus), `preview.tsx` (aperçu avec la `Scene` du jeu), `maps.tsx` (interface).
- Calques terrain, obstacles, hauteur, biome, lieu. Pinceau, rectangle, remplissage, pipette (clic droit), copier/coller, annuler/rétablir.
- Objets : bâtiments, personnages (apparence, dresseur, vue, répliques ou script JSON, conditions), départs, noms.
- Contrôle d'accessibilité après chaque enregistrement. « Jouer ici » ouvre le jeu sur la case. Le jeu ouvert se recharge au même endroit.
- Une map modifiée porte `edited: true` : les générateurs refusent de l'écraser sans `--force`.

## Pas fait
- Aperçu en image des bâtiments dans la liste. Créer ou redimensionner une map. Rochers et courants d'air des arènes. Meubles des intérieurs.
