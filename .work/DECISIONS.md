# Décisions

| # | Décision | Raison |
|---|---|---|
| 1 | Rendu 3D comme Platine : modèles extraits de la ROM, personnages en sprites | Choix de Florian. Validé techniquement : 590/590 bâtiments et 666/666 maps lus |
| 2 | GitHub Pages + P2P WebRTC (Trystero), sans serveur | Choix de Florian |
| 3 | **Pas d'hôte** : maillage complet, chacun est autonome | Florian demandait un passage d'hôte sans coupure. Sans hôte, il n'y a rien à transférer, et seul un échange ou un combat en cours est touché par un départ |
| 4 | Le jeu tourne toujours en local, le réseau ne fait que s'y ajouter | Perte réseau = retour en solo immédiat, sans écran d'erreur |
| 5 | Sauvegardes IndexedDB avec copies tournantes, export/import JSON, un seul onglet actif | Priorité de Florian : aucune perte de données |
| 6 | Échange en deux phases avec journal dans la sauvegarde | En cas de coupure au pire moment, l'échange est repris à la reconnexion. Dans le doute on préfère un doublon à une perte |
| 7 | Graphismes extraits dans un pack séparé (`packs/`), hors dépôt et hors Pages | Un site Pages gratuit impose un dépôt public : y mettre les graphismes Nintendo expose à un retrait. Chaque joueur importe le pack une fois, il est gardé dans son navigateur |
| 8 | Mécaniques de combat Gen 5 via `@pkmn/sim` (moteur de Pokémon Showdown, licence MIT) | Mécaniques complètes et éprouvées, 649 Pokémon |
| 9 | Équipes des dresseurs par paliers de badges (`tiers`) : composition complète par palier, niveaux ajustés automatiquement entre deux paliers | Arènes dans n'importe quel ordre |
| 10 | Une seule grande map, affichée par blocs de 32x32 cases comme Platine | Pas de chargement entre les zones, intérieurs en maps séparées |
| 11 | Deux parties séparées par une chaîne continue, trois cols à 4 badges au choix | Florian voulait une meilleure articulation entre les arènes 1 à 4 et 5 à 8 |
| 12 | Contenu ajouté petit à petit, région entière d'abord | Demande de Florian |
| 13 | Rebords franchissables en sautant, dans toutes les directions, d'un seul niveau | Demande de Florian. Le générateur bloque par un buisson ou un caillou les sauts qui mèneraient dans un creux sans sortie |
| 14 | Personnages dessinés à taille d'écran constante, calés sur les pixels (`flat` dans `scene.ts`) | La perspective les déformait en haut et en bas de l'écran |
| 15 | Bâtiments laissés droits | Inclinaison essayée puis refusée par Florian : rendu bizarre |
| 16 | Capture, objets, fuite ratée : choix `pass` ajouté au simulateur, calculs dans `src/game/growth.ts` | `@pkmn/sim` ne connaît que le combat pur |
| 17 | Duel : chaque joueur simule, choix verrouillé (empreinte) puis révélé, équipes soignées et copiées | Pas de triche ni d'hôte, aucune conséquence sur la sauvegarde, coupure sans perte |
| 18 | Centre Pokémon et Boutique utilisables depuis leur façade | En attendant les intérieurs |
| 19 | Niveaux sauvages augmentés de 3 par badge | Région non linéaire |
| 20 | Intérieurs partagés nommés par ville (`centre@salins`), sortie retrouvée par le bâtiment | Pas de changement de sauvegarde, et on ne voit que les joueurs du même Centre. Remplace la décision 18 |
| 21 | Arènes à deux types : chaque Pokémon a au moins l'un des deux (contrôlé par test) | Demande de Florian |
| 22 | Arène Vol et Roche au Plateau Cristallin | Plateau rocheux en altitude. Confirmé par Florian |
| 23 | Personnage `template` (silhouette grise) pour tous les personnages importants | Florian les dessinera plus tard |
| 24 | Énigmes remises à zéro à chaque entrée, et chargement d'une partie à l'entrée de la salle | Impossible de rester coincé, rien à sauvegarder |
| 25 | Souterrain : map à l'échelle 1/2 sous la région, tunnel partie 1 vers partie 2 barré à 4 badges, égouts à part | Suit le croquis sans contourner les cols |
| 26 | Plus de zone de démonstration : départ et tests sur Atomia | Demande de Florian |
| 27 | Musiques jouées par un synthétiseur à partir des partitions et instruments des ROMs, dans le pack | 2,3 Mo pour 90 morceaux au lieu de dizaines de Mo d'audio, boucles exactes |
| 28 | Heure, saison et météo calculées depuis l'horloge | Identiques chez tous sans rien échanger |
| 29 | Une saison = un jour réel | Confirmé par Florian le 12/12/2026. Réglable (`seasonHours`) |
| 30 | Sauvages visibles propres à chaque joueur | Aucun événement partagé, demande initiale |
| 31 | Taux d'apparition par biome, remplacés par lieu si besoin | Région cohérente par défaut, réglage fin possible |
| 32 | Éditeur en page locale seulement, qui écrit dans `content/` ; 30 copies par fichier dans `packs/copies/` | Rien à exporter à la main, et toute erreur se rattrape |
| 33 | Une carte modifiée à la main n'est plus écrasée par son générateur (`edited`, `--force`) | Ne jamais perdre le travail de Florian |
| 34 | Réveil au dernier Centre où l'on est entré, devant l'infirmière | Demande de Florian. Remplace le dernier lieu de soins |
| 35 | Habitants ajoutés par `add-people.ts`, qui ne fait qu'ajouter | Compatible avec une carte retouchée dans l'éditeur |
| 36 | Les gardiens des Arènes mis à part, aucun dresseur ne barre un chemin | Dresseurs esquivables |
| 37 | CS apprises sans être consommées, Lokhlass prêté si personne ne sait surfer | Pas de Pokémon esclave, jamais bloqué |
| 38 | Courants marins barrés à 4 et 8 badges | Le surf ne doit pas contourner les cols |
| 39 | Une cascade se descend toujours et se remonte avec Cascade ; chaque bassin a une sortie à pied ou en aval | Demande de Florian, contrôlée par test |
| 40 | Sauvages visibles tirés dans la table du terrain et qui n'en sortent pas | Un Rattatac marchait sur l'eau |
| 41 | Entrées du souterrain creusées dans une paroi, ou dans un bâtiment en ville | Refus de Florian : pas de trou au milieu du terrain |
| 42 | Personnages de Blanche regroupés à la Métropole et dans l'est | Style un peu différent : le regroupement le rend voulu |
| 43 | Un biome par zone sous l'eau et sous terre, avec ses Pokémon et son décor de combat | Demande de Florian |
| 44 | Carte non agrandie : la Métropole et la Dorsale avaient la place | Garde les retouches faites à la main et les sauvegardes |
| 45 | Les crêtes sont ouvertes à tous, les descentes vers l'est restent gardées jusqu'à 4 badges | Les ponts ne doivent pas contourner les postes |
| 46 | Menus dessinés au trait, objets et Pokémon avec les icônes des jeux | Lisible, et dans le style Platine |
| 47 | Revanches : le lieu dépend de l'heure, pas du joueur | Entre amis, on peut se dire où chercher |
| 48 | Une victoire par période de 3 h, équipe un peu plus forte à chaque fois | Pas de source d'argent infinie |
| 49 | Types des huit arènes validés par Florian : liste dans `tasks/023-arenes.md` | Chaque type une seule fois, sauf Insecte |
| 50 | Jouable sur PC et sur téléphone, toute interface est contrôlée aux 8 tailles de `phone.ts` | Demande de Florian |
| 51 | L'équipe adverse montre le nombre, les PV et le statut des Pokémon déjà vus, pas l'espèce des autres | Demande de Florian, sans gâcher la surprise |
| 52 | Une énigme différente par arène, tirée de ses deux types | Demande de Florian : des designs originaux |
| 53 | Décors des arènes dessinés par le code (`src/world/tiles.ts`), hors du pack | Originaux, donc publiables, et aucun pack à réimporter |
| 54 | Chaque nouvelle énigme commence par une salle sans risque qui montre la règle, et la règle tient en une phrase | Florian a buté sur la première salle du manoir |
| 55 | Pièces des maisons écrites en lettres dans `content/interieurs/`, meubles de Platine, murs et sols dessinés par le code | Une pièce se lit et se corrige à la main, sans réimporter le pack |
| 56 | Dans les maisons, un combat est toujours proposé, jamais imposé | Demande de Florian |
| 57 | L’enfance de la boss se lit sur les meubles de sa maison, sans que personne la nomme | Garde la surprise pour la suite du scénario |
| 58 | Les quatre lieutenants sont les frères et sœurs de la boss : Pola (aînée, discrète), Rico (brute loyale), Irida (la boss, 3e), Thora (rivale récurrente), Pluto (le petit dernier, suit la bande et admire de plus en plus le joueur) | Demande de Florian. Tenues noir et orange, mèche et yeux bleus en commun. Identifiants internes inchangés (`qg-polona`, `qg-americo`, `qg-uranie`, `qg-plutarque`) pour ne pas toucher aux sauvegardes |
| 59 | Trois parties indépendantes, une seule ouverte à la fois | Demande de Florian |
| 60 | Premier Pokémon proposé d’après trois questions, parmi toutes les générations, par pages de trois types différents | Ni la seule 1G, ni une liste de 15 |
| 61 | La carte se dessine zone par zone autour de 22 veilleuses | Demande de Florian, sur le modèle des tours de Zelda. Lié à Isotopia |
| 62 | Fond animé du menu : survol de la vraie région, pas de vidéo | Rien à ajouter au pack, toujours à jour |
| 63 | Surf sur la lave réservé à la tenue ignifugée, monture Feu ou Camérupt prêté | Même règle que Lokhlass : jamais bloqué |
| 64 | La carte se retouche par scripts à usage unique (`tools/atomia/carve.ts`) qui vérifient tout avant d’écrire | Garde les retouches faites à la main |
| 65 | Nageurs dans l’eau seulement ; au fond de la mer, des plongeurs en pied | Demande de Florian |
| 66 | Objectif affiché à l’écran seulement pour les étapes qui ont un `hint` | Guider au début sans remplir l’écran ensuite |
| 67 | Ligue à quatre gardiens, un par force de la nature (gravité, électromagnétisme, force faible, force forte), puis la Maître | Thème de la région. Nécessaire au tournoi de fin de jeu |
| 68 | Ligue et coupes : sortir du bâtiment ou perdre fait tout recommencer | Une vraie série, comme dans les jeux |
| 69 | Une coupe par palier de Badges (1, 3, 5, 8), la dernière après la Ligue | Le Stade sert tout au long de l’aventure |
| 70 | Fuyards visibles sur la carte et pas dans le Pokédex, 20 minutes par lieu, les mêmes lieux pour tous | Demande de Florian |
| 71 | Un légendaire mis K.O. revient après la victoire suivante sur la Ligue ; légendaires échangeables | Demande de Florian |
| 72 | Zekrom ou Reshiram : un seul par partie | Donne une raison d’échanger |
| 73 | État des légendaires, de la Ligue et des coupes dans les drapeaux de quête | Format de sauvegarde inchangé, donc aucune migration |
| 74 | Vitamines limitées à 100 par statistique | Règle de la 5G |
| 75 | Méga-évolutions : règles 6G et type Fée, sans Pokémon 6G | Demande de Florian, sprites validés |
| 76 | Méga-Gemmes gagnées surtout en revanche contre les champions, selon leurs types | Donne un but aux revanches |
| 77 | Allure du Conseil 4 et de Marya validée | Florian, 14/12/2026 |
| 78 | Ligue : six Pokémon et une Méga pour chacun | Demande de Florian, 14/12/2026 |
| 79 | Pack complet, dessins des Méga compris, donné seulement à quelques amis, en privé ; Smogon non contacté | Florian, 14/12/2026 |
| 80 | Allées impaires : 1 ou 3 cases centrées sur la porte, décor symétrique. Les escaliers de 2 cases taillés en tranchée restent | Demande de Florian, 15/12/2026 |
| 81 | Route Victoire : massif au sud de l'île de la Ligue, montée en spirale sans raccourci, 8 Topdresseurs à thème, Pont des Champions vers la Ligue | Demande de Florian, 15/12/2026 |
| 82 | Ligue : on monte par un portail doré au fond de chaque salle, on redescend par un escalier d'honneur ; plus de porte blindée | Demande de Florian, 15/12/2026 |
| 83 | Starters : 27 (tous les starters 1G-5G, Pikachu, Évoli et des icônes), ni pseudo-légendaire ni dragon, choix cachés jusqu'à la dernière question | Demande de Florian, 15/12/2026 |
| 84 | Team Atomic : on l'infiltre, la trame principale ne change pas ; commandes du jour tirées selon la date, revente jamais du dernier Pokémon, choix final garder ou livrer le réseau | Demande de Florian, 15/12/2026 |
| 85 | Île de la Ligue en falaises, Pont des Champions suspendu : la Route Victoire est le seul accès, contrôlé par test sur les trois maps | Demande de Florian, 16/12/2026 : on y allait en surfant |
| 86 | Sous la mer, des plongeurs (combinaison, masque, bouteille) et des nageurs portés par leur Pokémon, jamais de tenue de ville | Demande de Florian, 16/12/2026 |
| 87 | Sols des fonds dessinés par le jeu, et nappes de teinte calées sur le monde pour l'eau, la lave et les sols | Motif répété trop visible sur les grandes étendues |
| 88 | Temples sous-marins en donjons : salle d'apprentissage, salle à énigmes et trésors, légendaire au sanctuaire. Lugia : courants au-dessus d'une fosse ; Kyogre : marée des conques dans le noir. Porte ouverte par la quête du lieu | Demande de Florian, 16/12/2026 |
| 89 | Wiki public : texte et progression seulement, images tirées du pack importé dans le navigateur | Florian, 16/12/2026 ; respecte les décisions 7 et 79 |
| 90 | Manette (API Gamepad, disposition standard) et touches réglables gardées dans le navigateur, hors sauvegarde ; les touches changées sont traduites en touches d'origine | Demande de Florian, 16/12/2026 ; aucune migration, le reste du jeu inchangé |
| 91 | Champions nommés d'après un élément de la famille de leur badge, allure faite au générateur (remplace la silhouette `template` pour eux) | Florian, 16/12/2026 ; même manière que le Conseil 4 (décision 77) |
| 92 | Identifiant réseau = identifiant de la partie + `@` + code tiré au hasard et gardé par le navigateur. L'identifiant de la partie ne change jamais (dresseur d'origine des Pokémon) ; une copie importée dans un autre navigateur y est un autre joueur. Échanges en attente d'avant reconnus par préfixe | Florian, 16/12/2026 : « si on utilise une copie on doit quand même se voir » |
| 93 | Écran VS : portraits 64 × 64 dessinés par le jeu depuis l'allure (pas d'image importée), pour les classes de `content/versus.json` qui ont une allure ; joueur d'après une allure proche de son apparence, à ses couleurs | Demande de Florian, 16/12/2026 |
| 94 | Team Atomic : on livre et on revend aussi depuis la boîte ; jamais le dernier Pokémon en forme de l’équipe ni un Pokémon promis dans un échange | Demande de Florian, 16/12/2026 |
| 95 | CT comme en 5G et après : réutilisables, une seule par sac, ni rachat ni revente. Les 92 de Platine, compatibilité des machines jusqu’à la 6G. Une par champion, 28 au Grand magasin (10 puissantes à 6 badges), 56 au sol à la place d’objets ordinaires | Demande de Florian, 16/12/2026 |
| 96 | Maître des capacités (attaques de maître 6G qui ne sont pas des CT, prix dans content/tutors.json) et Ressouvenir (500 ₽), à l’École de dresseurs | Demande de Florian, 16/12/2026 |
| 97 | Rival Lio : starter du vivier qui bat celui du joueur, fixé au premier combat (drapeau rival.starter, numéro du Pokédex) ; six rencontres liées aux Badges, la dernière après la Ligue | Demande de Florian, 16/12/2026 |
| 98 | Vivier des starters : Caninos, Goupix, Lixy, Stalgamin et Osselait retirés ; Charpenti, Élekid, Magby, Galekid, Rondoudou et Mélofée ajoutés (28). Rondoudou et Mélofée sans leur bébé. Une partie qui a un starter retiré garde son Pokémon | Demande de Florian, 16/12/2026 |
| 99 | Toute espèce non légendaire s’obtient, sauvage ou par évolution d’un sauvage. Les starters sauvages seulement dans des refuges qui demandent Surf, Cascade, Plongée ou la lave, chacun à ses moments | Demande de Florian, 18/12/2026 |
| 100 | Nouveaux biomes (jungle, mangrove, savane, bambous) reteintés depuis le pack à l’ouverture, arbres dessinés par le jeu | Les joueurs n’ont aucun pack à réimporter |
| 101 | 30 % des sauvages gardent leur première forme quels que soient les Badges | Sinon les formes de base deviennent introuvables en fin de partie |
| 102 | La nuit compte sous la mer mais pas sous terre ; les saisons comptent partout | Plus de diversité sans contredire le décor |
| 103 | Pack numéroté (`content/pack.json`, écrit dans le pack par `build-pack.ts`). Tout changement du contenu du pack ajoute une version ; on ne monte `minimum` que si le jeu ne marche plus sans. Trois niveaux : à jour, jouable avec la liste des manques, trop ancien. Packs d’avant la numérotation reconnus à leur contenu (versions 1 à 4) | Demande de Florian, 19/12/2026 |
| 104 | Stats des joueurs : résumés JSON dans un dépôt GitHub séparé et privé, jeton limité à ce dépôt et transporté par le pack (version 5), page `/admin/` | Florian, 19/12/2026 ; sans serveur (décision 2), et un jeton sur le dépôt du jeu donnerait accès au site publié |
| 105 | Classement public entre joueurs, avec leur accord. Ace : plus haut total de statistiques réelles de l’équipe. Le pseudo, l’équipe, les combats, l’argent et le lieu sont lisibles par qui a le pack | Demande de Florian, 19/12/2026 |
| 106 | Tout le monde figure au classement, sans accord à donner ni retrait possible ; le jeu annonce une fois ce qui est visible. Remplace l’accord de la décision 105 | Demande de Florian, 19/12/2026 |
| 107 | Multijoueur par code de salon de 5 lettres (sans I ni O), gardé par le navigateur et non par la sauvegarde ; sans code, salon commun ; les liens restent acceptés | Demande de Florian, 23/12/2026 |
| 108 | Revente au Masque : prix × 10 pour un légendaire, × 20 pour un fabuleux, × 30 pour un légendaire majeur, × 25 pour un chromatique, jusqu’à × 3 pour des IV parfaits ; 5 points de confiance au lieu de 1 pour un chromatique ou un légendaire. Écran dédié (grille, fiche, devis) | Demande de Florian, 26/12/2026 |
| 109 | Chromatiques : 1 sur 512 pour les sauvages visibles sur la carte, 1 sur 4 096 ailleurs (herbes, eau, pêche, dresseurs) ; Charme Chroma donné par Marya à la première victoire sur la Ligue (ou à la revanche pour une partie qui l’avait déjà battue), chance × 2. Réglages dans `content/chromatiques.json` | Demande de Florian, 26/12/2026 |
| 110 | Chat du salon (touche T ou bulle), jamais sauvegardé, 140 caractères. Exploits annoncés à tout le salon sans rien dévoiler : n-ième badge, n-ième légendaire capturé, Ligue vaincue, n-ième chromatique attrapé soi-même, palier de 50 espèces. Seul un code circule, chacun écrit le texte chez lui | Demande de Florian, 26/12/2026 |
