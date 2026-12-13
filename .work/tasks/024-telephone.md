# 024 Interface sur PC et téléphone
Statut : **faite**, jamais essayée sur un vrai téléphone | Modèle : opus

Demande de Florian : le jeu doit se jouer sur PC et sur téléphone. Priorité à l'interface, commandes tactiles ensuite.

- `src/ui/style.css` : règles par taille (≤ 900 px, ≤ 640 px, hauteur ≤ 520 px). Téléphone couché : combat en deux colonnes, scène à gauche et boutons à droite. Grilles toujours en `minmax(0, 1fr)`, sinon un texte long fait déborder la page.
- `src/ui/battle.tsx` `size()` : échelle entière si elle remplit au moins 90 % de la place, sinon échelle libre.
- `src/world/scene.ts` : zoom du monde choisi pour garder environ 10 cases en largeur.
- `src/ui/pad.tsx` : croix (on peut glisser d'une direction à l'autre), Courir, Action. Visible seulement sur écran tactile, hors menu, dialogue et combat.
- Combat : nombre de Pokémon de l'adversaire (dresseur ou joueur), PV et statut de ceux déjà vus ; les autres restent en Poké Ball fermée. Bouton Options (musique) pendant le combat.

## Vérifié
`test/e2e/phone.ts` : 8 tailles, du 360×640 au 1500×900. Rien ne déborde dans les menus, la boutique et le combat ; croix et bouton Action utilisés en tactile simulé. À relancer après tout changement d'interface.

## Reste
- Essai sur un vrai téléphone : il faut une adresse en https (le jeu utilise `crypto.randomUUID`), donc publier sur GitHub Pages.
- Import du pack de graphismes depuis un téléphone : jamais essayé.
