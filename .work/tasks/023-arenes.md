# 023 Les huit arènes
Statut : **les 8 sont faites**, les 4 de l'est à jouer par Florian | Modèle : opus

| Ville | Types | Idée de l'arène | État |
|---|---|---|---|
| Plateau Cristallin | Roche / Vol | Îlots dans le ciel : rochers à pousser, courants d'air | faite |
| Marais Salins | Poison / Eau | Station de pompage : des vannes montent ou baissent l'eau toxique partout à la fois. Haute : nénuphars. Basse : bancs de sel. Raccourci par la vase, qui ronge les PV | **faite** |
| Port Alluvial | Sol / Plante | Serre creusée dans la terre : fleurir chaque parterre en un seul passage, les racines arrêtent alors les coulées de sable | **faite** |
| Gorges Anciennes | Spectre / Ténèbres | Manoir obscur : un reflet refait les pas à l'envers, il faut être tous les deux sur sa dalle | **faite** |
| Collines Calcaires | Normal / Combat | Dojo : trois pas en ligne droite et on traverse une cloison, cinq pour un mur de briques. Il faut casser ce qui gêne pour avoir la place de courir | **faite** |
| Sources d'Alkali | Feu / Électrik | Centrale sur la lave : tourner des bobines pour mener l'arc jusqu'au foyer, qui ouvre la grille. L'arc barre aussi le passage | **faite** |
| Monts Métalliques | Acier / Psy | Plateformes au-dessus du vide : les aimants de la couleur contraire attirent, ceux de la même couleur repoussent, chaque portail change la couleur du joueur | **faite** |
| Cimes d'Aurore | Glace / Dragon | Patinoires dans le ciel polaire : on glisse jusqu'au premier obstacle, sauf là où le souffle d'un dragon de pierre, qu'on oriente, a fait fondre la glace | **faite** |

Chaque type sert une seule fois ; seul Insecte n'a pas d'arène.

## Où modifier
- Plans en lettres, personnages et conseils : `tools/arenes.ts`, puis `node tools/arenes.ts [ville]`. (Cristallin garde `tools/arene-cristallin.ts`.)
- Règles : `src/world/puzzle.ts`. Formats : `tide`, `toxic`, `beds`, `twins`, `gates`, `lamps`, `decor`, `screens`, `arcs`, `coils`, `sinks`, `lanes`, `portals`, `ice`, `dragons` dans `GameMap`.
- Dessins : `src/world/tiles.ts`, tracés par le code. Rien dans le pack : personne n'a à le réimporter.
- Équipes, répliques : `content/trainers.json`. Revanches : `content/champions.json`.

## Pour chaque arène
- Toujours deux types, une énigme propre, des dresseurs qu'on peut éviter. Ordre libre : équipes par paliers de badges.
- Rien n'est sauvegardé : sortir et revenir remet tout à zéro. Jamais de blocage.
- Les 4 arènes de l'est commencent par une petite salle qui apprend la règle toute seule : Florian n'avait pas compris la première salle du manoir. À garder pour toute nouvelle énigme.
- Champion en silhouette `template` : Florian dessine les personnages importants.
- Une entrée dans `content/champions.json` : réserve de 8 à 14 Pokémon, un as, des lieux de revanche liés à son histoire (voir 022).
- Ajouter la map à `places.ts`, à l'éditeur (`maps.tsx`) et à `places.test.ts`.

## Vérifié
- `npm test` : marais, manoir, dojo, plateformes et patinoires explorés état par état (finissables sans combat ni vase, jamais coincé) ; centrale explorée salle par salle ; parterres résolus puis rejoués ; textures toutes présentes ; types et attaques des équipes.
- `test/e2e/gyms.ts` : un passage clé par arène au clavier, puis le badge ; rechargement en pleine énigme. Rendu relu à l'oeil sur PC et à la taille d'un téléphone.

Plus court chemin de l'entrée au Champion, en actions : marais 66, manoir 64, dojo 92, centrale 90, plateformes 57, patinoires 77.

## Reste
- Difficulté des énigmes et des équipes : jamais jouées par un humain.
- Les mécanismes ne se modifient pas dans l'éditeur, qui les conserve.
- Au bout de l'arène, pas de raccourci de retour (Cristallin a son courant d'air).
