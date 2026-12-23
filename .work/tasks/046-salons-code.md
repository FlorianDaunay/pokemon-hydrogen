# 046 Salons à code
Statut : **faite** le 23/12/2026, avis de Florian attendu | Modèle : opus

## Demande
« J'aimerais améliorer le multi. Idéalement, pas besoin de charger le jeu avec une url spécifique, plutôt un simple code à 4 ou 5 lettres, qui permettent de se connecter. »

## Fait
- `src/net/salon.ts` : codes de 5 lettres, sans I ni O (24 lettres, 8 millions de codes). Un code tapé est mis en majuscules, débarrassé des espaces, tirets et accents ; 4 à 12 caractères.
- Panneau Joueurs : code du salon en gros, « Copier », champ « Code d'un salon » et « Rejoindre », « Nouveau salon », « Salon commun », « Copier le lien ».
- Le navigateur garde le dernier salon (`localStorage`, clé `hydrogen.salon`) : on y revient au chargement suivant, sans lien. Sans code, salon commun (`hydrogen`), comme avant.
- Les liens `#salon=` et `?salon=` marchent toujours et deviennent le salon gardé. Un salon choisi dans le jeu efface le lien de l'adresse, sinon il reprendrait le dessus au rechargement.
- Rien dans la sauvegarde : le salon suit le navigateur, pas la partie.

## Contrôles
- `test/salon.test.ts` : forme des codes, codes tapés, anciens liens.
- `test/e2e/salon-code.ts` : Alpha crée un salon, Beta (venu par un vieux lien) tape le code en minuscules, ils se voient ; Beta recharge et reste dans le salon. Passé le 23/12 avec les vrais relais.
- `test/e2e/salon.ts` : un seul Edge, un contexte par joueur (deux Edge côte à côte se bloquaient sur ce PC). Les liens passent ; l'étape de la copie importée dépasse les délais sur ce PC en swiftshader, à relancer sur une machine plus rapide.

## Reste
- Pas essayé sur téléphone (`test/e2e/phone.ts` à relancer).
