# Organisation du travail

- `STATE.md` : tableau d'avancement, à lire en premier.
- `DECISIONS.md` : choix validés et leurs raisons. Ne pas les rediscuter sans raison nouvelle.
- `QUESTIONS.md` : ce qui attend une réponse de Florian, avec la valeur par défaut utilisée en attendant.
- `refs/` : connaissances durables (formats des ROMs, sources de sprites).
- `tasks/NNN-nom.md` : une fiche par tâche.

## Fiche de tâche

En-tête : `Statut` (à faire, en cours, bloquée, faite), `Modèle`, `Dépend de`. Puis : objectif, fichiers concernés, spécification, critères de validation, journal.

## Choisir le modèle

| Niveau | Pour quoi |
|---|---|
| haiku | Saisie ou transformation de contenu, format fourni, aucun choix à faire |
| sonnet | Tâche isolée, spécification et critères de validation complets |
| opus | Architecture, sauvegarde, réseau, format de données, game design, débogage difficile |

Une tâche n'est confiée à un modèle léger que si elle est **non ambiguë**, touche des **fichiers qu'aucune autre tâche en cours ne modifie** et possède une **validation exécutable**. L'agent léger ne modifie pas `STATE.md` : le modèle principal relit, vérifie, puis met à jour le tableau.
