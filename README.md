# Site personnel et registre des théories infirmières

Site statique en deux parties : une page personnelle académique et, adossé à elle, un
registre francophone des théories infirmières (221 entrées au départ).

Aucune dépendance, aucun framework. `node build.js` génère `dist/`.

## Structure

```
site.config.json      domaine, identité, version et licence du registre
content/profil.json   biographie, axes de recherche, affiliations
content/travaux.json  publications
content/interventions.json  conférences, communications, posters, thèmes d'intervention
data/theories.json    LE registre — une entrée par théorie
data/taxonomies.json  les 4 niveaux d'abstraction et les 14 phénomènes
src/styles.css        feuille de style unique
src/registre.js       filtrage et rendu du registre côté navigateur
build.js              génère dist/
dist/                 sortie — ne pas éditer à la main, ne pas versionner
```

## Démarrer

```bash
node build.js                    # génère dist/
python3 -m http.server -d dist   # prévisualiser sur http://localhost:8000
```

## À faire avant la mise en ligne

1. **`site.config.json`** — renseigner `domaine`, `courriel_registre` (adresse dédiée,
   distincte de l'adresse personnelle) et `orcid`. Laisser `baseUrl` vide pour un
   déploiement à la racine du domaine.
2. **`content/travaux.json`** — remplacer les deux entrées d'exemple par les
   références réelles, puis supprimer les exemples.
3. **`content/profil.json`** — relire la biographie : c'est un point de départ rédigé
   à partir d'éléments de contexte, pas un texte validé.
4. **Zenodo** — relier le dépôt, publier une première version, reporter le DOI obtenu
   dans `site.config.json` et dans `CITATION.cff`.

## Schéma d'une entrée du registre

```json
{
  "id": 1,
  "nom": "Patterns of Knowing in Nursing",
  "auteurs": "Barbara A. Carper",
  "annee": 1978,
  "niveau": "philosophie",
  "niveau_code": "P",
  "phenomene": "epis",
  "resume": "Une à deux phrases sur ce que la théorie affirme.",
  "lecture_critique": "Facultatif. Présupposés, angle mort, position du sujet connaissant.",
  "hors_nursology": true
}
```

`niveau_code` : `P` philosophie, `M` modèle conceptuel, `I` intermédiaire, `S` situationnelle.
`phenomene` : un des quatorze codes de `data/taxonomies.json`.
`hors_nursology` : `true` si l'entrée ne figure pas dans le répertoire Nursology.net.

## Carte du réseau (`/carte-infirmiere/`)

Le registre présenté en plan de réseau. Une ligne par phénomène, une station par
théorie, placée à son année. Aucune bibliothèque, aucune requête tierce.

| Fichier | Rôle |
|---|---|
| `data/theories.json` | les stations — rien à faire ici pour la carte |
| `data/carte.json` | le tracé : lignes, couleurs, branches, correspondances, vidéos, fiches |
| `content/fiches/*.json` | fiches détaillées (`_modele.json` = gabarit) |
| `src/carte.js`, `src/carte.css` | rendu et interactions |
| `src/carte-partage.png` | image de partage (Open Graph), 1200 × 630 |

Deux vues du même réseau. **Plan** : les lignes se croisent et fusionnent aux
grandes correspondances, sans axe du temps. **Chronologie** : chaque station à son
année, les lignes en parallèle.

**Ajouter une station.** Ajouter la théorie au registre (`data/theories.json`).
Dans la chronologie, elle apparaît sur la ligne de son phénomène, à son année. Sur
le plan, elle se place seule entre les deux correspondances qui l'encadrent dans
le temps. Rien d'autre.

**Ajouter une grande correspondance (Plan).** Rubrique `plan.hubs` :
`{ "cle": "orem", "label": "Orem", "ids": [57], "lignes": ["bes", "tra"], "x": 300, "y": 640, "note": "…" }`,
puis insérer `"orem"` dans le `trace` de chaque ligne concernée, à sa place
chronologique. Une correspondance mal ordonnée est signalée dans la console du
navigateur, comme un tronçon trop court pour ses stations.

**Lien vers une correspondance.** `yomauve.re/carte-infirmiere/#correspondance-benner`.

**La placer sur une branche.** Dans `data/carte.json`, rubrique `branches`, ajouter
son `id` à la liste `stations` de la branche voulue.

**Déclarer une correspondance.** Rubrique `correspondances` :
`{ "station": 123, "lignes": ["car", "cul"], "note": "Ce que la correspondance révèle." }`

**Ajouter une vidéo.** Rubrique `stations` : `"123": { "video": "https://www.youtube.com/watch?v=…" }`.
Accepte un fichier `.mp4` déposé dans `src/videos/` (déclaré `"/videos/peplau.mp4"`),
une URL PeerTube, une URL ou un identifiant YouTube. GitHub refuse les fichiers de
plus de 100 Mo et avertit dès 50 Mo : au-delà de quelques vidéos courtes, préférer PeerTube. Rien n'est chargé avant le clic.
Champ absent : « Vidéo courte à venir ».

**Ajouter une fiche.** Copier `content/fiches/_modele.json` sous un nouveau nom
(`roy.json`), le remplir, puis déclarer `"123": { "fiche": "roy" }`.
Champ absent : « Fiche détaillée à venir ».

**Lier une station depuis une diapositive.** Chaque station a une ancre :
`yomauve.re/carte-infirmiere/#peplau`, `#roy`, `#watson`. En cas d'homonymie,
l'année est ajoutée (`#watson-2018`). Une ancre peut être forcée :
`"123": { "ancre": "roy-adaptation" }`.

**Survol.** Survoler (ou atteindre au clavier) une station, une correspondance ou
une voie éclaire les lignes concernées, estompe le reste, fait circuler un flux le
long des voies éclairées et affiche une bulle. Cliquer une voie isole sa ligne.
Avec le réglage système « réduire les animations », l'éclairage reste, le
mouvement disparaît.

**Zoom.** Boutons − / + / Ajuster dans la barre de réglages ; pincement du pavé
tactile ou Ctrl (⌘) + molette ; double-clic sur le fond de carte (Maj + double-clic
pour dézoomer) ; touches + et − quand le focus est sur la carte. Le point visé
reste sous le pointeur. En zoom avant, le texte grossit moins que le dessin et
les théories intermédiaires et situationnelles se nomment à partir de 160 %.
On se déplace en faisant glisser le fond de carte. Sur téléphone, le pincement
natif du navigateur reste disponible, et « Ajuster » montre tout le réseau.

**Branche de ligne.** Dans `data/carte.json`, `"brancheDe": "rel"` fait d'une ligne
la branche d'une autre : même couleur, isolée avec elle, une seule puce de légende.

**Trait plein, trait pointillé.** Un écart de plus de vingt ans entre deux stations
voisines est dessiné en pointillés (`SEUIL_LACUNE` dans `src/carte.js`). Une ligne
sans aucune philosophie ni aucun modèle conceptuel reçoit une amorce pointillée.
Ces deux règles sont calculées, pas saisies.

Les points à vérifier sont dans `VERIFIER.md`.

## Versionnage

Le registre est versionné en `MAJEUR.MINEUR.CORRECTIF` dans `site.config.json` :

- **correctif** — correction d'une entrée existante (date, orthographe, résumé) ;
- **mineur** — ajout ou retrait d'entrées ;
- **majeur** — modification de la taxonomie elle-même, ou du critère d'inclusion.

Chaque version mineure ou majeure justifie une nouvelle publication Zenodo, donc un
nouveau DOI citable. Reporter la version et la date dans `site.config.json` avant de
publier.

## Déploiement

Le workflow `.github/workflows/pages.yml` construit et publie `dist/` sur GitHub Pages
à chaque poussée sur `main`. Pour un domaine personnalisé, ajouter le nom de domaine
dans les réglages Pages du dépôt et créer un fichier `CNAME` dans `dist/` via `build.js`.

## Note sur la migration

Le registre vit aujourd'hui dans une section du site personnel. Les données sont
volontairement isolées dans `data/`, indépendantes de la présentation : si le projet
prend une forme collective, ce répertoire peut être déplacé vers son propre dépôt et
son propre domaine sans rien réécrire. Prévoir alors des redirections depuis
`/theories/`.

## Licence

Code : MIT. Contenus et données du registre : CC BY 4.0.
