# 001 Socle jouable
Statut : faite | Modèle : opus | Dépend de : rien

Une tranche complète : choix du départ, marche sur la map, sauvegarde, autres joueurs visibles.

## Validation
- Deux navigateurs se voient marcher. Couper l'un ne perturbe pas l'autre.
- Recharger la page reprend exactement au même endroit.
- Export puis import redonne la même partie. Un fichier invalide est refusé sans toucher à la partie.

## Journal
- 12/12 : fait. Le test à deux navigateurs a révélé une perte des derniers pas au rechargement, corrigée par une copie de sortie synchrone (`Store.writeOnExit`).
