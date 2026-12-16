# 040 Noms et allures des champions et de la professeure
Statut : **faite** le 16/12/2026, avis de Florian attendu | Modèle : opus

## Demande
Les 8 champions s'appelaient « ??? » et portaient la silhouette `template` (décision 23). Florian a accepté qu'on leur donne nom et allure, comme au Conseil 4 (décision 77).

## Fait
- `tools/atomia/champions.ts` (appliqué) : un élément de la famille de leur badge pour nom, une allure faite au générateur de personnages (`content/characters.json`), dans `trainers.json` et sur le poste de chaque arène.
  - Germain (germanium, Métalloïde), Vol et Roche : aviateur, blouson, lunettes, écharpe.
  - Astor (astate, Halogène), Poison et Eau : chercheur en blouse, bottes en caoutchouc, gants longs.
  - Étienne (étain, Métaux Pauvres), Sol et Plante : vieux jardinier, grand chapeau, barbe grise.
  - Cérine (cérium, Lanthanide), Spectre et Ténèbres : dame du manoir, cheveux d'argent, robe et cape violettes.
  - Magnus (magnésium, Alcalino-Terreux), Normal et Combat : colosse, bandeau et gants de boxe.
  - Natalia (natrium, Alcalin), Feu et Électrik : ingénieure de la centrale, combinaison, cheveux en bataille, suie.
  - Titania (titane, Métal de Transition), Acier et Psy : costume gris, épaulettes, lunettes.
  - Xénia (xénon, Gaz Noble), Glace et Dragon : long manteau blanc à col de fourrure, chignon bleu glacier.
- Le genre suit les répliques déjà écrites : « enfermé », « dilué », « déraciné », « fissuré » pour les quatre hommes ; aucun accord chez les quatre autres.
- Guide : le nom du champion sur la fiche de chaque arène.
- `tools/atomia/professeure.ts` (appliqué) : la professeure d'Atome-Sud devient **Hélia** (l'hélium, qui suit l'hydrogène), blouse ouverte, lunettes, chignon en bataille, insigne atome. Les répliques disent toujours « la professeure ».
- Le « rival » du Stade n'est pas un personnage : c'est la place de l'adversaire de coupe, qui prend l'allure de chaque adversaire. Une page rechargée en pleine coupe le laissait en silhouette grise : `Game` efface maintenant les drapeaux `serie.*` à l'ouverture, comme si l'on était sorti (la coupe reprend au début, l'essai reste compté).
- Chaque allure se retouche dans l'éditeur, onglet Personnages.

## Vérifié
- Les 8 et Hélia vus dans l'éditeur ; Étienne à son poste en jeu, combat lancé. `npm test`.
