# DStory

Fork React d'[egon.io](https://egon.io) (Domain Storytelling Modeler).

## Stack

React 19 · Vite · TypeScript · [React Flow](https://reactflow.dev) (`@xyflow/react` v13) · Zustand · Mantine · Tailwind v4 · Lucide · Vitest

**Règle UI :** composants Mantine, styles via classes Tailwind, aucune règle CSS custom (`src/index.css` ne contient que des imports).

## Démarrer

Node 22 requis (`nvm use`).

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm test
pnpm lint
pnpm build
```

## Fonctionnalités

- Glisser acteurs et objets depuis la palette
- Déplacer, sélectionner, supprimer (Suppr / Backspace)
- Renommer au double-clic
- Zoom molette, pan, « tout afficher »
- Annuler / rétablir (⌘Z / ⌘⇧Z)
- Copier / couper / coller / dupliquer (⌘C, ⌘X, ⌘V, ⌘D) : par le presse-papiers système, d'une story à l'autre ; un cadre emmène son contenu, les numéros d'activité reprennent à la suite
- Flèche lâchée dans le vide : choix de l'icône, l'élément (du type opposé) est créé et relié, puis on saisit le verbe
- Couleurs (palette fixe de 9 teintes, lisibles en clair et en sombre) pour les acteurs, objets et cadres : bouton « Couleur » de la barre d'un élément, d'un cadre ou d'une sélection ; reprises à l'import egon (teinte la plus proche)
- Aligner / répartir une sélection multiple (barre au-dessus de la sélection)
- Grille magnétique (bouton du header, retenue dans le navigateur) : centres des éléments accrochés tous les 16 px
- Thème clair / sombre
- Activités (flèches courbes) : tirer depuis une poignée au survol, ou bouton « Connecter » de l'élément sélectionné puis clic sur la cible (Échap annule)
- Numérotation automatique des activités partant d'un acteur, éditable (numéros partagés possibles) ; verbe saisi à la création, double-clic pour modifier
- Jeu d'icônes par story (comme egon) : bouton « + » à côté des catégories Acteurs et Objets du travail de la palette, chaque icône (126, dont les 125 d'egon) proposée comme acteur, comme objet ou les deux, recherche en français ou par nom egon ; bouton « Changer l’icône » dans la barre d'un élément sélectionné (le type acteur / objet ne change pas)
- Contexte (palette) : cadres de groupe nommés et redimensionnables (clic sur l'outil puis tracer la zone, ou bouton « Encadrer » d'un élément ou d'une sélection — ⌘+clic ou lasso Maj+glisser) (déplacer un cadre emmène son contenu), annotations de texte reliables par un trait pointillé à un élément ou un cadre
- Export en image (bouton du header) : PNG (×2) ou SVG vectoriel léger (sans foreignObject, couleurs en hexadécimal), thème clair ou sombre rendu hors écran (sans changer l'affichage), fond transparent en option
- Import egon.io : fichiers `.egn` (v4), `.egn.svg` (y compris ceux d'egon 3.x) et anciens `.dst` via « Importer un fichier » ; les 125 icônes intégrées d’egon ont un équivalent Lucide (icône générique pour une icône personnalisée), en acteur comme en objet, coudes approximés en courbure, avertissements affichés (couleurs des activités et annotations, liaisons non reprises)
- Replay de la story (bouton ▶ du header) : étape par étape dans l'ordre des numéros (← / →, Échap pour quitter), ce qui n'est pas encore raconté est masqué et l'étape courante mise en avant ; lecture seule pendant le replay
- Stories enregistrées dans le navigateur (localStorage) : autosave + ⌘S, titre éditable dans le header, liste (ouvrir, renommer, dupliquer, supprimer) via le bouton dossier
- Dossiers de stories (un niveau, propres au navigateur, non exportés) : « Nouveau dossier » dans la liste, rangement par le menu « Déplacer vers », par glisser-déposer sur un dossier (ou sur « Toutes les stories » pour l'en sortir), et création / import directement dans le dossier ouvert ; supprimer un dossier propose de garder ses stories ou de les supprimer avec lui
- Règles : une activité relie toujours un acteur et un objet (pas d'acteur → acteur ni d'objet → objet) ; supprimer un élément retire ses activités (un seul ⌘Z restaure tout)

## Format de document

Une story est un JSON versionné (`format: "dstory"`, `version: 1`) avec `actors`, `workObjects`, `activities` et, en option, `groups`, `annotations`, `associations` et `iconSet` (la palette de la story ; déduite pour les anciennes stories), validé par un schéma Zod au chargement ([src/persistence/document.ts](src/persistence/document.ts)). Le même format sert à l'export/import de fichiers `.dstory.json` (menu « … » d'une story → Exporter, et « Importer un fichier » dans la liste ; si la story existe déjà : remplacer ou garder les deux).

## Déploiement (Cloudflare Pages)

DStory est un site statique : le build Vite (`dist/`) est servi tel quel, sans serveur. Les stories restent dans le navigateur de chaque visiteur (localStorage, propre au domaine du site).

1. Pousser le dépôt sur GitHub ou GitLab (privé accepté).
2. Dans le tableau de bord Cloudflare : **Workers & Pages → Créer → Pages → Connecter à Git**, puis choisir le dépôt.
3. Réglages du build :
   - Branche de production : `main`
   - Commande de build : `pnpm check` (lint, tests, puis build : rien n'est publié si un test échoue)
   - Répertoire de sortie : `dist`
   - Variable d'environnement : `NODE_VERSION` = `22` (pnpm est pris dans le champ `packageManager` de `package.json`)
4. Chaque push sur `main` publie le site sur `https://<projet>.pages.dev` ; chaque autre branche obtient une URL d'aperçu.

Les en-têtes HTTP (cache des fichiers du build, sécurité) sont dans [public/_headers](public/_headers).

## Licence

DStory est un logiciel libre, distribué sous **GNU GPL v3.0 ou toute version ultérieure** (`GPL-3.0-or-later`), comme [egon.io](https://github.com/WPS/egon.io) (GPL v3.0) dont il reprend le principe. Le texte complet est dans [LICENSE](LICENSE).

```
DStory — modélisation de Domain Storytelling
Copyright (C) 2026 Les contributeurs de DStory

This program is free software: you can redistribute it and/or modify it under the terms of
the GNU General Public License as published by the Free Software Foundation, either version 3
of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY;
without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
See the GNU General Public License for more details.
```

DStory ne reprend pas de code d'egon.io : seuls son format de fichier (pour l'import) et les noms de ses icônes sont utilisés. Les dépendances sont sous licences permissives compatibles (MIT, ISC, BSD) ; les icônes sont celles de [Lucide](https://lucide.dev) (ISC).
