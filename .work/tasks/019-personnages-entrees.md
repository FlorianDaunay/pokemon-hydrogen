# 019 Personnages de SoulSilver et de Blanche, entrées du souterrain
Statut : **faite** | Modèle : opus

Demande de Florian : intégrer SoulSilver et une sélection de Blanche, libérer le passage de Bourg Hydrogène, plus de trous au milieu du terrain.

## Personnages
- `ss<n>` : 95 personnages de SoulSilver absents de Platine (doublons exacts et objets écartés). `bl<n>` : 75 de Blanche, liste `WHITE` dans `tools/rom/build-pack.ts`, poses remises dans l'ordre de Platine.
- Tous proposés dans l'éditeur. 35 habitants et dresseurs rhabillés : Blanche surtout à la Métropole et dans l'est. Les silhouettes `template` ne changent pas.
- 11 habitants cachés derrière un bâtiment ont été déplacés (contrôlé par test).

## Entrées
- `tools/atomia/entrees.ts` (ajout unique, déjà appliqué) : 5 grottes et une arche en pierre creusées dans un relief boisé, station des eaux à la Métropole, sorties éclairées dessous.
- Modèles `grotte`, `aqueduc`, `station` dans `content/props.json`. Une bouche se pose contre une paroi d'au moins deux niveaux.

## Reste
- Le pack a changé : redistribuer `hydrogen.pack`.
