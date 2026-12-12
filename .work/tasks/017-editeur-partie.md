# 017 Éditeur de partie
Statut : **faite** | Modèle : opus

Demande de Florian : fabriquer un fichier de partie à importer, tout modifiable en restant logique.

Onglet Partie de `/editeur.html` (`src/editor/saves.tsx`), règles dans `src/editor/savedoc.ts` (`test/savedoc.test.ts`).
- Joueur, argent, temps, lieu, équipe, boîtes, badges, sac, quêtes, dresseurs battus. Ouvre aussi une sauvegarde existante.
- Niveau jamais sous celui de l'évolution, attaques apprenables à ce niveau, talents et sexes de l'espèce, 510 EV au total.
- Quête, drapeaux, dresseurs et badges restent d'accord. Un lieu derrière un col fermé est signalé, pas interdit.
- Pokédex, réveil et PP réglés au téléchargement. N'écrit rien dans le projet.

Limite : les conditions de lieu du souterrain ne sont pas contrôlées.
