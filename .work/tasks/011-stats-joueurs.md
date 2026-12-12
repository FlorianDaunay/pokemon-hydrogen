# 011 Statistiques des joueurs pour le développeur
Statut : idée, **pas prioritaire du tout** (demande de Florian, 12/12/2026) | Modèle : sonnet | Dépend de : 004, 010

Récapitulatif de tous les joueurs, pour Florian : temps de jeu, équipe, badges, Pokédex, quêtes, captures, combats gagnés et perdus, dernière connexion.

## À trancher le moment venu
- Le jeu n'a pas de serveur (décisions 2 et 3) : il faut un endroit où déposer les résumés. Pistes : petit service gratuit (Cloudflare Worker, Supabase), ou collecte en pair à pair quand Florian est connecté (rien à héberger, mais seulement les joueurs croisés).
- Envoyer un résumé, jamais la sauvegarde entière. Prévenir les joueurs, et ne pas bloquer le jeu si l'envoi échoue.

## Utile dès maintenant
Garder des compteurs dans la sauvegarde au fil des tâches (`playSeconds`, `dex` et `badges` existent déjà).
