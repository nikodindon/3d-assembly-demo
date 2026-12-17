# 3D Assembly Demo

Démonstration interactive d'assemblage 3D dans le navigateur, construite avec [Three.js](https://threejs.org/).

## Fonctionnalités

- Scène 3D temps réel avec éclairage et ombres douces
- Contrôles orbite / zoom / panoramique à la souris
- Curseur d'éclatement : faites glisser pour séparer les pièces, ou utilisez les boutons **Assembler** / **Éclater**
- Sélection de pièces au clic (dans la scène ou dans la liste latérale) avec fiche descriptive
- Interface en français, responsive (panneau latéral sur desktop, dessous sur mobile)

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
index.html   Page principale + import map Three.js
main.js      Scène, pièces, interactions (Three.js)
style.css    Interface utilisateur
```

## Licence

MIT
