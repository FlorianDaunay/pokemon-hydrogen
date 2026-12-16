# 041 Écran VS des grands combats
Statut : **faite** le 16/12/2026, avis de Florian attendu | Modèle : opus

## Demande
« Je veux l'animation au lancement d'un combat contre un perso important, le VS avec une image des persos ! Il va falloir que tu génères les personnages dans un pixel art plus détaillé, comme dans les jeux. » (capture d'un écran VS envoyée en exemple).

## Fait
- `src/world/portrait.ts` : buste de 64 × 64 dessiné à partir de la même allure que le personnage de la carte (coupe, longueur, yeux, signes, barbe, haut, épaules, insigne, cape, coiffe, lunettes et masques, cou). Formes simples ombrées en trois tons, lumière en haut à gauche, trait au bord de chaque pièce, contour. Aucune image importée.
- `look.ts` exporte `inks()`, les teintes communes au sprite et au portrait.
- Joueur : `portrait` dans chaque entrée de `content/protagonists.json` (allure proche, pas une copie des héros d'origine, et la couleur de chaque zone choisie par le joueur), `outfitLook()` dans `outfit.ts`.
- `content/versus.json` : classes concernées (Champion, Conseil 4, Maître, Boss, Capitaines et Lieutenants Atomic, le Masque, Gardien du Sanctuaire). Il faut aussi une allure dans `characters.json` : le Gardien (planche du pack `ss137`) n'a donc pas d'écran VS pour l'instant. Les coupes du Stade et les revanches en profitent (même classe).
- `src/ui/versus.tsx` : deux bandes qui se croisent (adversaire en haut, couleur la plus vive de sa tenue ; joueur en bas), lignes de vitesse, portraits qui glissent, « VS » en pixels qui s'écrase avec un éclair et le son de coup fort. 2,6 s, un clic ou une touche l'abrège. Branché au début de `BattleView`, avant les premiers messages.

## Vérifié
- `test/portrait.test.ts` : les 38 personnages et les 8 apparences du joueur, liste des grands dresseurs.
- `test/e2e/versus.ts` : combat de Natalia, captures de l'animation, combat qui enchaîne, clic qui abrège.

## À voir
- Portraits de face seulement. Une pose de trois quarts ou un bras levé comme dans l'exemple demanderait un second dessin par pièce.
