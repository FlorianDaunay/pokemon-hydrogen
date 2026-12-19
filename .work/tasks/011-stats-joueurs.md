# 011 Statistiques des joueurs pour le développeur
Statut : **à faire**, spécification validée par Florian le 19/12/2026 | Modèle : opus (réseau, jeton) | Dépend de : 004, 010, pack numéroté (décision 103)

## Objectif
Florian voit, sur une page à lui, où en est chaque joueur, même quand ils ne sont pas connectés en même temps.

## Choix déjà faits (décision 104)
- Pas de serveur. Les résumés sont des fichiers JSON dans un dépôt GitHub **séparé et privé**, `FlorianDaunay/hydrogen-data`. Jamais dans le dépôt du jeu : un jeton vaut pour tout un dépôt, donc pour le code publié.
- Le jeton d'écriture voyage dans `hydrogen.pack`, donné en privé. Il n'est jamais dans ce dépôt, ni dans le site construit, ni dans un journal.
- Limite acceptée : un joueur bricoleur peut sortir le jeton du pack, donc lire ou modifier les stats. Il ne touche ni au jeu ni aux sauvegardes.
- On envoie un résumé, jamais la sauvegarde. Les joueurs sont prévenus et peuvent couper l'envoi.

## À faire par Florian (le guider, ne pas le faire à sa place)
1. Créer le dépôt privé `hydrogen-data`, avec un README pour que la branche `main` existe.
2. Jeton « joueurs » : jeton à granularité fine, limité à ce seul dépôt, droit « Contents : lecture et écriture », rien d'autre.
3. Jeton « admin » : même dépôt, « Contents : lecture seule ». Il ne sert que dans son navigateur.
4. Mettre le jeton « joueurs » dans `packs/data/stats.json` (dossier ignoré par git) : `{ "repo": "FlorianDaunay/hydrogen-data", "token": "…" }`.

Aucun jeton ne se colle dans une discussion. S'il y en a un, demander à Florian de le révoquer.

## Spécification
### Résumé : `src/game/summary.ts`, fonction pure
`summary(save, now)` renvoie `{ v: 1, id, name, look, at, createdAt, playSeconds, badges, dex: { seen, caught }, quests: { started, done }, party: [{ species, level, shiny }], box, money, place, league, battles: { won, lost }, caught, game, pack }`.
- `id` : `netId(save.playerId)` (`src/net/mesh.ts`). Une partie copiée dans un autre navigateur est une autre ligne (décision 92).
- Pas de surnom, de position exacte, d'adresse de salon ni de partenaire d'échange.
- Combats gagnés et perdus, captures : ces compteurs **n'existent pas encore**. Les ranger dans `save.flags` (`stat.gagnes`, `stat.perdus`, `stat.captures`), comme la décision 73 : format inchangé, donc aucune migration. Ils partent de zéro pour les parties en cours : l'afficher (« depuis le … »).

### Envoi : `src/net/stats.ts`
- API GitHub « contents » : un fichier par joueur, `joueurs/<id rendu sûr pour un nom de fichier>.json`. Lire le `sha`, puis `PUT`. Sur 409 (écriture en même temps) : relire et réessayer, avec un délai au hasard, trois fois au plus.
- Une fois deux minutes après l'entrée en jeu, puis toutes les 10 minutes, seulement si le résumé a changé (hors date et temps de jeu, au plus une fois par heure sinon).
- N'attend jamais, n'affiche jamais d'erreur au joueur, ne bloque ni la sauvegarde ni la sortie. Sur 401, 403 ou 404 : s'arrêter jusqu'au prochain chargement.
- **N'envoyer que depuis `floriandaunay.github.io`.** Ni `npm run dev`, ni `vite preview`, ni les tests ne doivent écrire de vraies données (`published.ts` importe le vrai pack).
- Pack sans `data/stats.json` : pas d'envoi, rien d'autre ne change.

### Joueur
- Avant le premier envoi, un message court : ce qui est envoyé, à qui, et où le couper. Case dans Options, gardée dans le navigateur (hors sauvegarde, comme les touches, décision 90).

### Pack : version 5
- `build-pack.ts` ajoute `data/stats.json` si `packs/data/stats.json` existe, et échoue clairement sinon. Ne jamais afficher son contenu.
- `content/pack.json` : version 5, sans `proof`, `minimum` inchangé (2). Un pack 4 reste jouable. Aujourd'hui le menu lui dirait « il te manque… » : choisir un texte `adds` qui se lit bien dans cette phrase.
- Adapter `test/packs.test.ts` et `test/e2e/published.ts` (« Version 4, à jour »).

### Page admin : `/admin/`
- Entrée Vite publiée comme `/wiki/` (voir `vite.config.ts`), même style. Sans jeton elle ne montre rien : Florian colle le jeton « admin » une fois, gardé dans son navigateur, avec un bouton « Oublier ».
- Tableau triable : nom, dernière connexion, temps de jeu, Badges, Pokédex, quêtes, équipe, combats, captures, version du pack. Un clic ouvre le détail. Images tirées du pack importé, comme le wiki ; lisible sans.
- Les fichiers sont écrits par des inconnus potentiels : contrôler chaque champ, ignorer et compter les fichiers illisibles, ne jamais insérer de HTML brut.
- Aucun lien vers cette page depuis le jeu ou le wiki.

## Validation
- `npm run typecheck` et `npm test`, avec des tests nouveaux : contenu exact du résumé (aucune donnée en trop), compteurs, 409 puis réussite, arrêt sur 401, rien d'envoyé hors du site publié, case coupée, pack sans jeton, fichiers abîmés dans la page admin. Réseau simulé : aucun test n'appelle GitHub.
- Parcours Edge : message au joueur, case dans Options, page admin avec de fausses données, regardés à l'écran.
- `git grep` et `dist/` : aucun jeton (`github_pat_`, `ghp_`).
- Un essai réel avec Florian : un envoi, vu dans la page admin.

## Journal
- 12/12 : idée notée, pas prioritaire.
- 19/12 : dépôt privé séparé choisi par Florian, spécification écrite.
