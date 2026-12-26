# 005 Échanges et combats entre joueurs
Statut : faite (`src/net/trade.ts`, `src/battle/session.ts`) | Modèle : opus | Dépend de : 001, 004

- Interagir avec un joueur affiché, ou le choisir dans la liste : Échanger / Combattre.
- Combat : même simulation chez les deux joueurs avec la même graine. Chaque choix n'est envoyé qu'une fois les deux verrouillés. Si l'autre part, combat annulé sans conséquence.

## Retours du 26/12/2026
- Menu qui revenait tout seul au menu principal : chaque message de l'autre joueur relançait la boucle de l'écran, qui rouvrait le menu principal. Un sous-menu ouvert (attaques, équipe, abandon) reste ouvert.
- PV de l'équipe dans le menu « Pokémon » : ceux du combat (`BattleSession.live`), et non ceux de la copie figée de l'équipe.
- Abandon : confirmation dans le jeu (« Non, je continue » en premier) au lieu de la boîte du navigateur ; pendant l'attente, bouton « Abandonner le duel » en bas à droite.
- Méga en duel : la logique marche des deux côtés (vérifié par test). Il faut le Méga-Bracelet dans son propre sac pour avoir le bouton.
- Objets : l'équipe d'un duel est une copie, la sauvegarde n'est jamais réécrite ; Ceinture Force, baies, PV et PP reviennent. Le sac est refusé. `test/battle.test.ts` le vérifie même sans copie.
- `test/e2e/duel-menu.ts` (nouveau) : menu resté ouvert quand l'autre joue, PV du sortant, abandon confirmé pendant l'attente.
