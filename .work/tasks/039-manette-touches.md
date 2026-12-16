# 039 Manette et touches réglables
Statut : **faite** le 16/12/2026, à essayer par Florian avec une vraie manette | Modèle : opus

## Demande de Florian (16/12/2026)
Brancher une manette (Switch, Xbox, PS, peu importe), détectée, et pouvoir changer les commandes, clavier compris.

## Fait
- `src/input/controls.ts` : actions (haut, bas, gauche, droite, valider, retour, courir, vélo), touches et boutons par défaut, réglages gardés dans ce navigateur (`localStorage`, clé `hydrogen.commandes`), hors de la sauvegarde : aucune migration.
- Clavier : une touche changée est traduite, avant tout autre écouteur, en la touche d'origine de son action ; une touche retirée est avalée. Avec les réglages d'origine, rien ne change. Courir se lit dans `isHeld('run')` (`game.ts`), plus dans `shiftKey`.
- Manette (API Gamepad, disposition standard) : détectée au premier appui, message « Manette Xbox détectée ». Croix et stick gauche, A valide, B revient, Start ouvre le menu, X court, Y vélo. Noms des boutons selon la marque (Xbox, PlayStation, Switch, par leur place). Dans les menus et sur l'écran titre, la croix déplace la sélection (cadre doré) et A clique ; en combat et dans les questions, elle passe par la navigation clavier existante. Répétition de la croix maintenue.
- Options : tableau des actions, touches et boutons ; « + » puis appuyer pour ajouter, « × » pour retirer, « Rétablir les touches d'origine ». Une touche donnée à une action quitte les autres.

## Vérifié
- `test/controls.test.ts` (traduction, attribution, relecture de réglages abîmés, marques).
- `test/e2e/pad.ts` : fausse manette Xbox : détection, écran titre à la croix, marche, Start et B, touche L ajoutée au clavier, gardée après rechargement, puis rétablie. `test/e2e/battle.ts` repasse (clavier inchangé).
