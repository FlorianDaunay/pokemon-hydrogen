# Formats des ROMs (vérifiés sur les fichiers de `roms/`)

Les trois ROMs sont françaises et valides : Platine `CPUF`, SoulSilver `IPGF`, Blanche `IRAF`. Elles sont reconnues par leur code interne, pas par leur nom.
Lecteurs : `tools/rom/nds.ts` (fichiers, NARC, LZ77), `sprites.ts` (2D), `model.ts` (3D).

## Platine
- Sprites de combat `poketool/pokegra/pl_pokegra.narc` : 6 fichiers par Pokémon (n° national x 6) : dos F, dos M, face F, face M, palette normale, palette shiny. 160x80 = 2 poses. Un seul fichier de sexe peut être présent (l'autre est vide).
- Personnages `data/mmodel/mmodel.narc` (BTX0, une texture par pose).
- Maps `fielddata/land_data/land_data.narc` : 32x32 cases. Permissions u16, bâtiments (48 octets), modèle NSBMD, hauteurs BDHC.
- Textures de terrain `fielddata/areadata/area_map_tex/map_tex_set.narc`. Bâtiments `fielddata/build_model/build_model.narc` (textures incluses).
- Textes `msgdata/pl_msg.narc`.

Une case = 16 unités. Origine d'un modèle de map en son centre.

## SoulSilver
- Sprites de combat `a/0/0/4`, même format que Platine. Textes `a/0/2/7`.
- Pokémon suiveurs `a/0/8/1` : BTX0 de 8 poses, palettes `tsure_poke0` normale et `tsure_poke1` shiny. Le n°1 est à l'index 297, l'ordre comporte des formes et des femelles en plus (table à établir).

## Blanche
- Sprites `a/0/0/4` : 20 fichiers par Pokémon. 0 face, 9 dos (96x96, LZ77), 18 palette normale, 19 palette shiny. 1 et 10 sont les femelles si présentes. 2 à 8 et 11 à 17 sont les morceaux animés.
- Pas de Pokémon suiveurs 5G dans Blanche : source externe nécessaire.
