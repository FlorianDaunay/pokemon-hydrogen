# 035 Méga-évolutions et règles 6G
Statut : **faite en première version** (14/12/2026), à jouer par Florian

## Règles
- Combats en 6e génération (`gen6customgame`) : type Fée, attaques et talents de X/Y et ROSA. **Aucun Pokémon de 6G** (numéros 1 à 649 seulement).
- Attaques apprises par niveau : celles de la 6G. Les Pokémon déjà attrapés gardent les leurs. Format de sauvegarde inchangé ; aucun PV de base ne change.
- Noms et textes français nouveaux : `content/noms-6g.json`, fabriqué par `tools/noms-6g.ts` depuis les tables de PokéAPI.

## Méga
- 47 formes : 46 gemmes (`mega` dans `content/items.json`) et Rayquaza, qui n'est pas dans le jeu. Il faut le Méga-Bracelet (`megaring`) ; un bouton apparaît alors parmi les attaques. Une fois par combat, duels compris. Les dresseurs s'en servent dès qu'un de leurs Pokémon tient sa gemme.
- Quête « Au-delà de l'évolution » : chercheuse du Bois Irradié, 5 Badges, battre Tesla et Luce. Bracelet, et une gemme au choix (Ectoplasma, Lucario, Carchacrok).
- Autres gemmes : récompenses des revanches des champions, selon leurs types. Scarabrute, Latias et Latios : Grand magasin après la Ligue. Celles de Mewtwo ne s'obtiennent pas.
- À la Ligue, chacun a six Pokémon dont une Méga : Isaac Steelix, Maxine Élecsprint, Enrica Ectoplasma, Hideki Carchacrok, Marya Métalosse.

## Images
- `packs/megas/` (jamais commité) : face et dos, normal et shiny, depuis Pokémon Showdown. Dos de Méga-Métalosse et icônes des gemmes : PokéAPI. Planche : https://claude.ai/artifact/5rDAK71kr646fqph1xRW8s
- `npm run pack` les ajoute au pack. Sans ce dossier, ou avec un ancien pack, le jeu montre la forme de base.
- **Droits** : le dépôt de Smogon (https://github.com/smogon/sprites) dit que la licence des dessins de la communauté n'est pas fixée, et demande de les contacter avant usage. Décidé par Florian (14/12/2026) : pas de contact, pack réservé à quelques amis, en privé (décision 79).

## Contrôles
`test/mega.test.ts` (les 46 gemmes, bracelet, duels), `test/e2e/mega.ts` (quête, sac, combat, shiny).

## Reste
- Pas de suiveur ni d'icône propres aux formes Méga.
- Équilibre jamais éprouvé par un humain.
