# 021 Interfaces en icônes
Statut : **faite**, avis de Florian attendu | Modèle : opus

Demande de Florian : trop de texte, pas assez d'icônes ni d'organisation.

- Pack : `icone/mon/<n>.png` (649 Pokémon, deux poses) et `icone/objet/<n>.png`, tirés des ROMs. Descriptions des objets et des talents dans `names-fr.json`.
- `src/ui/icons.tsx` : dessins au trait des menus, symboles de types, catégories, statuts. `src/ui/party.tsx` : équipe, boîtes, fiche. `src/ui/bag.tsx` : sac et boutique par poches (`pocket` dans `src/game/bag.ts`).
- Équipe toujours visible à gauche, lieu et météo en bas à gauche, quêtes triées avec étapes, carte de dresseur dans Sauvegarde, touches dans Options, légende de la carte.

## Reste
- Éditeurs : gardés tels quels.
- Pas de glisser-déposer pour l'ordre de l'équipe : seulement « Mettre en tête ».
