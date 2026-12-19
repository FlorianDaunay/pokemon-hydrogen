# 030 Région à explorer : forêt, lieux cachés, villes, port, fonds
Statut : **faite en première version**, à jouer par Florian

Scripts à usage unique, déjà passés, dans l'ordre : `detours.ts`, `sylve.ts`, `horsroute.ts`, `cites.ts`, `ruines.ts` (dossier `tools/atomia/`). Ils s'appuient sur `carve.ts`, qui refuse d'écrire si une case devient inaccessible ou si un garde est contourné. La carte a ensuite été retouchée : **ne pas relancer ces scripts ni `generate.ts`.**

- 57 tronçons de route sur 75 serpentent.
- **Bois des Murmures**, vraie forêt sombre : sentiers, clairières, vieil arbre, stèle, 5 dresseurs.
- Dix lieux hors des routes : Cerisaie Oubliée, Bois Irradié, Salar Rose, Ruines du Canyon, Sanctuaire Gelé, Dédale Calcaire, Géode à Ciel Ouvert, Tourbière Engloutie, Crique des Contrebandiers, Forge du Volcan (île au milieu d'un lac de lave). Plus 46 clairières avec objets.
- Quatre biomes nouveaux et rares, avec leurs Pokémon : sylve, cerisaie, lueur, salar.
- Une place avec un monument et des décors propres à chaque ville. Port Alluvial : bassin, jetées, bateaux, grue, plage, phare.
- Plus de nageur à terre. 11 dresseurs nagent dans la mer et les lacs, et repèrent le joueur dans l'eau.
- Sous la mer : **Cité Engloutie** (entre les marais, le lac et la rivière) et **Temple des Abysses** (au nord).

## À savoir
- Un raccourci menait à la Ligue avec 4 Badges seulement : fermé, contrôlé par test.
- La musique de la forêt et les sols des nouveaux biomes sont dans le pack : **il faut redonner `packs/hydrogen.pack` à tout le monde.**
- 19/12 : escalier de deux volées à la Crique des Contrebandiers (438-439, 298-299) et sentier jusqu’à celui du nord. Vol et la carte posent sur la plage du bas, d’où l’on ne remontait pas à pied. Contrôlé par `test/zones.test.ts`.
