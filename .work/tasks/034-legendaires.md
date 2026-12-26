# 034 Légendaires
Statut : **faite en première version** (14/12/2026), à jouer par Florian

Contenu dans `content/legendes.json`, code dans `src/game/legends.ts`, posés sur les maps par `tools/atomia/legendes.ts` (usage unique, ne pas relancer).

## Gardiens
| Pokémon | N. | Lieu | Comment | Quête |
|---|---|---|---|---|
| Regirock, Regice, Registeel | 50 | Ruines du Canyon, Sanctuaire Gelé, Monts Métalliques | Une énigme gravée par lieu | Les trois géants |
| Regigigas | 65 | Ruines d'Isotopia | Les trois géants dans l'équipe | Les trois géants |
| Heatran | 60 | Forge du Volcan | Y reposer la Pierre Magma | Le marteau sous la lave |
| Celebi | 50 | Vieil arbre du Bois des Murmures | Faire tinter le Glas d'Isotopia | Celle qui voyage dans le temps |
| Lugia | 65 | Temple de la Cité Engloutie | Trois couplets à réunir | Le chant des profondeurs |
| Ho-Oh | 65 | Nid des Rapaces, sur la Dorsale | Avoir approché les trois fuyards, puis de jour | Trois éclairs |
| Kyogre | 65 | Temple des Abysses | Orbe Bleu, de nuit | La terre et la mer |
| Groudon | 65 | Chambre de Magma, sous terre | Orbe Rouge, de jour | La terre et la mer |
| Darkrai, puis Cresselia | 60 | Géode à Ciel Ouvert | Une nuit sur deux chacun | Nuits blanches |
| Zekrom **ou** Reshiram | 60 | Réacteur du quartier général | Un choix définitif, l'autre ne vient pas | Vérité ou idéal |

## Fuyards
Raikou, Entei et Suicune (quête « Trois éclairs »), Latias et Latios (quête « Une rouge, une bleue », indépendante), N. 45.
- Visibles **sur la carte**, même dans les zones non dessinées, avec le temps restant. Rien dans le Pokédex.
- Ils changent de lieu toutes les 20 minutes réelles, au même endroit pour tous les amis. Chacun a les siens.
- Ils fuient au premier tour ; PV perdus et statut sont gardés. Après une rencontre, ils se cachent jusqu'au changement de lieu suivant.

## Règles demandées par Florian
- K.O. : le légendaire revient après la victoire suivante sur la Ligue.
- Échangeables comme les autres. Rien ne l'empêche dans le code ; pas d'essai propre à un légendaire.

## Contrôles
`test/legends.test.ts`, `test/content.test.ts` (toutes les quêtes finissables), `test/e2e/legends.ts` (carte, Raikou, Celebi attrapé, Ligue, coupe, magasin, télévision). Les autres légendaires n'ont pas été joués à l'écran.

## Plus tard
Rayquaza.

## Retours du 27/12/2026
- Un gardien appelé par une action (Glas devant le vieil arbre, énigme de la roche gravée...) n'apparaissait qu'après s'être éloigné : le jeu refusait de faire bouger légendaires et champions sous les yeux du joueur. À la fin de chaque script, la carte se met à jour aussitôt. Les déplacements selon l'heure gardent la règle.
- Capture : le point « déjà attrapé » de la jauge adverse lisait le Pokédex en direct, mis à jour avant la fin des secousses. Il lit maintenant le Pokédex du début du combat.
- `test/e2e/legends.ts` : Celebi apparaît dès que le Glas tinte ; la jauge ne dit rien pendant les secousses (échoue sans la correction).
