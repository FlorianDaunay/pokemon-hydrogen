# 034 Légendaires : réflexion
Statut : **proposition, à valider par Florian**. Les lieux existent, aucun légendaire n'est encore placé.

## Principe
Peu, et chacun lié à un lieu déjà posé sur la carte. Trois manières de les rencontrer : un gardien immobile au bout d'une quête, un fuyard qui parcourt la région, un Pokémon caché qui demande une condition (nuit, orage, neige).

| Pokémon | Lieu | Comment | Déjà en place |
|---|---|---|---|
| Regirock, Regice, Registeel | Ruines du Canyon, Sanctuaire Gelé, Monts Métalliques | Une énigme gravée par lieu | Les gravures parlent des « trois géants » |
| Regigigas | À choisir | Avoir les trois géants dans l'équipe | |
| Heatran | Île de la Forge du Volcan | Traverser la lave, puis lui apporter un objet | L'île et la phrase de Vulcain |
| Celebi | Vieil arbre du Bois des Murmures | Quête dans le temps, avec Isotopia | L'arbre, la stèle, les rumeurs |
| Lugia | Temple de la Cité Engloutie | Réveil par un chant, après plongée | Le temple scellé et sa gravure |
| Kyogre | Temple des Abysses | Nuit de tempête | La statue et son inscription |
| Cresselia et Darkrai | Géode à Ciel Ouvert | Une nuit chacune, l'une répare ce que l'autre fait | La pierre « qui ressemble à la lune » |
| Spiritomb (rare, pas légendaire) | Tourbière Engloutie | Déjà présent la nuit, à 1 de taux | Oui |
| Créature du réacteur | Sous le Cratère | Fin de l'histoire. Zekrom ou Reshiram vont bien avec une énergie sans fin | La « lumière affamée » |

## Fuyards
Raikou, Entei et Suicune, libérés après la quête « Fission ». Leur lieu se calcule depuis l'heure, comme les champions : tous les amis cherchent au même endroit sans rien échanger. Ils fuient au premier tour, et leurs PV perdus sont gardés. Le Pokédex indique le lieu actuel une fois le Pokémon vu.

## Ce qu'il faut ajouter au jeu
1. Une commande de script `{ "wild": espèce, "level": n }` pour un combat unique, dont l'issue est retenue par un drapeau. Petit travail.
2. Les fuyards : lieu selon l'heure, fuite, PV gardés dans la sauvegarde (donc une migration). Travail moyen.
3. Une règle entre amis : chacun a les siens, comme pour les sauvages.

## Questions
- Les légendaires échangeables entre joueurs ?
- Reviennent-ils si on les met K.O. ? Par défaut : oui, après la victoire suivante sur la Ligue.
