# 011 Classement des joueurs, et statistiques pour le développeur
Statut : **faite**, reste à donner le pack 5 aux joueurs

## Objectif
Florian voit, sur une page à lui, où en est chaque joueur, même quand ils ne sont pas connectés en même temps. Les joueurs se comparent dans un classement, en jeu (demande du 19/12).

## Choix déjà faits (décision 104)
- Pas de serveur. Les résumés sont des fichiers JSON dans un dépôt GitHub **séparé et privé**, `FlorianDaunay/pokemon-hydrogen-data`. Jamais dans le dépôt du jeu : un jeton vaut pour tout un dépôt, donc pour le code publié.
- Le jeton d'écriture voyage dans `hydrogen.pack`, donné en privé. Il n'est jamais dans ce dépôt, ni dans le site construit, ni dans un journal.
- Limite acceptée : un joueur bricoleur peut sortir le jeton du pack, donc lire ou modifier les stats. Il ne touche ni au jeu ni aux sauvegardes.
- On envoie un résumé, jamais la sauvegarde. Les joueurs sont prévenus et peuvent couper l'envoi.

## À faire par Florian (le guider, ne pas le faire à sa place)
1. Créer le dépôt privé `pokemon-hydrogen-data`, avec un README pour que la branche `main` existe.
2. Jeton « joueurs » : jeton à granularité fine, limité à ce seul dépôt, droit « Contents : lecture et écriture », rien d'autre.
3. Jeton « admin » : même dépôt, « Contents : lecture seule ». Il ne sert que dans son navigateur.
4. Mettre le jeton « joueurs » seul dans le fichier texte `packs/data/stats-token.txt` (dossier ignoré par git), puis `npm run pack`.

Aucun jeton ne se colle dans une discussion. S'il y en a un, demander à Florian de le révoquer.

## Fait
- `src/game/summary.ts` : le résumé, son contrôle à la lecture, et les compteurs de combats, duels et captures (drapeaux `stat.*`, aucune migration). Ils partent de zéro pour les parties déjà commencées.
- `src/net/stats.ts` : envoi 2 minutes après l'entrée en jeu puis toutes les 10 minutes si quelque chose a changé (sinon une fois par heure), conflits réessayés, nouvel essai une heure après un refus. Aucune panne n'arrête l'envoi ni ne dérange le jeu ; un classement qui plante disparaît seul (`Calm`). **Rien ne part hors de `floriandaunay.github.io`.** Lecture qui ne relit que les fichiers changés.
- Tout le monde est au classement, sans réglage (décision 106). Un message l'annonce une fois et dit ce qui est visible ; rappel en bas du grand classement.
- Classement (`src/game/board.ts`, `src/ui/board.tsx`), absent avec un pack sans jeton :
  - petit, en bas à droite, repliable : les trois premiers et moi, ou le quatrième si j'y suis. Personnage, Ace, Badges, étoile de la Ligue à 8 Badges, point vert si le joueur est en ligne. Caché au téléphone et tant qu'on est seul ;
  - grand : en cliquant sur le petit, ou par Joueurs. Huit catégories, podium, liste, total de tous, et une fiche par joueur avec son équipe, ses titres et sa place partout.
  - Ordre de la progression : Badges, Ligues gagnées, Pokédex, puis le moins de temps de jeu.
  - Ace : le Pokémon de l'équipe au plus haut total de statistiques réelles.
  - Une seule ligne par partie, même copiée dans plusieurs navigateurs.
- Page `/admin/` : tableau triable et détail de chaque joueur. Vide sans le jeton de lecture, gardé dans le navigateur.
- Pack version 5 : `build-pack.ts` y met le jeton, et refuse de construire sans lui.

## Validation
- `npm run typecheck` et `npm test`, avec des tests nouveaux : contenu exact du résumé (aucune donnée en trop), compteurs, 409 puis réussite, refus, panne de réseau et erreur imprévue, rien d'envoyé hors du site publié, pack sans jeton, fichiers abîmés dans la page admin. Réseau simulé : aucun test n'appelle GitHub.
- Parcours Edge : message au joueur, GitHub coupé puis en erreur, page admin avec de fausses données, regardés à l'écran.
- `git grep` et `dist/` : aucun jeton (`github_pat_`, `ghp_`).
- Un essai réel avec Florian : un envoi, vu dans la page admin.

## Journal
- 12/12 : idée notée, pas prioritaire.
- 19/12 : dépôt privé séparé choisi par Florian (`pokemon-hydrogen-data`). Codé, avec le classement en jeu. `test/stats.test.ts` et `test/e2e/stats.ts` (faux GitHub, site servi sous sa vraie adresse).
- 19/12 : jeton créé (expire le 30/11/2027 : en refaire un et redonner un pack avant). Pack 5 construit, identique au 4 avec le numéro et le jeton en plus ; ancien gardé dans `packs/copies/hydrogen-v4.pack`. Essai réel sur le site construit et le vrai dépôt : envoi, classement entre deux joueurs d'essai, page admin ; joueurs d'essai retirés. Publié sur `main` le 19/12. Reste à donner le pack 5.
