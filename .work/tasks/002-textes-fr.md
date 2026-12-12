# 002 Textes français
Statut : faite | Modèle : sonnet | Dépend de : rien

Extraire les noms officiels français depuis les ROMs, sans source externe.

## Fichiers
Créer uniquement `tools/rom/text.ts` et `tools/rom/extract-names.ts`. Ne modifier aucun autre fichier. Lire d'abord `.work/refs/rom-formats.md` et `tools/rom/nds.ts`.

## Spécification
- `text.ts` : `readGen4Messages(b: Buffer): string[]` (Platine, `msgdata/pl_msg.narc`) et `readGen5Messages(b: Buffer): string[]` (Blanche, `a/0/0/2`). Formats chiffrés documentés publiquement. Accents français corrects, y compris É, é, è, ê, ç, ï, œ, ♂, ♀, apostrophe.
- `extract-names.ts`, lancé par `node tools/rom/extract-names.ts` : écrit `packs/data/names-fr.json` :
  `{ "species": string[], "moves": string[], "items": string[], "abilities": string[], "natures": string[], "types": string[], "moveDescriptions": string[] }`
- Index = numéro national ou identifiant interne du jeu, l'index 0 est une entrée vide. Source : Blanche pour tout (elle couvre les 649 Pokémon, 559 attaques, 164 talents).
- TypeScript effaçable seulement, imports avec extension `.ts`, aucune dépendance.

## Validation
species[1]="Bulbizarre", [6]="Dracaufeu", [25]="Pikachu", [133]="Évoli", [495]="Vipélierre", [498]="Gruikui", [501]="Moustillon", [649]="Genesect". moves[1]="Écras'Face", moves[33]="Charge". abilities[65]="Engrais". Au moins 650 espèces et 560 attaques. Ne coder en dur aucun de ces noms dans l'extracteur.

## Journal
- 12/12 : fait par sonnet, valeurs de contrôle conformes. Le lecteur 4G n'est pas validé sur les noms d'espèces.
