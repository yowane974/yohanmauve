# Carte du réseau — points à vérifier

## Décisions arrêtées (18 décembre 2026)

- Éthique et caring : **deux lignes distinctes**, pas de fusion.
- Besoins et adaptation : dessinées côte à côte dans la chronologie.
- Devenir-personne : **branche de la ligne Relation** (même couleur, isolée avec
  elle), et non plus ligne autonome. La carte compte donc 13 lignes.
- Vidéos : **YouTube**, intégré par façade — rien n'est chargé avant le clic, la
  lecture passe par youtube-nocookie.com.

Tout ce que la carte affirme sans que le registre l'ait déjà affirmé, et tout ce
que le registre affirmait discrètement et que la carte rend désormais très visible.
À relire avant la mise en ligne.

## 1. Ajouts éditoriaux (de Claude, à valider)

Rien de ceci n'existait dans `data/theories.json`.

**Branches** (`data/carte.json`). Chaque affectation est une thèse sur la discipline.

- Savoirs : métathéorie / jugement clinique / pluriversel. Placer Munhall (1993,
  *Unknowing*) et Reed (1995, intermodernisme) dans la branche pluriverselle est
  discutable : ils contestent la clôture du savoir, pas son unicité culturelle.
  Im & Meleis (1999) y figurent aussi : leur méthodologie des théories
  situationnelles est-elle « pluriverselle » ou métathéorique ?
- Caring : transpersonnel / caritatif nordique / prendre soin / bureaucratique.
  Duffy (2003) dans la branche bureaucratique ; Smith (1999) et Dossey (2015) dans
  la branche transpersonnelle.
- Culture : compétence culturelle / émancipatoire / ontologies non occidentales.
  Choi (2001, marginalité culturelle) et Garrett (2021) en compétence culturelle ;
  Hodgson et al. (2023, résilience des adolescents autochtones) dans les ontologies
  non occidentales ; Nye et al. (2022, norm-criticism) en émancipatoire.
- Transitions : transition / autosoin de la maladie chronique. Johnson (1999,
  autorégulation) et Resnick (2003, auto-efficacité) rangés avec l'autosoin.

**Correspondances** (7). Le registre n'assigne qu'un phénomène par entrée : chaque
correspondance est un ajout manuel. À compléter — beaucoup manquent.

**Notes de ligne** affichées quand une ligne est isolée (besoins, adaptation,
transitions). Calculées sur le registre 0.1.6 : à revoir à chaque version.

**Les 19 grandes correspondances du Plan** (`data/carte.json`, rubrique `plan.hubs`).
Liste validée dans son principe le 18 décembre ; Orem–Transitions et Kolcaba–Besoins
retirées. Chaque correspondance affirme qu'une théoricienne relie deux phénomènes :
c'est une lecture de son œuvre. Trois sont des extensions, sans entrée du registre
sur la ligne ajoutée :

- **Peplau** sur la ligne Savoirs (son entrée est en `rel`) ;
- **Rogers** sur la ligne Savoirs (entrée en `uni`) ;
- **Bayuo** sur la ligne Culture (entrées en `epis`, `per`, `tec`).

Les autres réunissent plusieurs entrées du même auteur, codées sur des phénomènes
différents (Benner, Watson, Eriksson, Meleis, Roy, Fawcett, Chinn, Cleofas…).
Mercer (devenir mère) sur la ligne Transitions et Fry sur la ligne Caring sont des
lectures directes du titre ou de l'objet de la théorie.

**Placement du Plan.** Les coordonnées des correspondances et les tracés des lignes
sont des choix graphiques, sans valeur de mesure. Deux lignes qui relient les deux
mêmes correspondances consécutives sont dessinées côte à côte : Watson–Eriksson
(caring, unitaire), Cleofas–Bayuo (savoirs, culture, technologie).

## 2. Affirmations du registre que la carte rend saillantes

Ces classements existaient déjà. Sur une liste, ils passent ; en tête de ligne,
ils se voient.

- **Nightingale (1859) ouvre la ligne Adaptation.** Le registre la classe en
  phénomène `ada`. La carte en fait donc l'origine de la lignée Levine–Roy–Neuman.
  Défendable (environnement, conservation), mais d'autres la placeraient en tête
  des besoins, ou hors réseau comme fondatrice.
- **Allen, modèle McGill (1977), est sur la ligne Besoins.** Kérouac, Pepin et
  Ducharme en font la figure de l'école de la *promotion de la santé*. Le registre
  la code `bes`. À trancher : le phénomène du registre est-il juste ?
- **Meleis, Transitions Theory (1994), est une théorie intermédiaire.** C'est ce qui
  donne à la ligne Transitions son « absence d'origine ». Si l'entrée était recodée
  en modèle conceptuel, la ligne aurait une origine et l'énoncé tomberait.
- **Eriksson** figure trois fois sur trois lignes (unitaire 1984, caring 1987,
  souffrance 1994). Correct si ce sont trois théories distinctes.
- **Watson (2018)** est sur la ligne Unitaire, Watson (1979) sur Caring. La
  correspondance repose sur ce double codage.
- **Fawcett & Russell (2001), Ellenbecker (2020), Fawcett (2021)** forment
  l'essentiel des modèles conceptuels de la ligne Populations.

## 3. Années

Toutes les années viennent du registre. Deux à confirmer parce que la carte les
met en évidence :

- Kérouac, Pepin & Ducharme : **1994** (première édition de *La pensée infirmière*).
- Mishel, Uncertainty in Illness : **1988**, avant Meleis 1994 sur la même branche.

## 4. Fiche de Peplau

`content/fiches/peplau.json` est un **gabarit rempli à titre d'exemple**, marqué
« à compléter ». Chaque mention `[À VÉRIFIER]` est à contrôler sur le texte de 1952.
Aucun extrait n'a été saisi.

## 5. Non livré

- Cartographe **Kérouac** : demande l'affectation de ~60 conceptions aux six écoles.
- Cartographe **Meleis** : classification absente du registre.
- **Itinéraires guidés.**
- **Plan sur petit écran** : lisible par défilement, pas de zoom. Un zoom par pincement serait l'étape suivante.
- **Ancres par théorie dans le registre** : le lien « Voir le registre complet »
  mène à `/theories/`, pas à l'entrée elle-même.
- **Vidéos** : YouTube retenu ; aucune vidéo encore renseignée.
