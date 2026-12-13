# 020 Biomes des profondeurs, Métropole, Dorsale
Statut : **faite**, à jouer par Florian | Modèle : opus

Demande de Florian : des biomes différents sous l'eau et sous terre, une Métropole qui soit une grande ville, des petites zones dans la Dorsale, monter en haut, des ponts suspendus au-dessus des postes.

- Biomes : `tools/rom/biomes.ts` (textures) et `tools/atomia/habillage.ts` (peint les deux maps, relançable). Fonds : récif, varech, abysses, fumeurs, glaces, géode, vase. Sous terre : givre, mine, magma, racines, bunker, égouts. Chacun a ses Pokémon, son ambiance et son décor de combat.
- Métropole : `tools/atomia/metropole.ts` (déjà appliqué). Grands bâtiments, stade, parc, place, 7 habitants. Les portes des nouveaux bâtiments sont fermées.
- Dorsale : `tools/atomia/dorsale.ts` (déjà appliqué). Sentier de crête, huit zones, trois ponts (`decks` dans la map). La carte n'a pas été agrandie.
- Une case de pont a deux étages : `up` dans `game.ts`. La sauvegarde ne le retient pas : on repart sur le pont.
- Copies d'avant chaque étape dans `packs/copies/`.
