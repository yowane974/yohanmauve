/* ---------------------------------------------------------------
   Carte de la discipline infirmière.
   Données injectées par build.js dans quatre constantes globales :
     THEORIES  — data/theories.json (les stations)
     TAX       — data/taxonomies.json (niveaux, phénomènes)
     CARTE     — data/carte.json (lignes, branches, correspondances)
     FICHES    — content/fiches/*.json, indexées par nom de fichier
   Aucune dépendance, aucune requête réseau au chargement.
   --------------------------------------------------------------- */
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var svg = document.getElementById('plan');
  var fiche = document.getElementById('fiche');
  var page = document.querySelector('.carte-page');
  if (!svg || !fiche) return;

  /* ---------- index ---------- */
  var byId = {};
  THEORIES.forEach(function (t) { byId[String(t.id)] = t; });
  var NIV = {}; TAX.niveaux.forEach(function (n) { NIV[n.code] = n; });
  var PHEN = {}; TAX.phenomenes.forEach(function (p) { PHEN[p.code] = p; });
  var LIGNES = CARTE.lignes.slice().sort(function (a, b) { return a.ordre - b.ordre; });
  var LIGNE = {}; LIGNES.forEach(function (l) { LIGNE[l.code] = l; });
  // zoom de chaque vue ; t = facteur de taille du texte, pour qu'un zoom avant
  // fasse de la place aux noms au lieu de seulement les grossir
  var ZOOM = { plan: 1, chrono: 1 };
  function tTexte(k) { return 1 / Math.pow(k, 0.6); }
  // une ligne peut être déclarée branche d'une autre (brancheDe) : même couleur, isolée avec elle
  function mere(code) { var l = LIGNE[code]; return l && l.brancheDe ? l.brancheDe : code; }
  function libelleLigne(code) { var l = LIGNE[code]; if (!l) return code; return l.brancheDe ? LIGNE[l.brancheDe].court + ' · ' + l.court : l.court; }
  var EXTRA = CARTE.stations || {};

  // branche d'appartenance de chaque station
  var BRANCHE = {};
  Object.keys(CARTE.branches || {}).forEach(function (lc) {
    CARTE.branches[lc].forEach(function (b, i) {
      b.stations.forEach(function (id) { BRANCHE[String(id)] = { ligne: lc, index: i, b: b }; });
    });
  });
  var CORRESP = {};
  (CARTE.correspondances || []).forEach(function (c) { CORRESP[String(c.station)] = c; });

  /* ---------- noms et ancres ---------- */
  function sansAccent(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function premierAuteur(a) {
    return String(a).split(/,|&| et al\.?/)[0].replace(/\([^)]*\)/g, '').trim();
  }
  function nomCourt(t) {
    var x = EXTRA[String(t.id)];
    if (x && x.court) return x.court;
    var p = premierAuteur(t.auteurs).split(/\s+/);
    var nom = p[p.length - 1];
    var plusieurs = /,|&| et al/.test(t.auteurs);
    return nom + (plusieurs ? ' et al.' : '');
  }
  var ANCRE = {}, PAR_ANCRE = {};
  THEORIES.slice().sort(function (a, b) { return (a.annee || 0) - (b.annee || 0) || a.id - b.id; })
    .forEach(function (t) {
      var x = EXTRA[String(t.id)];
      var base = (x && x.ancre) || sansAccent(nomCourt(t).replace(' et al.', '')).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      var a = PAR_ANCRE[base] ? base + '-' + t.annee : base;
      if (PAR_ANCRE[a]) a = a + '-' + t.id;
      ANCRE[String(t.id)] = a; PAR_ANCRE[a] = String(t.id);
    });

  /* ---------- géométrie ---------- */
  var W = 1070;               // + 110 px de colonne des noms (HTML, collante) = 1180
  var GAUCHE = 14;
  var X_ORIGINE = GAUCHE + 22; // Nightingale, hors échelle
  var X0 = GAUCHE + 76, X1 = W - 40;
  var AN0 = 1950, AN1 = 2026;
  var PAS_BRANCHE = 30, HAUT_LIGNE = 44, MARGE_HAUT = 40;
  var ECART_MIN = 15;

  function xAnnee(a) {
    if (a < 1900) return X_ORIGINE;
    return X0 + (a - AN0) / (AN1 - AN0) * (X1 - X0);
  }

  // rangées : une pour le tronc, une par branche
  var y = MARGE_HAUT, RANGEES = {};
  LIGNES.forEach(function (l) {
    var br = (CARTE.branches || {})[l.code] || [];
    var stTronc = THEORIES.filter(function (t) { return t.phenomene === l.code && !BRANCHE[String(t.id)]; });
    var r = { tronc: null, branches: [] };
    if (stTronc.length) { r.tronc = y + 16; y += PAS_BRANCHE; }
    br.forEach(function () { r.branches.push(y + 16); y += PAS_BRANCHE; });
    if (!br.length && !stTronc.length) { r.tronc = y + 16; y += PAS_BRANCHE; }
    r.haut = r.tronc != null ? r.tronc : r.branches[0];
    r.bas = r.branches.length ? r.branches[r.branches.length - 1] : r.tronc;
    RANGEES[l.code] = r;
    y += HAUT_LIGNE - PAS_BRANCHE + 4;
  });
  var H = y + 34;

  // position de chaque station, avec écartement des chevauchements
  var POS = {};
  LIGNES.forEach(function (l) {
    var r = RANGEES[l.code];
    var groupes = {};
    THEORIES.forEach(function (t) {
      if (t.phenomene !== l.code) return;
      var b = BRANCHE[String(t.id)];
      var key = b && b.ligne === l.code ? 'b' + b.index : 't';
      (groupes[key] = groupes[key] || []).push(t);
    });
    Object.keys(groupes).forEach(function (k) {
      var yy = k === 't' ? r.tronc : r.branches[+k.slice(1)];
      var dernier = -1e9;
      groupes[k].sort(function (a, b) { return (a.annee || 0) - (b.annee || 0) || a.id - b.id; })
        .forEach(function (t) {
          var x = Math.max(xAnnee(t.annee || AN0), dernier + ECART_MIN);
          POS[String(t.id)] = { x: x, y: yy, ligne: l.code, rangee: k };
          dernier = x;
        });
    });
  });

  /* ---------- dessin ---------- */
  function el(nom, attrs, parent) {
    var e = document.createElementNS(SVGNS, nom);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  var nuit = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
  function sombre() {
    var th = page.getAttribute('data-theme');
    if (th === 'sombre') return true;
    if (th === 'clair') return false;
    return !!(nuit && nuit.matches);
  }
  function couleurLigne(code) { var l = LIGNE[mere(code)]; return sombre() ? l.couleurNuit : l.couleur; }
  function couleurNiveau(code) {
    return getComputedStyle(document.documentElement).getPropertyValue('--lv-' + code).trim() || '#777';
  }

  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.setAttribute('width', W); svg.setAttribute('height', H);
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', 'Plan du réseau : ' + LIGNES.length + ' lignes, ' + THEORIES.length + ' stations');

  var colonne = document.getElementById('noms-lignes');
  colonne.style.height = H + 'px';
  var gAxe = el('g', { 'aria-hidden': 'true' }, svg);
  var gVoies = el('g', { 'aria-hidden': 'true' }, svg);
  var gCorr = el('g', { 'aria-hidden': 'true' }, svg);
  var gEtiq = el('g', { 'aria-hidden': 'true' }, svg);
  var gStations = el('g', {}, svg);

  // axe des années
  [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020].forEach(function (a) {
    var x = xAnnee(a);
    el('line', { class: 'axe', x1: x, x2: x, y1: 22, y2: H - 18 }, gAxe);
    var t = el('text', { class: 'axe-an', x: x, y: 16, 'text-anchor': 'middle' }, gAxe); t.textContent = a;
  });
  var tN = el('text', { class: 'axe-an', x: X_ORIGINE, y: 16, 'text-anchor': 'middle' }, gAxe); tN.textContent = '1859';
  // rupture d'échelle entre 1859 et 1950
  var xr = (X_ORIGINE + X0) / 2;
  el('path', { class: 'rupture', d: 'M' + (xr - 6) + ' 28 l6 -6 l0 12 l6 -6' }, gAxe);

  var voiesParLigne = {};
  function voie(d, code, cls) {
    var p = el('path', { class: 'voie' + (cls ? ' ' + cls : ''), d: d, stroke: couleurLigne(code), 'data-ligne': code }, gVoies);
    (voiesParLigne[code] = voiesParLigne[code] || []).push(p);
    return p;
  }

  var SEUIL_LACUNE = 20;
  function parcours(code, rangee, yy, depuis, cls) {
    var pts = THEORIES.filter(function (t) { var p = POS[String(t.id)]; return p && p.ligne === code && p.rangee === rangee; })
      .map(function (t) { return { x: POS[String(t.id)].x, an: t.annee || AN0 }; })
      .sort(function (a, b) { return a.x - b.x; });
    if (!pts.length) return;
    if (depuis != null && depuis < pts[0].x) voie('M' + depuis + ' ' + yy + ' H' + pts[0].x, code, cls);
    var debut = pts[0].x;
    for (var i = 1; i < pts.length; i++) {
      if (pts[i].an - pts[i - 1].an > SEUIL_LACUNE) {
        if (pts[i - 1].x > debut) voie('M' + debut + ' ' + yy + ' H' + pts[i - 1].x, code, cls);
        var lac = voie('M' + pts[i - 1].x + ' ' + yy + ' H' + pts[i].x, code, 'lacune');
        lac.setAttribute('data-lacune', (pts[i].an - pts[i - 1].an) + ' ans');
        debut = pts[i].x;
      }
    }
    if (pts[pts.length - 1].x > debut) voie('M' + debut + ' ' + yy + ' H' + pts[pts.length - 1].x, code, cls);
  }

  LIGNES.forEach(function (l) {
    var r = RANGEES[l.code];
    var ids = THEORIES.filter(function (t) { return t.phenomene === l.code; }).map(function (t) { return String(t.id); });
    if (!ids.length) return;
    var xs = ids.map(function (i) { return POS[i].x; });
    var xmin = Math.min.apply(null, xs), xmax = Math.max.apply(null, xs);

    // tronc
    if (r.tronc != null) {
      parcours(l.code, 't', r.tronc, xmin);
    }
    // branches : départ à 45° depuis la rangée du dessus
    (CARTE.branches[l.code] || []).forEach(function (br, i) {
      var yy = r.branches[i];
      var bx = br.stations.filter(function (s) { return POS[String(s)]; }).map(function (s) { return POS[String(s)].x; });
      if (!bx.length) return;
      var a = Math.min.apply(null, bx), b = Math.max.apply(null, bx);
      var yHaut = r.tronc != null ? r.tronc : r.branches[0];
      if (yy === yHaut) {
        parcours(l.code, 'b' + i, yy, null, 'branche');
        var e0 = el('text', { class: 'etiq-branche', x: a - 12, y: yy + 3.5, 'text-anchor': 'end' }, gEtiq);
        e0.textContent = br.label; return;
      }
      // la branche se détache du tronc juste avant sa première station :
      // descente verticale, angle arrondi, puis voie horizontale
      var xd = a - 16, rc = 8;
      voie('M' + xd + ' ' + yHaut + ' V' + (yy - rc) + ' Q' + xd + ' ' + yy + ' ' + (xd + rc) + ' ' + yy + ' H' + a, l.code, 'branche');
      parcours(l.code, 'b' + i, yy, null, 'branche');
      el('circle', { cx: xd, cy: yHaut, r: 3.2, fill: 'var(--fond-2)', stroke: couleurLigne(l.code), 'stroke-width': 2, class: 'noeud', 'data-ligne': l.code }, gVoies);
      var eb = el('text', { class: 'etiq-branche', x: xd - 8, y: yy + 3.5, 'text-anchor': 'end' }, gEtiq);
      eb.textContent = br.label;
    });
    // ligne sans origine : amorce en pointillés
    var aPM = THEORIES.some(function (t) { return t.phenomene === l.code && (t.niveau_code === 'P' || t.niveau_code === 'M'); });
    if (!aPM) voie('M' + X0 + ' ' + r.haut + ' H' + (xmin - 10), l.code, 'sansorigine');

    // ligne-branche : elle se détache de sa ligne mère juste avant sa première station
    if (l.brancheDe && RANGEES[l.brancheDe]) {
      var ym = RANGEES[l.brancheDe].haut, yb = r.haut, xb = xmin - 16, rb = 8;
      voie('M' + xb + ' ' + ym + ' V' + (yb - rb) + ' Q' + xb + ' ' + yb + ' ' + (xb + rb) + ' ' + yb + ' H' + xmin, l.code, 'branche');
      el('circle', { cx: xb, cy: ym, r: 3.2, fill: 'var(--fond-2)', stroke: couleurLigne(l.code), 'stroke-width': 2, class: 'noeud', 'data-ligne': l.code }, gVoies);
    }
    // nom de ligne : bouton dans la colonne collante, à la hauteur de la ligne
    var bn = document.createElement('button');
    bn.type = 'button'; bn.className = 'nom-ligne' + (l.brancheDe ? ' branche-de' : ''); bn.textContent = (l.brancheDe ? '↳ ' : '') + l.court;
    bn.style.top = (r.haut - 11) + 'px';
    bn.setAttribute('data-y', r.haut);
    bn.setAttribute('data-ligne', l.code);
    bn.setAttribute('aria-label', 'Isoler la ligne ' + LIGNE[mere(l.code)].label);
    bn.addEventListener('click', function () { isoler(mere(l.code)); });
    colonne.appendChild(bn);
  });

  // correspondances : trait vertical vers chaque autre ligne, et une station fantôme
  var fantomes = [];
  Object.keys(CORRESP).forEach(function (id) {
    var p = POS[id]; if (!p) return;
    CORRESP[id].lignes.forEach(function (lc) {
      if (lc === p.ligne || !RANGEES[lc]) return;
      var y2 = RANGEES[lc].haut;
      el('line', { class: 'corresp', x1: p.x, x2: p.x, y1: p.y, y2: y2, 'data-ligne': p.ligne + ' ' + lc }, gCorr);
      fantomes.push({ id: id, x: p.x, y: y2, ligne: lc });
    });
  });

  /* ---------- stations ---------- */
  var mode = 'phenomene';
  var noms = 'essentiels';
  var isole = null;
  var stationsEl = {};

  function forme(g, t, x, yy) {
    var c = t.niveau_code;
    if (c === 'P') return el('path', { class: 'pt', d: 'M' + x + ' ' + (yy - 7.5) + ' l7.5 7.5 l-7.5 7.5 l-7.5 -7.5 z' }, g);
    if (c === 'M') return el('circle', { class: 'pt', cx: x, cy: yy, r: 7 }, g);
    if (c === 'S') return el('rect', { class: 'pt', x: x - 4.5, y: yy - 4.5, width: 9, height: 9, rx: 1 }, g);
    return el('circle', { class: 'pt', cx: x, cy: yy, r: 4.8 }, g);
  }

  function libelleAria(t) {
    var l = LIGNE[t.phenomene];
    return nomCourt(t) + ', ' + (t.annee || 'date inconnue') + ' — ' + t.nom + '. ' +
      (NIV[t.niveau_code] ? NIV[t.niveau_code].court : '') + ', ligne ' + libelleLigne(t.phenomene) + '.';
  }

  var ordreTab = THEORIES.slice().sort(function (a, b) {
    var la = LIGNE[a.phenomene], lb = LIGNE[b.phenomene];
    return (la ? la.ordre : 99) - (lb ? lb.ordre : 99) || (a.annee || 0) - (b.annee || 0);
  });
  var alterne = {};
  ordreTab.forEach(function (t) {
    var id = String(t.id), p = POS[id]; if (!p) return;
    var g = el('g', {
      class: 'station', tabindex: '0', role: 'button',
      'aria-pressed': 'false', 'aria-label': libelleAria(t),
      'data-id': id, 'data-ligne': t.phenomene, 'data-niveau': t.niveau_code
    }, gStations);
    el('circle', { class: 'halo', cx: p.x, cy: p.y, r: 9 }, g);
    var pt = forme(g, t, p.x, p.y);
    el('circle', { class: 'anneau', cx: p.x, cy: p.y, r: 11 }, g);
    var k = p.ligne + p.rangee; alterne[k] = !alterne[k];
    var haut = alterne[k];
    var nm = el('text', { class: 'nom', x: p.x, y: haut ? p.y - 12 : p.y + 21, 'text-anchor': 'middle' }, g);
    nm.textContent = nomCourt(t);
    stationsEl[id] = { g: g, pt: pt, nom: nm, t: t };
    g.addEventListener('click', function () { ouvrir(id, true); });
    g.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrir(id, true); }
    });
  });
  fantomes.forEach(function (f) {
    var t = byId[f.id];
    var g = el('g', { class: 'station fantome', tabindex: '-1', 'aria-hidden': 'true', 'data-id': f.id, 'data-ligne': f.ligne }, gStations);
    el('circle', { class: 'halo', cx: f.x, cy: f.y, r: 7 }, g);
    el('circle', { cx: f.x, cy: f.y, r: 5, fill: 'none', stroke: couleurLigne(f.ligne), 'stroke-width': 2.4 }, g);
    g.addEventListener('click', function () { ouvrir(f.id, true); });
  });

  function peindre() {
    LIGNES.forEach(function (l) {
      (voiesParLigne[l.code] || []).forEach(function (v) {
        v.setAttribute('stroke', mode === 'fawcett' ? getComputedStyle(page).getPropertyValue('--neutre').trim() : couleurLigne(l.code));
      });
    });
    colonne.querySelectorAll('.nom-ligne').forEach(function (e) {
      var c = e.getAttribute('data-ligne');
      e.style.color = couleurLigne(c);
      e.setAttribute('aria-pressed', String(isole === mere(c)));
      e.classList.toggle('estompe', !!isole && isole !== mere(c));
    });
    Object.keys(stationsEl).forEach(function (id) {
      var s = stationsEl[id];
      s.pt.setAttribute('fill', mode === 'fawcett' ? couleurNiveau(s.t.niveau_code) : couleurLigne(s.t.phenomene));
      var visibleLigne = !isole || mere(s.t.phenomene) === isole;
      s.g.classList.toggle('cache', !visibleLigne);
      var pm = s.t.niveau_code === 'P' || s.t.niveau_code === 'M';
      var montrer = visibleLigne && (noms === 'tous' || pm || ZOOM.chrono >= 1.6 || (isole && mere(s.t.phenomene) === isole));
      s.nom.style.display = montrer ? '' : 'none';
    });
    gStations.querySelectorAll('.fantome').forEach(function (f) {
      f.classList.toggle('cache', !!isole && mere(f.getAttribute('data-ligne')) !== isole && mere(byId[f.getAttribute('data-id')].phenomene) !== isole);
    });
    gCorr.querySelectorAll('.corresp').forEach(function (c) {
      c.style.display = (!isole || c.getAttribute('data-ligne').split(' ').map(mere).indexOf(isole) >= 0) ? '' : 'none';
    });
    LIGNES.forEach(function (l) {
      (voiesParLigne[l.code] || []).forEach(function (v) { v.classList.toggle('estompe', !!isole && isole !== mere(l.code)); });
    });
    gVoies.querySelectorAll('.noeud').forEach(function (n) { n.classList.toggle('estompe', !!isole && mere(n.getAttribute('data-ligne')) !== isole); });
    page.classList.toggle('filtre', !!isole);
    eclaircir();
    peindrePlan();
  }

  // Un plan dense ne nomme pas tout : un libellé qui en chevauche un autre
  // est masqué (la station reste cliquable, et nommée dans sa fiche).
  function eclaircir() {
    var bords = {};
    ordreTab.forEach(function (t) {
      var s = stationsEl[String(t.id)]; if (!s || s.nom.style.display === 'none') return;
      if (noms === 'tous') return;
      var bb; try { bb = s.nom.getBBox(); } catch (e) { return; }
      var cle = s.nom.getAttribute('y');
      var gauche = bords[cle];
      if (gauche != null && bb.x < gauche + 4) { s.nom.style.display = 'none'; return; }
      bords[cle] = bb.x + bb.width;
    });
  }


  /* =================================================================
     VUE « PLAN » — le réseau sans axe du temps, sur le modèle d'un plan
     de métro. Les grandes correspondances sont placées à la main dans
     data/carte.json (rubrique plan) ; les autres stations se répartissent
     seules le long des lignes, dans l'ordre chronologique.
     ================================================================= */
  var PL = CARTE.plan || null;
  var svgP = document.getElementById('reseau');
  var stationsPlan = {}, hubsPlan = {}, voiesPlan = {}, rondsPlan = [];
  var HUB = {}, HUB_DE = {};
  var ECART_PARALLELE = 6.5;

  if (PL && svgP) (function construirePlan() {
    var WP = PL.largeur, HP = PL.hauteur;
    svgP.setAttribute('viewBox', '0 0 ' + WP + ' ' + HP);
    svgP.setAttribute('width', WP); svgP.setAttribute('height', HP);
    svgP.setAttribute('role', 'group');
    svgP.setAttribute('aria-label', 'Plan du réseau : ' + LIGNES.length + ' lignes, ' + PL.hubs.length + ' grandes correspondances');
    PL.hubs.forEach(function (h) { HUB[h.cle] = h; h.ids.forEach(function (i) { HUB_DE[String(i)] = h.cle; }); });

    var gV = el('g', { 'aria-hidden': 'true' }, svgP);
    var gR = el('g', { 'aria-hidden': 'true' }, svgP);
    var gS = el('g', {}, svgP);
    var gH = el('g', {}, svgP);
    var gL = el('g', { 'aria-hidden': 'true' }, svgP);

    function anneeHub(h, code) {
      var ts = h.ids.map(function (i) { return byId[String(i)]; }).filter(Boolean);
      var sur = ts.filter(function (t) { return t.phenomene === code; });
      return Math.min.apply(null, (sur.length ? sur : ts).map(function (t) { return t.annee || 0; }));
    }
    // tracé octolinéaire : la diagonale d'abord, puis l'horizontale ou la verticale
    function octo(a, b) {
      var dx = b[0] - a[0], dy = b[1] - a[1], ax = Math.abs(dx), ay = Math.abs(dy), r = [];
      if (ax && ay && ax !== ay) { var d = Math.min(ax, ay); r.push([a[0] + Math.sign(dx) * d, a[1] + Math.sign(dy) * d]); }
      r.push([b[0], b[1]]);
      return r;
    }
    function longueur(pts) { var L = 0; for (var i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
    function pointA(pts, s) {
      for (var i = 1; i < pts.length; i++) {
        var dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dy);
        if (s <= l || i === pts.length - 1) {
          var k = l ? Math.min(1, s / l) : 0;
          return [pts[i - 1][0] + dx * k, pts[i - 1][1] + dy * k, l ? dx / l : 1, l ? dy / l : 0];
        }
        s -= l;
      }
      return pts[pts.length - 1];
    }
    // décalage parallèle d'une polyligne, joints en onglet
    function decaler(pts, d) {
      if (!d) return pts.map(function (p) { return p.slice(); });
      var n = [];
      for (var i = 1; i < pts.length; i++) {
        var dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dy) || 1;
        n.push([-dy / l, dx / l]);
      }
      return pts.map(function (p, i) {
        var a = n[Math.max(0, i - 1)], b = n[Math.min(n.length - 1, i)];
        var mx = a[0] + b[0], my = a[1] + b[1], ml = Math.hypot(mx, my) || 1;
        mx /= ml; my /= ml;
        var c = mx * b[0] + my * b[1] || 1;
        return [p[0] + mx * d / c, p[1] + my * d / c];
      });
    }
    function chemin(pts) { return 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L'); }

    // 1. parcours bruts et repères des correspondances
    var ROUTES = {};
    LIGNES.forEach(function (l) {
      var cfg = PL.lignes[l.code]; if (!cfg) return;
      var poly = [], reperes = [];
      cfg.trace.forEach(function (it) {
        var p = typeof it === 'string' ? [HUB[it].x, HUB[it].y] : it;
        if (!poly.length) poly.push(p.slice()); else poly.push.apply(poly, octo(poly[poly.length - 1], p));
        if (typeof it === 'string') reperes.push({ cle: it, idx: poly.length - 1, an: anneeHub(HUB[it], l.code) });
      });
      for (var i = 1; i < reperes.length; i++)
        if (reperes[i].an < reperes[i - 1].an) console.warn('carte : sur la ligne ' + l.code + ', ' + reperes[i].cle + ' précède ' + reperes[i - 1].cle);
      ROUTES[l.code] = { poly: poly, reperes: reperes };
    });

    // 2. tronçons partagés : deux lignes qui relient les deux mêmes correspondances
    var TRONCONS = {};
    Object.keys(ROUTES).forEach(function (code) {
      var r = ROUTES[code].reperes;
      for (var i = 1; i < r.length; i++) {
        var cle = [r[i - 1].cle, r[i].cle].sort().join('|');
        (TRONCONS[cle] = TRONCONS[cle] || []).push(code);
      }
    });

    // 3. segments de chaque ligne, stations réparties selon leur année
    LIGNES.forEach(function (l) {
      var R = ROUTES[l.code]; if (!R) return;
      var rep = R.reperes, poly = R.poly, segs = [];
      // amorce, intervalles entre correspondances, prolongement
      segs.push({ type: 'amorce', pts: poly.slice(0, rep[0].idx + 1) });
      for (var i = 1; i < rep.length; i++) {
        var pts = poly.slice(rep[i - 1].idx, rep[i].idx + 1);
        var cle = [rep[i - 1].cle, rep[i].cle].sort().join('|');
        var lst = TRONCONS[cle];
        if (lst.length > 1) {
          var k = lst.indexOf(l.code), d = (k - (lst.length - 1) / 2) * ECART_PARALLELE;
          if (rep[i - 1].cle > rep[i].cle) d = -d; // même côté quel que soit le sens de parcours
          pts = decaler(pts, d);
        }
        segs.push({ type: 'entre', pts: pts, partage: lst.length > 1 });
      }
      segs.push({ type: 'prolongement', pts: poly.slice(rep[rep.length - 1].idx) });

      var stations = THEORIES.filter(function (t) { return t.phenomene === l.code && !HUB_DE[String(t.id)]; })
        .sort(function (a, b) { return (a.annee || 0) - (b.annee || 0) || a.id - b.id; });
      var parSeg = segs.map(function () { return []; });
      var utilisable = segs.map(function (s) { return s.pts.length > 1 && longueur(s.pts) > 4; });
      stations.forEach(function (t) {
        var k = 0; rep.forEach(function (r) { if (r.an <= (t.annee || 0)) k++; });
        if (!utilisable[k]) {
          var j = k; while (j < segs.length && !utilisable[j]) j++;
          if (j >= segs.length) { j = k; while (j >= 0 && !utilisable[j]) j--; }
          k = Math.max(0, j);
        }
        parSeg[k].push(t);
      });

      voiesPlan[l.code] = [];
      segs.forEach(function (s, k) {
        if (s.pts.length < 2 || longueur(s.pts) < 1) return;
        var p = el('path', { class: 'voie', d: chemin(s.pts), 'data-ligne': l.code }, gV);
        voiesPlan[l.code].push(p);
        var lst = parSeg[k], n = lst.length, L = longueur(s.pts);
        if (n && L / (n + 1) < 13) console.warn('carte : tronçon serré sur la ligne ' + l.code + ' (' + n + ' stations sur ' + Math.round(L) + ' px)');
        lst.forEach(function (t, j) {
          // les extrémités libres portent la pastille de ligne : on y réserve sa place
          var a0 = s.type === 'amorce' && !l.brancheDe ? Math.min(46, L * .3) : 0, a1 = s.type === 'prolongement' ? Math.min(46, L * .3) : 0;
          var sAbs = a0 + (L - a0 - a1) * (j + 1) / (n + 1);
          var q = pointA(s.pts, sAbs);
          poserStation(t, q[0], q[1], q[2], q[3]);
        });
      });

      // pastilles de ligne aux extrémités libres
      var debut = typeof PL.lignes[l.code].trace[0] !== 'string';
      var fin = typeof PL.lignes[l.code].trace[PL.lignes[l.code].trace.length - 1] !== 'string';
      if (debut && l.brancheDe) el('circle', { cx: poly[0][0], cy: poly[0][1], r: 4, fill: 'var(--fond-2)', 'stroke-width': 2.4, class: 'noeud-plan', 'data-ligne': l.code }, gR);
      else if (debut) rond(l, poly[0]);
      if (fin) rond(l, poly[poly.length - 1]);
    });

    function rond(l, p) {
      var g = el('g', { class: 'rond', 'data-ligne': l.code }, gR);
      var r = el('rect', { x: p[0], y: p[1] - 10, width: 10, height: 20, rx: 10 }, g);
      var t = el('text', { x: p[0], y: p[1] + 4.2, 'text-anchor': 'middle' }, g);
      t.textContent = l.court;
      rondsPlan.push({ g: g, r: r, t: t, l: l, p: p });
    }

    function poserStation(t, x, y, tx, ty) {
      var id = String(t.id);
      var g = el('g', { class: 'station', tabindex: '0', role: 'button', 'aria-pressed': 'false', 'aria-label': libelleAria(t), 'data-id': id, 'data-ligne': t.phenomene }, gS);
      el('circle', { class: 'halo', cx: x, cy: y, r: 8 }, g);
      var pt = forme(g, t, x, y);
      el('circle', { class: 'anneau', cx: x, cy: y, r: 10.5 }, g);
      var nm = el('text', { class: 'nom', x: x, y: y, 'data-ligne': t.phenomene }, gL);
      nm.textContent = nomCourt(t);
      stationsPlan[id] = { g: g, pt: pt, nom: nm, t: t, x: x, y: y, tx: tx == null ? 1 : tx, ty: ty == null ? 0 : ty };
      g.addEventListener('click', function () { ouvrir(id, true); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrir(id, true); } });
    }

    // 4. grandes correspondances : pastille blanche allongée, comme sur un plan de métro
    PL.hubs.forEach(function (h) {
      var n = h.lignes.length;
      var w = 20 + (n - 1) * 7, hh = 18;
      var g = el('g', { class: 'hub', tabindex: '0', role: 'button', 'aria-pressed': 'false', 'data-hub': h.cle,
        'aria-label': 'Correspondance ' + h.label + ' : lignes ' + h.lignes.map(libelleLigne).join(', ') + '. ' + h.ids.length + ' théorie' + (h.ids.length > 1 ? 's' : '') + '.' }, gH);
      el('rect', { class: 'hub-halo', x: h.x - w / 2 - 3, y: h.y - hh / 2 - 3, width: w + 6, height: hh + 6, rx: (hh + 6) / 2 }, g);
      var pill = el('rect', { class: 'hub-pastille', x: h.x - w / 2, y: h.y - hh / 2, width: w, height: hh, rx: hh / 2 }, g);
      el('rect', { class: 'anneau', x: h.x - w / 2 - 5, y: h.y - hh / 2 - 5, width: w + 10, height: hh + 10, rx: (hh + 10) / 2 }, g);
      var lab = el('text', { class: 'hub-nom', x: h.x, y: h.y, 'data-hub': h.cle }, gL);
      lab.textContent = h.label;
      hubsPlan[h.cle] = { g: g, pill: pill, nom: lab, h: h, w: w };
      g.addEventListener('click', function () { ouvrirHub(h.cle, true); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrirHub(h.cle, true); } });
    });
  })();

  // Placement des libellés du plan : quatre positions essayées autour du point,
  // la première libre l'emporte ; sinon le libellé est masqué.
  function placerLibellesPlan() {
    if (!PL || !svgP) return;
    var occupe = [];
    function chevauche(b) {
      for (var i = 0; i < occupe.length; i++) {
        var o = occupe[i];
        if (b.x < o.x + o.width + 2 && b.x + b.width + 2 > o.x && b.y < o.y + o.height + 1 && b.y + b.height + 1 > o.y) return true;
      }
      return false;
    }
    function boite(e) { try { return e.getBBox(); } catch (x) { return { x: 0, y: 0, width: 0, height: 0 }; } }
    // Le libellé se place de part et d'autre de la voie, jamais dessus :
    // au-dessus ou au-dessous d'une voie horizontale, à droite ou à gauche
    // d'une voie verticale, perpendiculairement à une diagonale.
    var u = tTexte(ZOOM.plan);
    function candidats(x, y, e, tx, ty) {
      var ax = Math.abs(tx), ay = Math.abs(ty);
      e = e * u;
      if (ax > 0.9) return [[x, y - e, 'middle'], [x, y + e + 9 * u, 'middle'], [x + e * .7, y - e * .8, 'start'], [x - e * .7, y + e + 6 * u, 'end']];
      if (ay > 0.9) return [[x + e, y + 4 * u, 'start'], [x - e, y + 4 * u, 'end'], [x + e, y - 6 * u, 'start'], [x - e, y + 12 * u, 'end']];
      if (tx * ty > 0) return [[x + e * .8, y - e * .6, 'start'], [x - e * .8, y + e + 4 * u, 'end'], [x + e, y + 4 * u, 'start'], [x - e, y + 4 * u, 'end']];
      return [[x + e * .8, y + e + 4 * u, 'start'], [x - e * .8, y - e * .6, 'end'], [x + e, y + 4 * u, 'start'], [x - e, y + 4 * u, 'end']];
    }
    function essayer(nom, x, y, ecart, force, hub, tx, ty) {
      var pos = hub
        ? [[x, y - 15 * u + (1 - u) * 4, 'middle'], [x, y + 25 * u, 'middle'], [x + ecart, y + 4.5 * u, 'start'], [x - ecart, y + 4.5 * u, 'end']]
        : candidats(x, y, ecart, tx, ty);
      for (var i = 0; i < pos.length; i++) {
        nom.setAttribute('x', pos[i][0]); nom.setAttribute('y', pos[i][1]); nom.setAttribute('text-anchor', pos[i][2]);
        var b = boite(nom);
        if (!chevauche(b) && b.x > 2 && b.x + b.width < PL.largeur - 2) { occupe.push(b); return true; }
      }
      if (force) { occupe.push(boite(nom)); return true; }
      return false;
    }
    // obstacles fixes : pastilles de correspondance et pastilles de ligne
    Object.keys(hubsPlan).forEach(function (c) { var h = hubsPlan[c]; occupe.push({ x: h.h.x - h.w / 2 - 2, y: h.h.y - 11, width: h.w + 4, height: 22 }); });
    rondsPlan.forEach(function (r) { if (r.g.style.display !== 'none') occupe.push(boite(r.r)); });
    // les correspondances d'abord, toujours nommées
    Object.keys(hubsPlan).forEach(function (c) {
      var h = hubsPlan[c]; if (h.g.classList.contains('cache')) { h.nom.style.display = 'none'; return; }
      h.nom.style.display = '';
      essayer(h.nom, h.h.x, h.h.y, h.w / 2 + 6, true, true);
    });
    // puis les stations : philosophies et modèles d'abord, l'année ensuite
    var ordre = Object.keys(stationsPlan).map(function (i) { return stationsPlan[i]; }).sort(function (a, b) {
      var pa = (a.t.niveau_code === 'P' || a.t.niveau_code === 'M') ? 0 : 1, pb = (b.t.niveau_code === 'P' || b.t.niveau_code === 'M') ? 0 : 1;
      return pa - pb || (a.t.annee || 0) - (b.t.annee || 0);
    });
    ordre.forEach(function (s) {
      var pm = s.t.niveau_code === 'P' || s.t.niveau_code === 'M';
      var visible = !s.g.classList.contains('cache') && (noms === 'tous' || pm || ZOOM.plan >= 1.6 || (isole && mere(s.t.phenomene) === isole));
      s.nom.style.display = visible ? '' : 'none';
      if (!visible) return;
      if (!essayer(s.nom, s.x, s.y, 10, false, false, s.tx, s.ty)) s.nom.style.display = 'none';
    });
  }

  function peindrePlan() {
    if (!PL || !svgP) return;
    var neutre = getComputedStyle(page).getPropertyValue('--neutre').trim();
    Object.keys(voiesPlan).forEach(function (code) {
      voiesPlan[code].forEach(function (v) {
        v.setAttribute('stroke', mode === 'fawcett' ? neutre : couleurLigne(code));
        v.classList.toggle('estompe', !!isole && isole !== mere(code));
      });
    });
    rondsPlan.forEach(function (r) {
      r.r.setAttribute('fill', couleurLigne(r.l.code));
      var b; try { b = r.t.getBBox(); } catch (e) { b = { width: 40 }; }
      var w = b.width + 14;
      r.r.setAttribute('x', r.p[0] - w / 2); r.r.setAttribute('width', w);
      r.g.classList.toggle('estompe', !!isole && isole !== mere(r.l.code));
    });
    var fond = getComputedStyle(page).getPropertyValue('--fond-2').trim();
    svgP.querySelectorAll('.noeud-plan').forEach(function (n) {
      n.setAttribute('stroke', couleurLigne(n.getAttribute('data-ligne')));
      n.classList.toggle('estompe', !!isole && isole !== mere(n.getAttribute('data-ligne')));
    });
    Object.keys(stationsPlan).forEach(function (id) {
      var s = stationsPlan[id];
      // convention des plans de métro : station blanche cerclée de la couleur de la ligne
      var fw = mode === 'fawcett';
      s.pt.style.fill = fw ? couleurNiveau(s.t.niveau_code) : fond;
      s.pt.style.stroke = fw ? fond : couleurLigne(s.t.phenomene);
      s.pt.style.strokeWidth = fw ? '2' : '2.6';
      s.g.classList.toggle('cache', !!isole && mere(s.t.phenomene) !== isole);
    });
    Object.keys(hubsPlan).forEach(function (c) {
      var h = hubsPlan[c];
      h.g.classList.toggle('cache', !!isole && h.h.lignes.map(mere).indexOf(isole) < 0);
    });
    placerLibellesPlan();
  }

  function ouvrirHub(cle, defiler) {
    var h = HUB[cle]; if (!h) return;
    marquer(null);
    if (hubsPlan[cle]) hubsPlan[cle].g.setAttribute('aria-pressed', 'true');
    courantHub = cle; courant = null;
    var html = '<button type="button" class="carte-btn ferme" aria-label="Fermer la fiche">Fermer</button>';
    html += '<div class="meta"><span class="tag">Correspondance</span>' + h.lignes.map(function (c) {
      return '<span class="tag" style="border-left:4px solid ' + couleurLigne(c) + '">Ligne ' + esc(libelleLigne(c)) + '</span>';
    }).join('') + '</div>';
    html += '<h2 id="fiche-titre">' + esc(h.label) + '</h2>';
    if (h.note) html += '<p>' + esc(h.note) + '</p>';
    html += '<h3>Théories réunies ici</h3><ul class="hub-liste">' + h.ids.map(function (i) {
      var t = byId[String(i)]; if (!t) return '';
      return '<li><button type="button" class="lien-station" data-id="' + t.id + '"><span class="an">' + esc(t.annee) + '</span> ' + esc(t.nom) +
        ' <span class="lg-mini" style="background:' + couleurLigne(t.phenomene) + '"></span></button></li>';
    }).join('') + '</ul>';
    fiche.innerHTML = html;
    fiche.setAttribute('aria-labelledby', 'fiche-titre');
    fiche.querySelector('.ferme').addEventListener('click', fermer);
    fiche.querySelectorAll('.lien-station').forEach(function (b) { b.addEventListener('click', function () { ouvrir(b.getAttribute('data-id'), true); }); });
    if (history.replaceState) history.replaceState(null, '', '#correspondance-' + cle);
    afficherFiche(defiler);
  }
  var courantHub = null;
  function marquer(id) {
    [stationsEl, stationsPlan].forEach(function (reg) { Object.keys(reg).forEach(function (k) { reg[k].g.setAttribute('aria-pressed', String(k === id)); }); });
    Object.keys(hubsPlan).forEach(function (c) { hubsPlan[c].g.setAttribute('aria-pressed', String(!!id && HUB_DE[id] === c)); });
    courantHub = null;
  }


  /* =================================================================
     SURVOL — survoler une station, une correspondance ou une voie éclaire
     les lignes concernées, estompe le reste, fait circuler un flux le long
     des voies éclairées et affiche une bulle. Le focus clavier produit le
     même effet. Avec prefers-reduced-motion : éclairage sans mouvement.
     ================================================================= */
  var bulle = document.createElement('div');
  bulle.className = 'carte-bulle';
  bulle.setAttribute('aria-hidden', 'true');
  bulle.hidden = true;
  page.appendChild(bulle);

  function lignesDe(e) {
    var hub = e.getAttribute('data-hub');
    if (hub && HUB[hub]) return HUB[hub].lignes.map(mere);
    var l = e.getAttribute('data-ligne');
    return l ? l.split(' ').map(mere) : [];
  }
  function eclairer(svgEl, lignes, cible) {
    svgEl.classList.add('survol-actif');
    svgEl.querySelectorAll('[data-ligne],[data-hub]').forEach(function (e) {
      var ls = lignesDe(e);
      e.classList.toggle('allume', ls.some(function (c) { return lignes.indexOf(c) >= 0; }));
    });
    svgEl.querySelectorAll('.survole').forEach(function (e) { e.classList.remove('survole'); });
    if (cible) cible.classList.add('survole');
  }
  function eteindre(svgEl) {
    svgEl.classList.remove('survol-actif');
    svgEl.querySelectorAll('.allume,.survole').forEach(function (e) { e.classList.remove('allume'); e.classList.remove('survole'); });
    bulle.hidden = true;
  }
  function montrerBulle(html, x, y) {
    bulle.innerHTML = html;
    bulle.hidden = false;
    var w = bulle.offsetWidth, h = bulle.offsetHeight;
    var bx = Math.min(x + 16, window.innerWidth - w - 8), by = y + 18;
    if (by + h > window.innerHeight - 8) by = y - h - 12;
    bulle.style.left = Math.max(8, bx) + 'px';
    bulle.style.top = Math.max(8, by) + 'px';
  }
  function texteStation(t) {
    return '<b>' + esc(nomCourt(t)) + '</b> · ' + esc(t.annee || '—') + '<span class="titre">' + esc(t.nom) + '</span>' +
      '<span class="meta-b"><i style="background:' + couleurLigne(t.phenomene) + '"></i>' + esc(libelleLigne(t.phenomene)) +
      ' · ' + esc(NIV[t.niveau_code] ? NIV[t.niveau_code].court : '') + '</span>';
  }
  function texteHub(h) {
    return '<b>' + esc(h.label) + '</b> · correspondance<span class="titre">' + h.ids.length + ' théorie' + (h.ids.length > 1 ? 's' : '') + ' réunie' + (h.ids.length > 1 ? 's' : '') + '</span>' +
      '<span class="meta-b">' + h.lignes.map(function (c) { return '<i style="background:' + couleurLigne(c) + '"></i>' + esc(libelleLigne(c)); }).join('&ensp;') + '</span>';
  }
  function texteLigne(code) {
    var m = mere(code), l = LIGNE[m];
    var n = THEORIES.filter(function (t) { return mere(t.phenomene) === m; }).length;
    return '<b>' + esc(l.label) + '</b><span class="titre">' + n + ' stations · cliquez pour isoler la ligne</span>';
  }

  function installerSurvol(svgEl) {
    if (!svgEl) return;
    // voies : une zone de survol large, invisible, et un calque de flux par tronçon
    svgEl.querySelectorAll('.voie').forEach(function (v) {
      var code = v.getAttribute('data-ligne');
      var cible = v.cloneNode(false);
      cible.setAttribute('class', 'voie-cible'); cible.removeAttribute('stroke');
      v.parentNode.insertBefore(cible, v.nextSibling);
      var flux = v.cloneNode(false);
      flux.setAttribute('class', 'flux'); flux.removeAttribute('stroke');
      v.parentNode.insertBefore(flux, cible);
      cible.addEventListener('pointerenter', function (e) {
        eclairer(svgEl, [mere(code)], null);
        if (e.pointerType === 'mouse') montrerBulle(texteLigne(code), e.clientX, e.clientY);
      });
      cible.addEventListener('pointermove', function (e) { if (!bulle.hidden) montrerBulle(bulle.innerHTML, e.clientX, e.clientY); });
      cible.addEventListener('pointerleave', function () { eteindre(svgEl); });
      cible.addEventListener('click', function () { isoler(mere(code)); });
    });
    function brancher(g, lignes, html) {
      g.addEventListener('pointerenter', function (e) {
        eclairer(svgEl, lignes(), g);
        if (e.pointerType === 'mouse') montrerBulle(html(), e.clientX, e.clientY);
      });
      g.addEventListener('pointermove', function (e) { if (!bulle.hidden) montrerBulle(bulle.innerHTML, e.clientX, e.clientY); });
      g.addEventListener('pointerleave', function () { eteindre(svgEl); });
      g.addEventListener('focus', function () {
        eclairer(svgEl, lignes(), g);
        var r = g.getBoundingClientRect();
        montrerBulle(html(), r.right, r.top + r.height / 2 - 10);
      });
      g.addEventListener('blur', function () { eteindre(svgEl); });
    }
    svgEl.querySelectorAll('.station[data-id]').forEach(function (g) {
      var t = byId[g.getAttribute('data-id')]; if (!t) return;
      var hub = HUB_DE[String(t.id)];
      brancher(g, function () {
        var ls = [mere(t.phenomene)];
        var c = CORRESP[String(t.id)]; if (c && svgEl === svg) c.lignes.forEach(function (x) { if (ls.indexOf(mere(x)) < 0) ls.push(mere(x)); });
        return ls;
      }, function () { return texteStation(t); });
    });
    svgEl.querySelectorAll('.hub[data-hub]').forEach(function (g) {
      var h = HUB[g.getAttribute('data-hub')];
      brancher(g, function () { return h.lignes.map(mere); }, function () { return texteHub(h); });
    });
  }
  installerSurvol(svg);
  installerSurvol(svgP);


  var large = window.matchMedia('(min-width: 901px)');
  // place la fiche : à droite de la carte sur grand écran, sous la carte sinon
  function afficherFiche(defiler) {
    fiche.hidden = false;
    page.classList.add('fiche-ouverte');
    // la fiche se cale sous les bandeaux collants (menu du site, réglages de la carte)
    var haut = 16;
    document.querySelectorAll('.sitenav, .carte-barre').forEach(function (e) {
      if (getComputedStyle(e).position === 'sticky') haut += e.getBoundingClientRect().height;
    });
    page.style.setProperty('--haut-fiche', haut + 'px');
    fiche.scrollTop = 0;
    if (large.matches) {
      // la carte rétrécit : on ramène l'élément choisi dans la partie visible
      requestAnimationFrame(function () { if (courant) montrerStation(courant); else if (courantHub) montrerHub(courantHub); });
      if (defiler) {
        var r = fiche.getBoundingClientRect();
        if (r.top > window.innerHeight * .6 || r.bottom < 80) document.querySelector('.carte-scene').scrollIntoView({ behavior: reduit() ? 'auto' : 'smooth', block: 'start' });
        fiche.focus({ preventScroll: true });
      }
    } else if (defiler) {
      fiche.scrollIntoView({ behavior: reduit() ? 'auto' : 'smooth', block: 'nearest' });
      fiche.focus({ preventScroll: true });
    }
  }
  function montrerHub(cle) {
    var h = hubsPlan[cle]; if (!h || !cadreP) return;
    var x = h.h.x * ZOOM.plan;
    if (x < cadreP.scrollLeft + 30 || x > cadreP.scrollLeft + cadreP.clientWidth - 30)
      cadreP.scrollTo({ left: Math.max(0, x - cadreP.clientWidth / 2), behavior: reduit() ? 'auto' : 'smooth' });
  }

  /* ---------- fiche de station ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function blocVideo(v) {
    if (!v) return '<p class="avenir">Vidéo courte à venir.</p>';
    return '<div class="media" data-video="' + esc(v) + '"><button type="button">▶ Lire la vidéo</button></div>' +
      '<p class="avenir">Rien n\u2019est chargé avant le clic. La lecture peut déposer des cookies chez l\u2019hébergeur de la vidéo.</p>';
  }
  function lancerVideo(box) {
    var v = box.getAttribute('data-video');
    var yt = v.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/) || (/^[\w-]{11}$/.test(v) ? [0, v] : null);
    var html;
    if (/\.(mp4|webm)(\?|$)/i.test(v)) html = '<video controls preload="none" src="' + esc(v) + '"></video>';
    else if (yt) html = '<iframe title="Vidéo" src="https://www.youtube-nocookie.com/embed/' + yt[1] + '?autoplay=1" allow="autoplay; fullscreen" allowfullscreen></iframe>';
    else html = '<iframe title="Vidéo" src="' + esc(v) + '" allow="fullscreen" allowfullscreen></iframe>';
    box.innerHTML = html;
    var m = box.querySelector('video'); if (m) m.play && m.play().catch(function () {});
  }
  function blocFiche(nom) {
    var f = nom && FICHES[nom];
    if (!f) return '<p class="avenir">Fiche détaillée à venir.</p>';
    var h = '';
    if (f.statut) h += '<p class="avenir">Statut : ' + esc(f.statut) + '</p>';
    if (f.reperes) h += '<h3>Repères</h3><p>' + esc(f.reperes) + '</p>';
    if (f.concepts && f.concepts.length) h += '<h3>Concepts clés</h3>' + f.concepts.map(function (c) { return '<p><b>' + esc(c.terme) + '</b> — ' + esc(c.definition) + '</p>'; }).join('');
    if (f.extrait && f.extrait.texte) h += '<h3>Extrait commenté</h3><p><i>« ' + esc(f.extrait.texte) + ' »</i>' + (f.extrait.source ? ' (' + esc(f.extrait.source) + ')' : '') + '</p>' + (f.extrait.commentaire ? '<p>' + esc(f.extrait.commentaire) + '</p>' : '');
    if (f.lecture_critique) h += '<h3>Lecture critique</h3><p>' + esc(f.lecture_critique) + '</p>';
    if (f.question) h += '<h3>Question de discussion</h3><p>' + esc(f.question) + '</p>';
    if (f.references && f.references.length) h += '<h3>Références</h3>' + f.references.map(function (r) { return '<p>' + esc(r) + '</p>'; }).join('');
    return h;
  }

  var courant = null;
  function ouvrir(id, defiler) {
    var t = byId[id]; if (!t) return;
    marquer(id);
    courant = id;
    var l = LIGNE[t.phenomene] || { court: t.phenomene, label: t.phenomene };
    var b = BRANCHE[id];
    var x = EXTRA[id] || {};
    var c = CORRESP[id];
    var h = '<button type="button" class="carte-btn ferme" aria-label="Fermer la fiche">Fermer</button>';
    h += '<div class="meta"><span class="tag">' + esc(t.annee || '—') + '</span>' +
      '<span class="tag">' + esc(NIV[t.niveau_code] ? NIV[t.niveau_code].court : t.niveau) + '</span>' +
      '<span class="tag" style="border-left:4px solid ' + couleurLigne(t.phenomene) + '">Ligne ' + esc(libelleLigne(t.phenomene)) + (b ? ' · ' + esc(b.b.label) : '') + '</span></div>';
    h += '<h2 id="fiche-titre">' + esc(t.nom) + '</h2><p class="aut">' + esc(t.auteurs) + '</p>';
    if (t.resume) h += '<h3>En bref</h3><p>' + esc(t.resume) + '</p>';
    if (t.lecture_critique) h += '<h3>Lecture critique du registre</h3><p>' + esc(t.lecture_critique) + '</p>';
    if (b) h += '<h3>Branche · ' + esc(b.b.label) + '</h3><p>' + esc(b.b.resume) + '</p>';
    if (HUB_DE[id] && vue === 'plan') {
      var hb = HUB[HUB_DE[id]];
      h += '<h3>Correspondance · ' + esc(hb.label) + '</h3><p>' + esc(hb.note || '') + '</p>';
    } else if (c) h += '<h3>Correspondance</h3><p>' + esc(c.note) + '</p>';
    h += '<h3>Fiche détaillée</h3>' + blocFiche(x.fiche);
    h += '<h3>Vidéo</h3>' + blocVideo(x.video);
    h += '<a class="lien" href="' + REGISTRE_URL + '">Voir le registre complet</a>';
    fiche.innerHTML = h;
    fiche.setAttribute('aria-labelledby', 'fiche-titre');
    fiche.querySelector('.ferme').addEventListener('click', fermer);
    var m = fiche.querySelector('.media'); if (m) m.querySelector('button').addEventListener('click', function () { lancerVideo(m); });
    if (history.replaceState) history.replaceState(null, '', '#' + ANCRE[id]);
    montrerStation(id);
    afficherFiche(defiler);
  }
  function fermer() {
    var retour = null;
    if (vue === 'plan') {
      if (courantHub && hubsPlan[courantHub]) retour = hubsPlan[courantHub].g;
      else if (courant && stationsPlan[courant]) retour = stationsPlan[courant].g;
      else if (courant && HUB_DE[courant] && hubsPlan[HUB_DE[courant]]) retour = hubsPlan[HUB_DE[courant]].g;
    } else if (courant && stationsEl[courant]) retour = stationsEl[courant].g;
    marquer(null);
    if (retour) retour.focus();
    courant = null; fiche.hidden = true; fiche.innerHTML = '';
    page.classList.remove('fiche-ouverte');
    if (history.replaceState) history.replaceState(null, '', location.pathname);
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !fiche.hidden) fermer(); });

  /* ---------- commandes ---------- */
  function presse(groupe, actif) {
    document.querySelectorAll('[data-groupe="' + groupe + '"]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-val') === actif));
    });
  }
  document.querySelectorAll('[data-groupe="mode"]').forEach(function (b) {
    b.addEventListener('click', function () { mode = b.getAttribute('data-val'); presse('mode', mode); majLegende(); peindre(); });
  });
  document.querySelectorAll('[data-groupe="noms"]').forEach(function (b) {
    b.addEventListener('click', function () { noms = b.getAttribute('data-val'); presse('noms', noms); peindre(); });
  });
  document.querySelectorAll('[data-groupe="theme"]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-val');
      if (v === 'auto') page.removeAttribute('data-theme'); else page.setAttribute('data-theme', v);
      presse('theme', v); majLegende(); peindre();
      try { localStorage.setItem('carte-theme', v); } catch (e) {}
    });
  });

  var legende = document.getElementById('legende');
  var nbParLigne = {};
  THEORIES.forEach(function (t) { var m = mere(t.phenomene); nbParLigne[m] = (nbParLigne[m] || 0) + 1; });
  function majLegende() {
    legende.innerHTML = '';
    if (mode === 'fawcett') {
      TAX.niveaux.forEach(function (n) {
        var s = document.createElement('span'); s.className = 'lg'; s.style.cursor = 'default';
        s.innerHTML = '<span class="puce" style="background:' + couleurNiveau(n.code) + '"></span>' + esc(n.court);
        legende.appendChild(s);
      });
      return;
    }
    LIGNES.forEach(function (l) {
      if (l.brancheDe) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'lg';
      b.setAttribute('aria-pressed', String(isole === l.code));
      b.setAttribute('aria-label', 'Isoler la ligne ' + l.label + ', ' + (nbParLigne[l.code] || 0) + ' stations');
      b.innerHTML = '<span class="puce" style="background:' + couleurLigne(l.code) + '"></span>' + esc(l.court) + ' <span class="n">' + (nbParLigne[l.code] || 0) + '</span>';
      b.addEventListener('click', function () { isoler(l.code); });
      legende.appendChild(b);
    });
  }

  function isoler(code) {
    isole = isole === code ? null : code;
    majLegende(); peindre();
    var note = document.getElementById('note-ligne');
    var br = isole ? LIGNES.filter(function (l) { return l.brancheDe === isole; }).map(function (l) { return l.label; }) : [];
    note.textContent = isole ? (LIGNE[isole].label + (br.length ? ', avec sa branche ' + br.join(', ') : '') + (LIGNE[isole].note ? ' — ' + LIGNE[isole].note : '')) : '';
    if (!isole) return;
    var cible = colonne.querySelector('.nom-ligne[data-ligne="' + isole + '"]');
    if (!cible) return;
    var r = cible.getBoundingClientRect();
    if (r.top < 80 || r.bottom > window.innerHeight - 40)
      window.scrollBy({ top: r.top - window.innerHeight * 0.3, behavior: reduit() ? 'auto' : 'smooth' });
  }
  function reduit() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

  // amène une station dans la partie visible du cadre défilant
  var cadre = document.getElementById('cadre-chrono');
  var cadreP = document.getElementById('cadre-plan');
  function montrerStation(id) {
    if (vue === 'plan') {
      var sp = stationsPlan[id] || (HUB_DE[id] && hubsPlan[HUB_DE[id]] && { x: hubsPlan[HUB_DE[id]].h.x });
      if (!sp || !cadreP) return;
      var spx = sp.x * ZOOM.plan;
      if (spx < cadreP.scrollLeft + 30 || spx > cadreP.scrollLeft + cadreP.clientWidth - 30)
        cadreP.scrollTo({ left: Math.max(0, spx - cadreP.clientWidth / 2), behavior: reduit() ? 'auto' : 'smooth' });
      return;
    }
    var p = POS[id]; if (!p || !cadre) return;
    var vis = cadre.clientWidth - 110, px = p.x * ZOOM.chrono;
    if (px < cadre.scrollLeft + 20 || px > cadre.scrollLeft + vis - 20)
      cadre.scrollTo({ left: Math.max(0, px - vis / 2), behavior: reduit() ? 'auto' : 'smooth' });
  }


  /* =================================================================
     ZOOM — boutons − / + / Ajuster, pincement du pavé tactile ou
     Ctrl (⌘) + molette, double-clic sur le fond de carte, touches + et −.
     Le point visé reste sous le pointeur. En zoom avant, le texte grossit
     moins que le dessin : la place gagnée sert à nommer davantage de stations.
     Faire glisser le fond de carte déplace la vue.
     ================================================================= */
  var ZMIN = 0.25, ZMAX = 4;
  var BASE = { plan: PL ? [PL.largeur, PL.hauteur] : [0, 0], chrono: [W, H] };
  function svgDe(v) { return v === 'plan' ? svgP : svg; }
  function cadreDe(v) { return v === 'plan' ? cadreP : cadre; }
  function colonneDe(v) { return v === 'plan' ? 0 : 110; }
  var relayout = null;
  function appliquerZoom(v, k, cx, cy) {
    var sv = svgDe(v), cd = cadreDe(v); if (!sv || !cd) return;
    k = Math.max(ZMIN, Math.min(ZMAX, k));
    var k0 = ZOOM[v]; if (Math.abs(k - k0) < 1e-3) return;
    var rc = cd.getBoundingClientRect(), rs = sv.getBoundingClientRect(), col = colonneDe(v);
    if (cx == null) { cx = rc.left + col + (rc.width - col) / 2; cy = Math.max(rs.top, 0) + Math.min(rs.bottom, window.innerHeight) / 2 - Math.max(rs.top, 0) / 2; }
    var px = (cx - rs.left) / k0, py = (cy - rs.top) / k0;
    ZOOM[v] = k;
    sv.setAttribute('width', BASE[v][0] * k); sv.setAttribute('height', BASE[v][1] * k);
    sv.style.setProperty('--t', tTexte(k));
    if (v === 'chrono') {
      colonne.style.height = BASE.chrono[1] * k + 'px';
      colonne.querySelectorAll('.nom-ligne').forEach(function (b) { b.style.top = (+b.getAttribute('data-y') * k - 11) + 'px'; });
    }
    // garder le point visé sous le pointeur : défilement horizontal du cadre, vertical de la page
    cd.scrollLeft = px * k - (cx - rc.left - col);
    var rs2 = sv.getBoundingClientRect();
    window.scrollBy({ top: rs2.top + py * k - cy, behavior: 'instant' }); // le site défile en douceur : ici, il faut un saut immédiat
    afficherZoom();
    clearTimeout(relayout);
    relayout = setTimeout(peindre, 140);
  }
  function afficherZoom() {
    var o = document.getElementById('zoom-niveau');
    if (o) o.textContent = Math.round(ZOOM[vue] * 100) + ' %';
    document.querySelectorAll('[data-zoom="moins"]').forEach(function (b) { b.disabled = ZOOM[vue] <= ZMIN + 1e-3; });
    document.querySelectorAll('[data-zoom="plus"]').forEach(function (b) { b.disabled = ZOOM[vue] >= ZMAX - 1e-3; });
  }
  function ajuster() {
    var cd = cadreDe(vue); if (!cd) return;
    var k = (cd.clientWidth - colonneDe(vue) - 8) / BASE[vue][0];
    appliquerZoom(vue, k);
    cd.scrollLeft = 0;
  }
  document.querySelectorAll('[data-zoom]').forEach(function (b) {
    b.addEventListener('click', function () {
      var a = b.getAttribute('data-zoom');
      if (a === 'plus') appliquerZoom(vue, ZOOM[vue] * 1.25);
      else if (a === 'moins') appliquerZoom(vue, ZOOM[vue] / 1.25);
      else ajuster();
    });
  });
  [cadre, cadreP].forEach(function (cd) {
    if (!cd) return;
    var v = cd === cadreP ? 'plan' : 'chrono';
    // pincement du pavé tactile (le navigateur l'envoie comme Ctrl + molette) ou Ctrl/⌘ + molette
    cd.addEventListener('wheel', function (e) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      appliquerZoom(v, ZOOM[v] * Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY);
    }, { passive: false });
    // double-clic sur le fond : zoom avant à cet endroit (Maj + double-clic : arrière)
    cd.addEventListener('dblclick', function (e) {
      if (e.target.closest('.station, .hub')) return;
      e.preventDefault();
      appliquerZoom(v, ZOOM[v] * (e.shiftKey ? 1 / 1.6 : 1.6), e.clientX, e.clientY);
    });
    // glisser le fond de carte pour se déplacer
    var glisse = null;
    cd.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('.station, .hub, .nom-ligne')) return;
      glisse = { x: e.clientX, y: e.clientY, sl: cd.scrollLeft, bouge: false };
    });
    window.addEventListener('pointermove', function (e) {
      if (!glisse) return;
      var dx = e.clientX - glisse.x, dy = e.clientY - glisse.y;
      if (!glisse.bouge && Math.hypot(dx, dy) < 5) return;
      if (!glisse.bouge) { glisse.bouge = true; cd.classList.add('glisse'); }
      cd.scrollLeft = glisse.sl - dx;
      window.scrollBy({ top: -(e.movementY || 0), behavior: 'instant' });
      eteindre(svgDe(v));
    });
    window.addEventListener('pointerup', function () {
      if (!glisse) return;
      if (glisse.bouge) {
        // le glisser ne doit pas valoir clic (isolement d'une ligne)
        cd.addEventListener('click', function stop(ev) { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true });
      }
      cd.classList.remove('glisse');
      glisse = null;
    });
    // touches + et − quand le focus est dans la carte
    cd.addEventListener('keydown', function (e) {
      if (e.key === '+' || e.key === '=') { e.preventDefault(); appliquerZoom(v, ZOOM[v] * 1.25); }
      else if (e.key === '-' || e.key === '_') { e.preventDefault(); appliquerZoom(v, ZOOM[v] / 1.25); }
    });
  });

  var vue = 'plan', dejaVu = {};
  function montrerVue(v) {
    vue = v === 'chrono' ? 'chrono' : 'plan';
    presse('vue', vue);
    document.querySelectorAll('[data-vue]').forEach(function (e) { e.hidden = e.getAttribute('data-vue') !== vue; });
    if (!dejaVu[vue]) {
      dejaVu[vue] = true;
      // sur petit écran, on ouvre chaque vue là où le réseau se densifie
      if (vue === 'chrono' && cadre && cadre.scrollWidth > cadre.clientWidth + 40) cadre.scrollLeft = xAnnee(1968) * ZOOM.chrono;
      if (vue === 'plan' && cadreP && cadreP.scrollWidth > cadreP.clientWidth + 40) cadreP.scrollLeft = 260 * ZOOM.plan;
    }
    peindre();
    afficherZoom();
    if (courant) montrerStation(courant);
    try { localStorage.setItem('carte-vue', vue); } catch (e) {}
  }
  document.querySelectorAll('[data-groupe="vue"]').forEach(function (b) {
    b.addEventListener('click', function () { montrerVue(b.getAttribute('data-val')); });
  });

  if (nuit && nuit.addEventListener) nuit.addEventListener('change', function () { majLegende(); peindre(); });

  /* ---------- démarrage ---------- */
  try {
    var th = localStorage.getItem('carte-theme');
    if (th === 'clair' || th === 'sombre') { page.setAttribute('data-theme', th); presse('theme', th); }
  } catch (e) {}
  // la barre de réglages se colle sous le menu du site, pas derrière lui
  function caler() {
    var nav = document.querySelector('.sitenav'), barre = document.querySelector('.carte-barre');
    if (!nav || !barre) return;
    barre.style.top = getComputedStyle(nav).position === 'sticky' ? nav.getBoundingClientRect().height + 'px' : '';
  }
  caler();
  window.addEventListener('resize', caler);
  majLegende();
  var v0 = 'plan';
  try { if (localStorage.getItem('carte-vue') === 'chrono') v0 = 'chrono'; } catch (e) {}
  montrerVue(v0);
  function suivreAncre(defiler) {
    var h = decodeURIComponent(location.hash.replace(/^#/, ''));
    var m = h.match(/^correspondance-(.+)$/);
    if (m && HUB[m[1]]) { if (vue !== 'plan') montrerVue('plan'); ouvrirHub(m[1], defiler); }
    else if (PAR_ANCRE[h]) ouvrir(PAR_ANCRE[h], defiler);
  }
  if (location.hash) suivreAncre(true);
  window.addEventListener('hashchange', function () { suivreAncre(true); });
})();
