# 010 Quêtes et scénario
Statut : en cours, première vague faite, **à valider par Florian** | Modèle : opus pour le scénario, haiku pour la saisie | Dépend de : 007

Team Atomic : une boss, 4 lieutenants, 6 capitaines, des sbires. Trame principale en parallèle des arènes, quêtes secondaires nombreuses et réalisables dans le désordre.

## Proposition de scénario
La boss veut offrir à Atomia une énergie sans fin, pour que plus personne n'ait froid. Elle y croit sincèrement. Son réacteur, sous le Cratère de l'Atome, se nourrit de l'énergie des Pokémon. Isotopia, la cité disparue, avait déjà réveillé cette « lumière affamée ».
1. **Réaction en chaîne** (partie 1, dès le départ) : trois capteurs volés, dans l'ordre que l'on veut, puis une lieutenante au Lac Central.
2. **Fission** (partie 2, 4 Badges) : deux capitaines aux Ruines et aux Sources, puis un transfuge au Cratère.
3. À écrire : ouverture du QG, les autres capitaines et lieutenants, la boss, la Ligue.

## Fait
- 11 quêtes (`content/quests.json`), 44 dresseurs (`content/trainers.json`), 90 personnages sur la carte (`tools/atomia/people.ts`, posés par `add-people.ts` sans toucher au reste de la carte).
- Commandes de script ajoutées : `take` (retire un objet), `money`, `mon` (offre un Pokémon).
- Personnages importants en `template`, nommés « ??? » : professeure, sbires, lieutenante, capitaines, transfuge.
- `test/content.test.ts` joue toutes les quêtes : finissables sans badge dans la partie 1, toutes avec 4 badges.

## Reste
- Jamais joué : rythme, difficulté des dresseurs, ton des dialogues.
- Panneaux, quêtes dans le souterrain, répliques selon l'heure ou la saison.
- 14/12/2026 : la Ligue, la prise d'otage de Métropole TV et les quêtes des légendaires sont écrites (fiches 033 et 034).
