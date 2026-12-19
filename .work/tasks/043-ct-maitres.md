# 043 CT, Maître des capacités et Ressouvenir
Statut : **faite** le 16/12/2026, à jouer par Florian | Modèle : opus

## Demande
« CT, PNJ capacité & souvenir, puis rival. » (le rival : tâche suivante)

## Fait
- Les 92 CT de Platine (`ct01` à `ct92` dans `content/items.json`), mêmes numéros et icônes que le pack. Elles ne s'usent pas. Compatibilité des machines seulement (`machines()` dans `mons.ts` : sources `nM` jusqu'à la 6G, pré-évolutions comprises). Les CS gardent la compatibilité large d'avant.
- Poche « CT et CS » dans le sac, triée par numéro. Une seule par sac : pas de lot de dix, pas de rachat, pas de revente (`single()` dans `bag.ts`).
- Où les trouver (`tools/atomia/ct.ts`, lancé une fois) :
  - une par champion, après le badge, dans son thème : Tomberoche, Bombe Beurk, Éco-Sphère, Ball'Ombre, Vampipoing, Rayon Chargé, Luminocanon, Dracochoc ;
  - Grand magasin, 1er étage (vendeur gardé par `magasin.fin`) : 18 utilitaires (2 000 à 3 000 ₽), et 10 puissantes (Laser Glace, Tonnerre, Lance-Flammes, Blizzard, Fatal-Foudre, Déflagration, Ultralaser, Giga Impact, Séisme, Clonage ; 7 500 à 10 000 ₽) à partir de 6 badges ;
  - les 56 autres au sol, à la place d'objets ordinaires (potions, Balls, perles…), classées par force : statuts et petites attaques là où les sauvages sont faibles, les fortes dans les fonds, les temples et la Route Victoire (Explosion).
- École de dresseurs de la Métropole : le Maître des capacités (`{"tutor": true}`) enseigne 56 attaques de maître de la 6G qu'aucune CT ne donne (2 000 à 10 000 ₽, `content/tutors.json`), et le Ressouvenir (`{"remind": true}`) les attaques par niveau jusqu'au niveau actuel, pré-évolutions comprises, pour 500 ₽. Choix du Pokémon dans l'équipe, de l'attaque à oublier par question ; rien n'est payé si on renonce.
- Wiki : la CT de chaque arène dans sa récompense, un paragraphe « CT et attaques » dans les règles.

## Vérifié
- `test/teach.test.ts` : 92 CT placées une seule fois chacune, prix seulement au magasin, compatibilité machine, pas de rachat, CT des 8 champions, Maître (achat, refus, argent manquant), Ressouvenir.
- `test/e2e/ct.ts` : rayon (×1 seulement, désactivé une fois achetée), poche du sac, listes du Maître et du Ressouvenir à l'écran.

## À voir
- Placement au sol estimé d'après le niveau des sauvages du lieu : une bonne partie de la région a le niveau de la prairie, donc beaucoup de CT de statut tôt. À retoucher à la main si une CT tombe trop tôt.
- Le Maître et le Ressouvenir ne proposent que l'équipe, pas la boîte.
- 19/12 : 11 CT posées au sol avaient gardé la quantité de l’objet remplacé. Corrigé, limité à 1 par `quests.ts`, et le sac n’affiche plus de quantité pour les CT et CS (les anciens sacs à 2 ou 3 exemplaires restent valables, sans effet).
