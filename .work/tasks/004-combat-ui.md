# 004 Écran de combat
Statut : faite | Modèle : opus | Dépend de : 001, 002, 003

Écran style Platine branché sur `src/battle/engine.ts`. Sauvages et dresseurs, puis objets, capture, expérience, montée de niveau, évolution.

Difficulté connue : `@pkmn/sim` ne gère ni capture, ni objets du sac, ni expérience. Ces actions consomment le tour du joueur et doivent être ajoutées dans l'enveloppe.

## Journal
- 12/12 : sauvages, dresseurs, capture, sac, boutique, expérience, EV, bonheur, attaques apprises, évolutions, défaite. Code : `src/battle/`, `src/game/`, `src/ui/battle.tsx`. Contenu : `content/{encounters,trainers,items,shop}.json`.

## Non fait
Combats doubles, CT, pêche et surf, sons.

## Attaque apprise en plein combat (26/12/2026)
Bug signalé par Florian : après une montée de niveau avec une nouvelle attaque, le menu montrait encore l'ancienne, refusée par le simulateur. Cause : le simulateur avait déjà préparé la demande du tour suivant avant la distribution de l'expérience. `BattleEngine.sync` refait cette demande. `test/battle.test.ts` : l'attaque apprise se choisit, l'oubliée est refusée.

## Précision des attaques (26/12/2026)
Sur chaque carte d'attaque (combat, fiche, CT, apprentissage, comptoir) : puissance, puis précision avec une mire (« 70 % », « ∞ » pour une attaque qui ne rate jamais ; rien pour une attaque de statut sûre). Sur téléphone, la ligne passe à la ligne si besoin (`test/e2e/phone.ts`).
