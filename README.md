# 3D Assembly Demo

Démonstration interactive d'assemblage 3D dans le navigateur, construite avec [Three.js](https://threejs.org/).

> 🦩 **Nouveau** : [Pélican à vélo — Côte sauvage](pelican.html) — un pélican pédale le long d'une route côtière animée (pédalage procédural par cinématique inverse, ailes sur le guidon, cycle jour/nuit, mer en shader, mouettes, interactions sonores). Ouvrez `pelican.html`.

## Fonctionnalités

### Démo d'assemblage

- Scène 3D temps réel avec éclairage et ombres douces
- Contrôles orbite / zoom / panoramique à la souris
- Curseur d'éclatement : faites glisser pour séparer les pièces, ou utilisez les boutons **Assembler** / **Éclater**
- Sélection de pièces au clic (dans la scène ou dans la liste latérale) avec fiche descriptive
- Interface en français, responsive (panneau latéral sur desktop, dessous sur mobile)

### Démo pélican (`pelican.html`)

- Pélican modélisé from scratch (corps, cou en chaîne bezier, bec avec poche, ailes, pattes)
- Pédalage par cinématique inverse : les deux pieds suivent les pédales, les ailes tiennent le guidon
- Roues et pédalier entraînés par la vitesse, inclinaison et balancement naturels
- Décor vivant : mer en shader (vagues, écume, reflets du soleil), plage, palmiers, rochers, fleurs, mouettes, nuages, bouées
- Cycle jour/nuit complet (curseur heure + mode automatique) : ciel, brouillard, étoiles, phare du vélo
- 4 caméras (Suivi, Bord, Cinéma, Libre), effets de vitesse (particules, FOV dynamique)
- Interactions : clic sur le pélican (cri + animation du bec), sonnette (son + hochement de tête), vitesse au clavier

## Lancement

Aucune étape de build. Three.js est chargé via CDN (connexion internet requise) :

```bash
npx serve .
# ou
python3 -m http.server 8000
```

Puis ouvrez http://localhost:8000 dans votre navigateur.

## Structure

```
index.html    Démo d'assemblage + import map Three.js
main.js       Scène d'assemblage (Three.js)
style.css     Interface de la démo d'assemblage
pelican.html  Démo pélican à vélo (HUD + styles)
pelican.js    Scène pélican : vélo, personnage, IK, shaders, cycle jour/nuit
```

## Licence

MIT
