# 044 Lio, le rival
Statut : **faite** le 16/12/2026, à jouer par Florian | Modèle : opus

## Demande
« CT, PNJ capacité & souvenir, puis rival. »

## Fait
- Lio (le lithium, après l'hydrogène du joueur et l'hélium d'Hélia) : ami d'enfance, part le même jour. Allure faite au générateur (`characters.json`, blouson bleu, casquette, sac à dos), classe « Rival » ajoutée à l'écran VS.
- `src/game/rival.ts` : au premier combat, il choisit dans le vivier des starters celui qui bat le starter du joueur sans craindre ses attaques de type (à défaut, qui le bat seulement, puis qui résiste à ses attaques : rien ne bat Pikachu dans le vivier). Choix tiré d'après l'identifiant de la partie, puis gardé dans le drapeau `rival.starter` (numéro du Pokédex). Le starter du joueur est son plus ancien Pokémon du vivier, évolué ou rangé dans la boîte compris ; à défaut (starter retiré du vivier), son premier Pokémon. Son starter évolue avec les niveaux ; pour une pierre, l'amitié ou un échange, au niveau 30 et 10 niveaux après l'évolution précédente (Élekid : Élektek à 30, Élekable à 40).
- Dans `trainers.json`, la place `"starter": true` d'une équipe est remplacée par son starter (`withStarter` dans `meetTrainer`). L'espèce écrite (Bulbizarre) ne sert qu'à l'éditeur.
- Six rencontres (`tools/atomia/rival.ts`), chacune après la précédente. Il défie le joueur qui passe devant lui (portée 4) et s'en va une fois battu :
  1. devant le laboratoire d'Hélia, au Quartier Atome-Sud (N. 6) ;
  2. Rive du Lac Central, à 2 Badges (N. 25 à 27) ;
  3. Valence, à 4 Badges (N. 35 à 38) ;
  4. Observatoire de la Dorsale, à 6 Badges (N. 45 à 48) ;
  5. devant la Porte de la Ligue, à 8 Badges (N. 57 à 61), avec Rappels Max et Guérisons ;
  6. Bourg Hydrogène, après la victoire à la Ligue (N. 67 à 71), sans défi : on lui parle.
  Équipe : Colombeau/Déflaisan, Géolithe/Gigalithe, Escroco/Crocorible, Incisache/Tranchodon, Lugulabre (à 8 Badges), et son starter en dernier, au niveau de l'as de l'arène suivante. Un joueur en avance le trouve plus fort (même courbe que les autres dresseurs).

## Vérifié
- `test/rival.test.ts` : starter qui bat chacun des 28 du vivier (ou y résiste), choix gardé, starter du joueur retrouvé, évolutions, rencontres une à la fois dans l'ordre.
- `test/e2e/rival.ts` : écran VS de Lio, combat lancé, choix retenu (Gobou contre Salamèche, par exemple).

## Vivier changé le 16/12
Retirés : Caninos, Goupix, Lixy, Stalgamin, Osselait. Ajoutés : Charpenti, Élekid, Magby, Galekid, Rondoudou, Mélofée (sans leur bébé ; leurs traits donnent plus de « givre », devenu rare au quiz).

## À voir
- Lio ne se déplace pas jusqu'au joueur : il le défie de loin, comme les autres dresseurs.
- Pas de revanche répétée après la sixième rencontre.
