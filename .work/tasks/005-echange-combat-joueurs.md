# 005 Échanges et combats entre joueurs
Statut : faite (`src/net/trade.ts`, `src/battle/session.ts`) | Modèle : opus | Dépend de : 001, 004

- Interagir avec un joueur affiché, ou le choisir dans la liste : Échanger / Combattre.
- Combat : même simulation chez les deux joueurs avec la même graine. Chaque choix n'est envoyé qu'une fois les deux verrouillés. Si l'autre part, combat annulé sans conséquence.
