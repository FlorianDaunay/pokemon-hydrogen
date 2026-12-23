# 036 Rejoindre la Team Atomic
Statut : **faite en première version** le 15/12/2026, à jouer par Florian (reportée le 14/12, lancée le 15/12)
Modèle : opus

## À quel point est-ce compliqué ?
- **Faisable sans tout casser** si l'on rejoint la Team comme *infiltré* : l'histoire principale ne change pas, la fin reste la même. Moyen.
- **Lourd** si l'on devient vraiment méchant : il faut une deuxième fin, et réécrire la Ligue et les dialogues de nombreux habitants.

Recommandation : l'infiltration, avec un choix moral à la fin (livrer Irida, ou la convaincre). Irida est sincère : le jeu peut faire douter sans changer de camp.

## Comment ça marcherait
1. **Entrée** : après « Réaction en chaîne », un recruteur à la Crique des Contrebandiers (les contrebandiers vendent déjà « à un type masqué »).
2. **Rangs** : recrue, sbire, capitaine, lieutenant au maximum. Des points, gardés dans les drapeaux de la sauvegarde, donc sans nouveau format.
3. **Vente de Pokémon** : prix selon l'espèce, le niveau et les IV, sur le modèle des commandes de script existantes. Prévoir : jamais le dernier Pokémon de l'équipe, confirmation obligatoire, sauvegarde de secours avant.
4. **Demandes** : « cherche un Carchacrok femelle, niveau 50 ou plus ». Tirées selon l'heure, les mêmes pour tous les amis. Réutilisables ailleurs, par exemple par un éleveur honnête.
5. **Missions** : voler un relevé, escorter une caisse, battre un capitaine rival.

## Ordre conseillé
Les demandes d'abord : utiles seules, sans toucher à l'histoire. Puis la vente, puis les rangs et les missions.

## Fait (15/12/2026)
Version infiltrée : la trame principale ne change pas.
- **Le Masque** (Silas), à la Crique des Contrebandiers (438,293), recrute après « Réaction en chaîne ». Son comptoir : commandes du jour, revente, marché noir (Sbire et plus), missions.
- **Commandes du jour** (`content/atomic.json`) : une par palier (petite, grosse, spéciale ; 2, 4 ou 8 points ; 900, 2 800 ou 9 000 ₽), tirées selon la date locale, les mêmes pour tous les amis. Une livraison par palier et par jour.
- **Revente** : prix selon le cube du total des stats de base, le niveau, les IV, ×4 si chromatique, +25 % pour un Capitaine. 1 point.
- **Garde-fous** : jamais le dernier Pokémon en forme, jamais celui promis dans un échange, double confirmation (« Non » en premier), l'objet tenu revient dans le sac. Les copies de secours quotidiennes de la sauvegarde restent la seule façon de revenir en arrière.
- **Rangs** (drapeaux `atomic.points` et `atomic.rang`, pas de changement de format) : Recrue, Sbire (10 points + voler le relevé de la professeure, ou tout lui avouer et rapporter un faux), Capitaine (30 points + battre Vesna), Lieutenant (60 points).
- **Fin** : Silas avoue financer le réacteur d'Irida à son insu. Si le relevé était faux, il se bat. Choix : garder le réseau (commandes +50 %) ou le livrer à la police (prime de 15 000 ₽, le Masque disparaît).
- Irida reconnaît la recrue du Masque au quartier général.
- Moteur : commandes de script `order` et `sell`, `{rang}` et `{points}` dans les textes, suiveur rafraîchi quand l'équipe change.
- Fichiers : `src/game/atomic.ts`, `content/atomic.json`, `tools/atomia/infiltre.ts` (une seule fois), `test/atomic.test.ts`, `test/e2e/atomic.ts`.

## Musiques (23/12/2026)
- `content/music.json` : `classBattle` et `classVictory` (combat et victoire par classe de dresseur), modifiables dans l'onglet Musique de l'éditeur.
- Repéré : `pl.EYE_GINGA` pour sbires, capitaines et lieutenants ; `pl.THE_AKAGI` pour le Boss et le Masque, qui joue aussi pendant leur discussion d'avant combat.
- Combats : sbires `ss.GS_VS_ROCKET`, capitaines et lieutenants `pl.BA_GINGA3`, Masque `pl.BA_GINGA`, Boss `pl.BA_AKAGI`. Victoires : `pl.WINGINGA`, Boss `pl.WINAKAGI`.
- QG (tous les étages) : `pl.D_AGITO`.
- Avec un pack sans ces morceaux, la musique commune joue à la place. Jamais écoutés par un humain.
- Une scène de la Team sans dresseur à combattre (recrutement par le Masque) garde la musique du lieu.

## Pas encore fait
- Missions « escorter une caisse » et « voler un relevé » ailleurs que chez la professeure.
- Uniforme de la Team pour le joueur.
- Vendre un Pokémon des boîtes (seule l'équipe est proposée).
- Équilibrage : revendre des Rattata attrapés rapporte plus que la Poké Ball. Voulu (côté obscur), à surveiller.
