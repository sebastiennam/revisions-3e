/* Site de révision : toutes les réponses sont calculées à la construction (donnees.js) ; ici, on compare et on affiche.
   Résultats gardés dans le navigateur (localStorage), jamais envoyés. */
(function () {
  "use strict";
  const D = window.DONNEES;
  const vue = document.getElementById("vue");
  const CLE = "revisions3e-v2";

  // ------------------------------------------------------------ état sauvegardé
  function lire() { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } }
  let etat = Object.assign({ comp: {}, pb: {}, vues: {} }, lire());
  function sauver() { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) { /* navigation privée */ } }

  // ------------------------------------------------------------ outils
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const melange = (t) => { const a = t.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const hasard = (t) => t[Math.floor(Math.random() * t.length)];
  function lireNombre(s) {
    s = String(s).trim().replace(/\s/g, "").replace(/[−–]/g, "-").replace(",", ".");
    const f = s.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
    if (f) return +f[2] === 0 ? null : parseFloat(f[1]) / parseFloat(f[2]);
    if (!/^-?\d*\.?\d+$/.test(s)) return null;
    return parseFloat(s);
  }
  const fmt = (x) => String(Math.round(x * 10000) / 10000).replace(".", ",").replace("-", "−");
  const fracHTML = (a, b) => b === 1 ? fmt(a) : `${a < 0 ? "−" : ""}<span class="frac"><span>${Math.abs(a)}</span><span>${b}</span></span>`;
  const proche = (a, b, tol) => Math.abs(a - b) <= (tol || 0) + 1e-9;

  // ------------------------------------------------------------ expressions littérales (« 3x − 2(x + 1) »)
  function normaliser(s, lettre) {
    return String(s).toLowerCase().replace(/\s/g, "").replace(/[−–]/g, "-").replace(/[×·]/g, "*").replace(/÷/g, "/")
      .replace(/,/g, ".").replace(/²/g, "^2").replace(/³/g, "^3")
      // multiplication implicite : 3x, 2(, )(, x(, )x
      .replace(new RegExp(`(\\d|\\)|${lettre})(?=${lettre}|\\()`, "g"), "$1*")
      .replace(new RegExp(`\\)(?=\\d)`, "g"), ")*");
  }
  function evaluer(s, lettre, x) {   // analyse descendante : + − × ÷ ^ parenthèses ; renvoie null si l'écriture est invalide
    let i = 0;
    const voir = () => s[i];
    function expr() { let v = terme(); while (voir() === "+" || voir() === "-") { const o = s[i++]; const w = terme(); v = o === "+" ? v + w : v - w; } return v; }
    function terme() { let v = facteur(); while (voir() === "*" || voir() === "/") { const o = s[i++]; const w = facteur(); v = o === "*" ? v * w : v / w; } return v; }
    function facteur() { if (voir() === "-") { i++; return -facteur(); } if (voir() === "+") { i++; return facteur(); } return puissance(); }
    function puissance() { const b = atome(); if (voir() === "^") { i++; return Math.pow(b, facteur()); } return b; }
    function atome() {
      if (voir() === "(") { i++; const v = expr(); if (s[i++] !== ")") throw 0; return v; }
      if (voir() === lettre) { i++; return x; }
      const m = s.slice(i).match(/^\d+(\.\d+)?/); if (!m) throw 0; i += m[0].length; return parseFloat(m[0]);
    }
    try { const v = expr(); return i === s.length && isFinite(v) ? v : null; } catch (e) { return null; }
  }
  function memeExpression(a, b, lettre) {   // égalité testée en plusieurs valeurs
    for (const x of [-2.3, 0.7, 1.9, 3.4]) {
      const va = evaluer(a, lettre, x), vb = evaluer(b, lettre, x);
      if (va === null || vb === null || Math.abs(va - vb) > 1e-6 * Math.max(1, Math.abs(vb))) return false;
    }
    return true;
  }
  function estReduite(s, lettre) {   // pas de parenthèse, un seul terme par degré
    if (/[()]/.test(s)) return false;
    const termes = s.replace(/(?!^)([+-])/g, "|$1").split("|").filter((t) => t !== "");
    const vus = new Set();
    for (const t of termes) {
      let d = 0;
      const re = new RegExp(`${lettre}(\\^(\\d+))?`, "g"); let m;
      while ((m = re.exec(t))) d += m[2] ? +m[2] : 1;
      if (vus.has(d)) return false;
      vus.add(d);
    }
    return true;
  }

  // ------------------------------------------------------------ maîtrise
  const toutesComp = () => D.programme.flatMap((ch) => ch.competences.map((c) => Object.assign({ chap: ch }, c)));
  const comp = (cid) => toutesComp().find((c) => c.id === cid);
  function stats(cid) {
    const h = etat.comp[cid] || [];
    const d = h.slice(-10);
    const taux = d.length ? d.reduce((a, b) => a + b, 0) / d.length : 0;
    return { n: h.length, taux, score: taux * Math.min(1, h.length / 10) };
  }
  function palier(cid) {
    const s = stats(cid);
    if (s.n < 3) return { cls: "p0", nom: "À découvrir", etoiles: 0 };
    if (s.taux < 0.5) return { cls: "p1", nom: "À retravailler", etoiles: 1 };
    if (s.taux < 0.8 || s.n < 8) return { cls: "p2", nom: "En progrès", etoiles: 2 };
    return { cls: "p3", nom: "Acquis", etoiles: 3 };
  }
  const etoiles = (k) => `<span class="etoiles" aria-label="${k} étoile${k > 1 ? "s" : ""} sur 3">${"★".repeat(k)}<span class="vide">${"★".repeat(3 - k)}</span></span>`;
  const scoreChap = (ch) => ch.competences.reduce((a, c) => a + stats(c.id).score, 0) / ch.competences.length;
  const FAMILLES = { pythagore: "Pythagore et calcul numérique", fonctions: "Fonctions", calcul: "Relatifs, fractions, puissances" };
  // pour le niveau : le meilleur score obtenu dans chaque famille de problèmes
  // étoiles d'un problème : ★ résultats ≥ 50 %, ★★ ≥ 80 %, ★★★ ≥ 80 % ET rédaction complète (grille + photo à chaque question)
  const etoilesPb = (id) => (etat.pb[id] || {}).etoiles || 0;
  const meilleurFamille = (f) => Math.max(0, ...D.problemes.filter((p) => p.famille === f).map((p) => etoilesPb(p.id)));
  const scorePb = () => Object.keys(FAMILLES).reduce((a, f) => a + meilleurFamille(f) / 3, 0) / Object.keys(FAMILLES).length;
  const redigesComplets = () => D.problemes.filter((p) => etoilesPb(p.id) === 3).length;
  const familleRedigee = () => Object.keys(FAMILLES).every((f) => meilleurFamille(f) === 3);
  function scoreGroupe(g) {
    const chs = D.programme.filter((c) => c.groupe === g);
    return chs.reduce((a, c) => a + scoreChap(c), 0) / chs.length;
  }
  const NIVEAUX = [[0, "Échauffement"], [0.2, "Apprenti"], [0.4, "Confirmé"], [0.6, "Expert"], [0.8, "Prêt pour le contrôle !"]];
  // « Prêt pour le contrôle ! » exige au moins un problème entièrement rédigé dans chaque famille
  const nomNiveau = (x) => NIVEAUX.filter((n) => x >= n[0] && (n[0] < 0.8 || familleRedigee())).pop()[1];
  const jauge = (x) => `<div class="jauge" role="progressbar" aria-valuenow="${Math.round(x * 100)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.round(x * 100)}%"></span></div>`;
  // ------------------------------------------------------------ photos des rédactions (restent sur l'appareil)
  const PHOTOS = (function () {
    let base = null;
    const memoire = {};
    function ouvrir() {
      if (base) return base;
      base = new Promise((ok) => {
        try {
          const r = indexedDB.open("revisions3e-photos", 1);
          r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "cle" });
          r.onsuccess = () => ok(r.result);
          r.onerror = () => ok(null);
        } catch (e) { ok(null); }
      });
      return base;
    }
    async function poser(obj) {
      memoire[obj.cle] = obj;
      const db = await ouvrir(); if (!db) return;
      try { db.transaction("photos", "readwrite").objectStore("photos").put(obj); } catch (e) { /* stockage indisponible */ }
    }
    async function tout() {
      const db = await ouvrir();
      if (!db) return Object.values(memoire);
      return new Promise((ok) => {
        try {
          const r = db.transaction("photos").objectStore("photos").getAll();
          r.onsuccess = () => ok(r.result || []); r.onerror = () => ok(Object.values(memoire));
        } catch (e) { ok(Object.values(memoire)); }
      });
    }
    async function vider() {
      for (const k in memoire) delete memoire[k];
      const db = await ouvrir(); if (!db) return;
      try { db.transaction("photos", "readwrite").objectStore("photos").clear(); } catch (e) { /* rien */ }
    }
    return { poser, tout, vider };
  })();
  function reduire(fichier) {   // photo réduite (1000 px, JPEG) pour ne pas saturer le téléphone
    return new Promise((ok, ko) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1000 / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        ok(c.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = ko;
      img.src = URL.createObjectURL(fichier);
    });
  }
  // zone « photographie ta rédaction » ; rappel(dataURL) quand une photo est prise
  function zonePhoto(cle, titre, rappel) {
    const div = document.createElement("div");
    div.className = "photo-zone";
    div.innerHTML = `<label class="btn second photo-btn"><span>📷 Prends ta rédaction en photo</span>
        <input type="file" accept="image/*" capture="environment" hidden></label>
      <small class="sous">La photo reste sur ton téléphone : elle n'est envoyée à personne.</small><div class="photo-apercu"></div>`;
    div.querySelector("input").addEventListener("change", async (ev) => {
      const f = ev.target.files && ev.target.files[0]; if (!f) return;
      try {
        const data = await reduire(f);
        await PHOTOS.poser({ cle, titre, data, date: new Date().toISOString() });
        div.querySelector(".photo-apercu").innerHTML = `<img src="${data}" alt="Photo de ta rédaction">`;
        div.querySelector(".photo-btn span").textContent = "📷 Reprendre la photo";
        rappel(data);
      } catch (e) { div.querySelector(".photo-apercu").textContent = "La photo n'a pas pu être lue."; }
    });
    return div;
  }

  // ------------------------------------------------------------ phrase de réponse recopiée (à la place de la photo)
  const estTelephone = () => (window.matchMedia && matchMedia("(pointer: coarse)").matches) || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const UNITES = {
    "m": "m|mètres?|metres?", "m²": "m²|m2|mètres? carrés?|metres? carres?", "cm": "cm|centimètres?|centimetres?",
    "cm³": "cm³|cm3", "€": "€|euros?", "°C": "°\\s*c|°|degrés?|degres?", "min": "min|minutes?", "h": "h|heures?",
    "s": "s|secondes?", "points": "points?", "km": "km|kilomètres?|kilometres?",
  };
  function nombresDans(t) {
    return (t.replace(/[−–]/g, "-").match(/-?\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d+)?|-?\d+(?:[.,]\d+)?/g) || [])
      .map((x) => parseFloat(x.replace(/[ \u00a0\u202f]/g, "").replace(",", ".")));
  }
  const contientNombre = (t, v, tol) => nombresDans(t).some((x) => Math.abs(x - v) <= (tol || 0) + 1e-9);
  const negatif = (t) => /\b(ne|n['’])\s?\S+(\s+\S+)?\s+pas\b|\bpas\b|\bnon\b|\bjamais\b|\baucun/i.test(t);
  // renvoie "" si la phrase convient, sinon ce qui manque
  function verifierPhrase(t, s) {
    const brut = t.trim();
    const mots = brut.split(/\s+/).filter((m) => /[a-zA-ZÀ-ÿ]/.test(m));
    if (mots.length < 3) return "Écris une phrase complète, qui répond à la question avec les mots du problème.";
    if (s.type === "nombre") {
      if (!contientNombre(brut, s.valeur, Math.max(s.tolerance || 0, 0.001))) return "Le nombre de ta phrase ne correspond pas au résultat.";
      if (s.unite && UNITES[s.unite] && !new RegExp(`(^|[\\s\\d])(${UNITES[s.unite]})(?![a-zA-ZÀ-ÿ])`, "i").test(brut)) return "Il manque l'unité.";
    } else if (s.type === "nombres") {
      if (!s.valeurs.every((v) => contientNombre(brut, v, Math.max(s.tolerance || 0, 0.001)))) return "Ta phrase doit contenir les deux nombres trouvés.";
    } else if (s.type === "fraction") {
      // « 3/8 », « 3 sur 8 » ou « 3 élèves sur 8 »
      const ok = new RegExp(`\\b${s.num}\\s*/\\s*${s.den}\\b|\\b${s.num}(\\s+\\S+){0,2}\\s+sur\\s+${s.den}\\b`).test(brut) || contientNombre(brut, s.num / s.den, 0.001);
      if (!ok) return `Ta phrase doit contenir la fraction trouvée.`;
    } else if (s.type === "qcm") {
      const rep = s.choix[s.juste].replace(/<[^>]+>/g, "");
      if (/^(oui|non)$/i.test(rep)) {
        if (negatif(brut) !== (rep.toLowerCase() === "non")) return "Ta conclusion dit l'inverse du résultat.";
      } else {
        const nb = nombresDans(rep);
        if (nb.length ? !nb.every((v) => contientNombre(brut, v, 0.001)) : !rep.toLowerCase().split(/\s+/).filter((m) => m.length > 3).every((m) => brut.toLowerCase().includes(m)))
          return "Ta phrase ne reprend pas le résultat trouvé.";
      }
    }
    return "";
  }
  // zone « recopie ta phrase de réponse » ; rappel(ok) à la fin (juste, ou deux essais ratés)
  function zonePhrase(s, rappel) {
    const div = document.createElement("div");
    div.className = "phrase-zone";
    div.innerHTML = `<label class="sous" for="phr">Recopie ta phrase de réponse, telle que tu l'as écrite sur ton cahier :</label>
      <textarea id="phr" rows="2" placeholder="Par exemple : Donc la longueur du segment est de … cm."></textarea>
      <button class="btn" type="button">Vérifier ma phrase</button><div class="ret-phrase"></div>`;
    let essais = 0;
    const b = div.querySelector("button");
    b.addEventListener("click", () => {
      const manque = verifierPhrase(div.querySelector("textarea").value, s);
      essais++;
      const ret = div.querySelector(".ret-phrase");
      if (!manque) {
        ret.innerHTML = `<div class="retour ok"><b>Ta phrase de réponse est complète.</b></div>`;
        b.disabled = true; div.querySelector("textarea").disabled = true; rappel(true);
      } else if (essais >= 2) {
        ret.innerHTML = `<div class="retour ko"><b>${manque}</b><div class="det">Regarde la rédaction modèle pour voir ce qu'on attend.</div></div>`;
        b.disabled = true; div.querySelector("textarea").disabled = true; rappel(false);
      } else {
        ret.innerHTML = `<div class="retour ko"><b>${manque}</b> <span class="det">Corrige et revalide.</span></div>`;
      }
    });
    return div;
  }

  function noter(cid, ok) {
    (etat.comp[cid] = etat.comp[cid] || []).push(ok ? 1 : 0);
    etat.comp[cid] = etat.comp[cid].slice(-30);
    sauver();
  }
  function tirerDans(cid, deja) {
    const pool = D.questions[cid] || [];
    const vues = new Set(etat.vues[cid] || []);
    let cand = pool.filter((q) => !vues.has(q.enonce) && !deja.includes(q));
    if (!cand.length) { cand = pool.filter((q) => !deja.includes(q)); etat.vues[cid] = []; }
    const q = hasard(cand);
    (etat.vues[cid] = etat.vues[cid] || []).push(q.enonce);
    etat.vues[cid] = etat.vues[cid].slice(-20);
    return q;
  }

  // ------------------------------------------------------------ une question d'automatisme
  function champ(s) {
    if (s.type === "choix") return `<div class="choix">${s.options.map((o, j) => `<button data-j="${j}">${o}</button>`).join("")}</div>`;
    let h = "";
    if (s.type === "nombre") h = `<input inputmode="decimal" autocomplete="off" aria-label="ta réponse"> ${s.unite || ""}`;
    if (s.type === "fraction") h = `<span class="frac-saisie"><input inputmode="numeric" autocomplete="off" aria-label="numérateur"><input inputmode="numeric" autocomplete="off" aria-label="dénominateur"></span>`;
    if (s.type === "exposant") h = `<span class="puiss">${s.base}<input inputmode="numeric" autocomplete="off" aria-label="exposant"></span>`;
    if (s.type === "scientifique") h = `<input inputmode="decimal" autocomplete="off" aria-label="premier nombre" class="court"> × 10<input inputmode="numeric" autocomplete="off" aria-label="exposant" class="exp">`;
    if (s.type === "liste") h = `<input autocomplete="off" aria-label="tes réponses" placeholder="ex. 2 ; 5"> <small class="sous">sépare les nombres par un point-virgule</small>`;
    if (s.type === "expression") h = `<input class="long" data-lettre="${s.lettre}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="ton expression" placeholder="ex. 3${s.lettre} − 5">
      <small class="sous">Écris ton résultat final. Tu peux écrire les étapes avant, séparées par « = » : seul le dernier membre est corrigé. Pour « <i class="var">${s.lettre}</i> au carré », écris ${s.lettre}² ou ${s.lettre}^2.</small>`;
    return `<div class="saisie">${h}<button class="btn" data-ok>Valider</button></div>`;
  }
  // renvoie {ok, valeurs, note}
  function juger(s, vals) {
    if (s.type === "nombre") { const x = lireNombre(vals[0]); return { ok: x !== null && proche(x, s.valeur, s.tolerance), x }; }
    if (s.type === "exposant") { const x = lireNombre(vals[0]); return { ok: x !== null && x === s.valeur, x }; }
    if (s.type === "fraction") {
      const a = lireNombre(vals[0]), b = vals[1].trim() === "" ? 1 : lireNombre(vals[1]);
      if (a === null || b === null || b === 0) return { ok: false };
      const egal = proche(a * s.den, s.num * b);
      const irr = egal && Math.abs(b) === s.den;
      return { ok: irr, frac: [a, b], note: egal && !irr ? "Ta fraction est bien égale au résultat, mais elle n'est pas irréductible : simplifie-la." : "" };
    }
    if (s.type === "scientifique") {
      const m = lireNombre(vals[0]), e = lireNombre(vals[1]);
      if (m === null || e === null) return { ok: false };
      const egal = proche(m * Math.pow(10, e), s.mantisse * Math.pow(10, s.exposant), Math.abs(s.mantisse * Math.pow(10, s.exposant)) * 1e-9);
      return { ok: egal && m >= 1 && m < 10, sci: [m, e], note: egal && !(m >= 1 && m < 10) ? "Ton nombre est égal au résultat, mais ce n'est pas une écriture scientifique : le premier nombre doit être compris entre 1 et 10." : "" };
    }
    if (s.type === "expression") {
      // l'élève peut écrire les étapes (« 3(x + 2) = 3x + 6 ») : on corrige le dernier membre
      const t = normaliser(vals[0].split("=").filter((m) => m.trim() !== "").pop() || "", s.lettre);
      if (evaluer(t, s.lettre, 1.3) === null) {
        const autre = t.replace(new RegExp(s.lettre, "g"), "").match(/[a-z]/);
        return { ok: false, note: autre ? `Utilise la lettre ${s.lettre} de l'énoncé.` : `Je n'arrive pas à lire ton expression : vérifie l'écriture (par exemple 3${s.lettre} − 5).` };
      }
      const egal = memeExpression(t, s.attendu.replace(/\s/g, ""), s.lettre);
      const red = estReduite(t, s.lettre);
      return { ok: egal && red, expr: t, note: egal && !red ? "Ton expression est bien égale au résultat, mais elle n'est pas réduite : regroupe les termes de même nature et enlève les parenthèses." : "" };
    }
    if (s.type === "liste") {
      const xs = vals[0].split(/[;]|\bet\b/).map((t) => lireNombre(t)).filter((x) => x !== null).sort((a, b) => a - b);
      const v = s.valeurs.slice().sort((a, b) => a - b);
      return { ok: xs.length === v.length && xs.every((x, j) => proche(x, v[j])), note: xs.length && xs.length < v.length && xs.every((x) => v.some((y) => proche(x, y))) ? "Il en manque : regarde bien toute la courbe." : "" };
    }
  }
  function erreurType(q, r) {
    for (const [v, msg] of q.erreurs || []) {
      if (typeof v === "string") { if (r.expr && memeExpression(r.expr, v, q.saisie.lettre)) return msg; continue; }
      if (Array.isArray(v)) {
        if (r.frac && proche(r.frac[0] * v[1], v[0] * r.frac[1])) return msg;
        if (r.sci && proche(r.sci[0], v[0]) && r.sci[1] === v[1]) return msg;
      } else if (r.x !== undefined && r.x !== null && proche(r.x, v)) return msg;
    }
    return "";
  }
  function attendu(s) {
    if (s.type === "nombre") return fmt(s.valeur) + (s.unite ? " " + s.unite : "");
    if (s.type === "fraction") return fracHTML(s.num, s.den);
    if (s.type === "exposant") return `${s.base}<sup>${fmt(s.valeur)}</sup>`;
    if (s.type === "scientifique") return `${fmt(s.mantisse)} × 10<sup>${fmt(s.exposant)}</sup>`;
    if (s.type === "liste") return s.valeurs.map(fmt).join(" et ");
    if (s.type === "choix") return s.options[s.juste];
    if (s.type === "expression") return s.affichage;
  }
  function poser(q, zone, fini) {
    zone.innerHTML = `<div class="carte">${q.figure ? `<div class="figure">${q.figure}</div>` : ""}<div class="question">${q.enonce}</div>
      ${champ(q.saisie)}<div class="retour-zone"></div></div>`;
    const s = q.saisie;
    const conclure = (ok, msg) => {
      zone.querySelectorAll("input, .choix button, [data-ok]").forEach((x) => (x.disabled = true));
      noter(q.competence, ok);
      zone.querySelector(".retour-zone").innerHTML = `<div class="retour ${ok ? "ok" : "ko"}"><b>${ok ? "Bravo !" : "Pas tout à fait."}</b>
        ${ok ? "" : `<div class="det">La bonne réponse est <b>${attendu(s)}</b>.</div>`}
        ${msg ? `<div class="det">${msg}</div>` : ""}
        <div class="det correction">${q.correction}</div></div>`;
      fini(ok);
    };
    if (s.type === "choix") {
      zone.querySelectorAll(".choix button").forEach((b) => b.addEventListener("click", () => {
        const ok = +b.dataset.j === s.juste;
        zone.querySelectorAll(".choix button").forEach((x) => { if (+x.dataset.j === s.juste) x.classList.add("juste"); });
        if (!ok) b.classList.add("faux");
        conclure(ok, "");
      }));
      return;
    }
    const ins = Array.from(zone.querySelectorAll("input"));
    const go = () => {
      if (ins.some((x, j) => x.value.trim() === "" && !(s.type === "fraction" && j === 1))) { ins.find((x) => !x.value.trim()).focus(); return; }
      const r = juger(s, ins.map((x) => x.value));
      const msg = r.ok ? "" : (r.note || (erreurType(q, r) ? "Erreur fréquente : " + erreurType(q, r) + "." : ""));
      conclure(r.ok, msg);
    };
    zone.querySelector("[data-ok]").addEventListener("click", go);
    ins.forEach((x) => x.addEventListener("keydown", (ev) => { if (ev.key === "Enter") go(); }));
    setTimeout(() => ins[0].focus({ preventScroll: true }), 50);
  }

  // ------------------------------------------------------------ une série (échauffement, remédiation, thème)
  function serie(titre, qs, apres) {
    let i = 0;
    const res = [];
    function afficher() {
      if (i >= qs.length) return apres(res);
      vue.innerHTML = `<p><a href="#accueil">← Accueil</a></p><div class="ligne"><span class="sous">${esc(titre)}</span><span class="sous">${i + 1} / ${qs.length}</span></div>
        ${jauge(i / qs.length)}<div id="zq"></div><div id="suite"></div>`;
      const q = qs[i];
      poser(q, document.getElementById("zq"), (ok) => {
        res.push({ q, ok });
        document.getElementById("suite").innerHTML = `<button class="btn" id="bs">${i + 1 < qs.length ? "Question suivante" : "Voir le bilan"}</button>`;
        const b = document.getElementById("bs"); b.focus({ preventScroll: true });
        b.addEventListener("click", () => { i++; afficher(); window.scrollTo(0, 0); });
      });
    }
    afficher();
  }
  function bilanSerie(res, relance) {
    const rates = res.filter((r) => !r.ok);
    const bons = res.length - rates.length;
    let h = `<h1>Bilan</h1><div class="carte"><div class="score">${bons} / ${res.length}</div>
      <p>${rates.length === 0 ? "Tout est juste, bravo !" : bons >= res.length / 2 ? "C'est bien. Reprends ce qui n'a pas marché." : "Courage : entraîne-toi sur ce que tu as raté."}</p></div>
      <div class="carte">${res.map((r) => `<div class="comp"><span class="${r.ok ? "vrai" : "rate"}">${r.ok ? "✔" : "✘"}</span>
        <div class="txt">${comp(r.q.competence).titre}</div><span class="pastille ${palier(r.q.competence).cls}">${palier(r.q.competence).nom}</span></div>`).join("")}</div>`;
    if (rates.length) h += `<button class="btn" id="bRem">M'entraîner sur ce que j'ai raté</button>`;
    h += `<button class="btn ${rates.length ? "second" : ""}" id="bNew">${relance}</button><a class="btn second" href="#accueil">Accueil</a>`;
    vue.innerHTML = h;
    window.scrollTo(0, 0);
    return rates;
  }
  function echauffement() {
    const ctrl = toutesComp().filter((c) => c.chap.groupe === "controle");
    const fond = toutesComp().filter((c) => c.chap.groupe === "fondamentaux");
    const choix = melange(melange(ctrl).slice(0, 4).concat(melange(fond).slice(0, 2)));
    const qs = choix.map((c) => tirerDans(c.id, []));
    sauver();
    serie("Échauffement : 6 automatismes", qs, (res) => apresSerie(res, "6 nouvelles questions", echauffement));
  }
  function apresSerie(res, relance, refaire) {
    const rates = bilanSerie(res, relance);
    document.getElementById("bNew").addEventListener("click", refaire);
    const b = document.getElementById("bRem");
    if (b) b.addEventListener("click", () => remediation(rates.map((r) => r.q.competence), refaire, relance));
  }
  function remediation(cids, refaire, relance) {
    const qs = [];
    const uniques = Array.from(new Set(cids));
    const parComp = uniques.length >= 3 ? 2 : 3;
    for (const cid of uniques) for (let k = 0; k < parComp; k++) qs.push(tirerDans(cid, qs));
    sauver();
    serie("Entraînement sur ce que tu as raté", qs, (res) => apresSerie(res, relance, refaire));
  }
  function serieTheme(cible) {
    const ch = D.programme.find((c) => c.id === cible);
    const cids = ch ? ch.competences.map((c) => c.id) : [cible];
    const titre = ch ? ch.titre : comp(cible).titre;
    const qs = [];
    for (let k = 0; k < 8; k++) qs.push(tirerDans(cids[k % cids.length], qs));
    sauver();
    serie(titre, melange(qs), (res) => apresSerie(res, "Encore 8 questions", () => serieTheme(cible)));
  }

  // ------------------------------------------------------------ vues
  function accueil() {
    const ctrl = 0.7 * scoreGroupe("controle") + 0.3 * scorePb();
    vue.innerHTML = `<h1>Réviser le contrôle commun</h1>
      <p class="sous">Calcul numérique (relatifs, fractions, puissances), Pythagore et sa réciproque, fonctions.</p>
      <div class="carte niveau"><div class="rond">${Math.round(ctrl * 100)} %</div>
        <div style="flex:1"><b>Niveau : ${nomNiveau(ctrl)}</b>${jauge(ctrl)}
        <small class="sous">Ta préparation : automatismes du contrôle (70 %) et problèmes (30 %).</small></div></div>
      <a class="carte chap entree" href="#echauffement"><span class="num">1</span><div><b>Échauffement : 6 automatismes</b>
        <p class="sous">Six questions tirées au hasard. Ensuite, le site te fait retravailler ce que tu as raté.</p></div></a>
      <a class="carte chap entree" href="#problemes"><span class="num">2</span><div><b>Problèmes</b>
        <p class="sous">Des problèmes comme au contrôle : tu cherches sur ta feuille, le site vérifie et t'aide à rédiger.</p></div></a>
      <a class="carte chap entree" href="#themes"><span class="num">3</span><div><b>Exercices par thème</b>
        <p class="sous">Le programme de révision, compétence par compétence, avec tes étoiles.</p></div></a>
      <a class="carte chap entree" href="#blanc"><span class="num">4</span><div><b>Contrôle blanc (55 min)</b>
        <p class="sous">Six automatismes puis trois problèmes, sans aide, comme le jour du contrôle : tout se fait sur ton cahier, la correction s'ouvre à la fin.</p></div></a>
      <div class="carte"><div class="ligne"><b>✍️ Badge Rédacteur</b><span>${redigesComplets() >= 3 ? "🏅 obtenu !" : redigesComplets() + " / 3"}</span></div>
        <small class="sous">Obtiens ${etoiles(3)} sur 3 problèmes : résultats justes et rédaction complète (photo ou phrase recopiée).
        Le niveau « Prêt pour le contrôle ! » demande un problème entièrement rédigé dans chaque famille.</small>
        <p><a href="#redactions">Voir mes rédactions photographiées</a></p></div>`;
  }
  function themes() {
    let h = `<p><a href="#accueil">← Accueil</a></p><h1>Exercices par thème</h1><p class="sous">Clique sur une compétence pour t'entraîner (8 questions). Tu gagnes des étoiles : ${etoiles(3)} = au moins 8 réussites sur tes 10 dernières réponses.</p>`;
    for (const g of Object.keys(D.groupes)) {
      h += `<h2>${D.groupes[g]}</h2>`;
      for (const ch of D.programme.filter((c) => c.groupe === g)) {
        h += `<div class="carte"><div class="ligne"><b>${ch.titre}</b><a class="btn second" href="#theme/${ch.id}">Tout le thème</a></div>${jauge(scoreChap(ch))}` +
          ch.competences.map((c) => {
            const p = palier(c.id), s = stats(c.id);
            return `<a class="comp chap" href="#theme/${c.id}"><div class="txt">${c.titre}<br>${etoiles(p.etoiles)}
              ${s.n ? `<small class="sous"> ${Math.round(s.taux * 100)} % sur tes ${Math.min(10, s.n)} dernières réponses</small>` : ""}</div>
              <span class="pastille ${p.cls}">${p.nom}</span></a>`;
          }).join("") + `</div>`;
      }
    }
    vue.innerHTML = h;
  }

  // ------------------------------------------------------------ problèmes
  function problemes() {
    let h = `<p><a href="#accueil">← Accueil</a></p><h1>Problèmes</h1><p class="sous">Fais chaque question sur une feuille, comme au contrôle. Le site vérifie tes résultats,
      t'aide à rédiger, puis te montre une rédaction modèle. Chaque famille a trois problèmes de structures différentes, et chaque problème
      existe en plusieurs versions : les nombres changent.</p>
      <div class="carte"><b>Comment gagner les étoiles</b><br>${etoiles(1)} au moins la moitié des résultats justes · ${etoiles(2)} au moins 80 % ·
      ${etoiles(3)} au moins 80 % <b>et</b> rédaction complète : grille entièrement cochée et, à chaque question, une photo de ton cahier (sur téléphone) ou ta phrase de réponse recopiée.</div>`;
    for (const f of Object.keys(FAMILLES)) {
      h += `<h2>${FAMILLES[f]}</h2>` + D.problemes.filter((p) => p.famille === f).map((p) => {
        const e = etat.pb[p.id] || {};
        return `<a class="carte chap" href="#probleme/${p.id}"><div class="ligne"><b>${p.titre}</b>
          ${e.meilleur !== undefined ? etoiles(e.etoiles || 0) : '<span class="sous">À faire</span>'}</div>
          <small class="sous">${p.chapitres.join(" · ")}</small>${jauge(e.meilleur || 0)}</a>`;
      }).join("");
    }
    vue.innerHTML = h;
  }

  function probleme(id) {
    const p = D.problemes.find((x) => x.id === id);
    if (!p) return problemes();
    const e = etat.pb[id] = etat.pb[id] || {};
    const k = ((e.dernier === undefined ? -1 : e.dernier) + 1) % p.tirages.length;
    e.dernier = k; sauver();
    const t = p.tirages[k];
    let i = 0, pts = 0, max = 0, crit = 0, critMax = 0, grillesCompletes = 0, photos = 0, nbTraces = 0;   // photos = traces écrites (photo ou phrase)
    const html = [];
    const entete = () => `<p><a href="#problemes">← Problèmes</a></p><h1>${p.titre}</h1><span class="sous">Version ${k + 1} sur ${p.tirages.length}</span>
        <div class="carte"><p>${t.enonce}</p>${t.figure || ""}</div>`;
    const zone = () => document.getElementById("zone");
    function afficher() {
      if (i >= t.questions.length) return fin();
      const q = t.questions[i];
      vue.innerHTML = entete() + html.join("") + `<div class="carte" id="qcour">
        <div class="ligne"><b>Question ${i + 1}</b><span class="sous">${i + 1} / ${t.questions.length}</span></div>
        ${q.contexte ? `<p>${q.contexte}</p>` : ""}${q.figure || ""}
        <p class="question">${q.texte}</p><p class="sous">Fais la question sur ta feuille, puis :</p>
        <div id="zone"></div><div id="indices"></div>
        ${q.indices && q.indices.length ? `<button class="lien" id="bIndice">Besoin d'un indice ?</button>` : ""}</div>`;
      let ni = 0;
      const bI = document.getElementById("bIndice");
      if (bI) bI.addEventListener("click", () => {
        document.getElementById("indices").insertAdjacentHTML("beforeend", `<div class="indice">💡 ${q.indices[ni]}</div>`);
        ni++; if (ni >= q.indices.length) bI.remove();
      });
      document.getElementById("qcour").scrollIntoView({ behavior: "smooth", block: "start" });
      etapeCahier(q, () => etapeSaisie(q, () => etapeActivite(q, () => etapeModele(q))));
    }

    // engagement : on ne peut saisir qu'après avoir déclaré avoir rédigé, et pas avant un temps minimal
    function etapeCahier(q, suite) {
      let reste = /Toute trace/.test(q.texte) ? 60 : (q.saisie && q.saisie.type === "qcm") ? 25 : 45;
      zone().innerHTML = `<div class="cahier"><p>✍️ <b>Rédige cette question sur ton cahier</b> : calculs, justification et phrase de réponse.</p>
        <button class="btn" id="bCahier" disabled>J'ai rédigé sur mon cahier <span id="compte">(${reste} s)</span></button></div>`;
      const b = document.getElementById("bCahier");
      const tic = setInterval(() => {
        reste--;
        const c = document.getElementById("compte");
        if (!c) return clearInterval(tic);
        if (reste <= 0) { clearInterval(tic); c.textContent = ""; b.disabled = false; } else c.textContent = `(${reste} s)`;
      }, 1000);
      CHRONOS.push(tic);
      b.addEventListener("click", () => { clearInterval(tic); zone().innerHTML = ""; suite(); });
    }

    function etapeSaisie(q, suite) {
      const s = q.saisie;
      if (!s) return suite();
      max += 2;
      let essais = 0;
      let c;
      if (s.type === "qcm") c = `<div class="choix">${s.choix.map((x, j) => `<button data-j="${j}">${x}</button>`).join("")}</div>`;
      else if (s.type === "nombres") c = `<div class="saisie"><input inputmode="decimal" aria-label="premier nombre"> et <input inputmode="decimal" aria-label="second nombre"> ${s.unite}<button class="btn" id="ok">Vérifier</button></div>`;
      else if (s.type === "fraction") c = `<div class="saisie"><span class="frac-saisie"><input inputmode="numeric" aria-label="numérateur"><input inputmode="numeric" aria-label="dénominateur"></span><button class="btn" id="ok">Vérifier</button></div>`;
      else c = `<div class="saisie"><input inputmode="decimal" aria-label="ta réponse"> ${s.unite || ""}<button class="btn" id="ok">Vérifier</button></div>`;
      zone().innerHTML = `<div class="etape">Ton résultat</div>${c}<div id="ret"></div>`;
      const juge = (vals) => {
        if (s.type === "nombre") { const x = lireNombre(vals[0]); return x !== null && proche(x, s.valeur, s.tolerance); }
        if (s.type === "nombres") {
          const xs = vals.map(lireNombre); if (xs.includes(null)) return false;
          const v = s.valeurs.slice().sort((a, b) => a - b); xs.sort((a, b) => a - b);
          return xs.every((x, j) => proche(x, v[j], s.tolerance));
        }
        if (s.type === "fraction") { const a = lireNombre(vals[0]), b = lireNombre(vals[1]); return a !== null && b ? proche(a * s.den, s.num * b) : false; }
      };
      const att = () => s.type === "qcm" ? s.choix[s.juste] : s.type === "nombres" ? s.valeurs.map(fmt).join(" et ") + " " + s.unite :
        s.type === "fraction" ? fracHTML(s.num, s.den) : fmt(s.valeur) + " " + (s.unite || "");
      const conclure = (ok) => {
        essais++;
        const ret = document.getElementById("ret");
        if (ok || essais >= 2) {
          if (ok) pts += essais === 1 ? 2 : 1;
          zone().querySelectorAll("input, button").forEach((x) => (x.disabled = true));
          ret.innerHTML = `<div class="retour ${ok ? "ok" : "ko"}"><b>${ok ? "Juste !" : "Ce n'est pas ça."}</b>
            ${ok ? "" : `<div class="det">Le résultat attendu est <b>${att()}</b>. Regarde la rédaction modèle pour comprendre.</div>`}</div>`;
          suite();
        } else ret.innerHTML = `<div class="retour ko"><b>Pas encore.</b> <span class="det">Vérifie ton calcul (un indice peut t'aider) et réessaie.</span></div>`;
      };
      if (s.type === "qcm") {
        zone().querySelectorAll(".choix button").forEach((b) => b.addEventListener("click", () => {
          const ok = +b.dataset.j === s.juste;
          b.classList.add(ok ? "juste" : "faux");
          if (ok || essais >= 1) zone().querySelectorAll(".choix button").forEach((x, j) => { if (j === s.juste) x.classList.add("juste"); });
          if (!ok) b.disabled = true;
          conclure(ok);
        }));
      } else {
        const ins = zone().querySelectorAll("input");
        const go = () => conclure(juge(Array.from(ins).map((x) => x.value)));
        document.getElementById("ok").addEventListener("click", go);
        ins.forEach((x) => x.addEventListener("keydown", (ev) => { if (ev.key === "Enter") go(); }));
      }
    }

    function etapeActivite(q, suite) {
      const a = q.activite;
      if (!a) return suite();
      max += 1;
      const div = document.createElement("div");
      zone().appendChild(div);
      if (a.type === "trous") {
        let k2 = 0;
        const morceaux = a.texte.map((m) => {
          if (typeof m === "string") return m;
          const id = k2++;
          if (m.o) return `<select data-t="${id}" aria-label="trou ${id + 1}"><option value="">…</option>${m.o.map((o, j) => `<option value="${j}">${o}</option>`).join("")}</select>`;
          return `<input data-t="${id}" class="trou" inputmode="decimal" autocomplete="off" aria-label="trou ${id + 1}">`;
        }).join("");
        const trous = a.texte.filter((m) => typeof m !== "string");
        div.innerHTML = `<div class="etape">Rédaction</div><p>${a.consigne}</p><div class="texte-trous">${morceaux}</div>
          <button class="btn" id="vt">Vérifier ma rédaction</button><div id="retA"></div>`;
        div.querySelector("#vt").addEventListener("click", () => {
          let tous = true;
          div.querySelectorAll("[data-t]").forEach((el) => {
            const m = trous[+el.dataset.t];
            const ok = m.o ? el.value !== "" && +el.value === m.j : (lireNombre(el.value) !== null && proche(lireNombre(el.value), m.v, m.t));
            el.classList.add(ok ? "t-ok" : "t-ko");
            if (!ok) { tous = false; if (m.o) el.value = String(m.j); else el.value = fmt(m.v); }
            el.disabled = true;
          });
          if (tous) pts += 1;
          div.querySelector("#vt").remove();
          div.querySelector("#retA").innerHTML = `<div class="retour ${tous ? "ok" : "ko"}"><b>${tous ? "Rédaction complète et juste !" : "Les cases en rouge étaient fausses : elles sont corrigées."}</b></div>`;
          suite();
        });
      } else if (a.type === "erreur") {
        div.innerHTML = `<div class="etape">Rédaction</div><p>${a.consigne}</p>
          <div class="lignes">${a.lignes.map((l, j) => `<button data-j="${j}">${l}</button>`).join("")}</div><div id="retA"></div>`;
        div.querySelectorAll(".lignes button").forEach((b) => b.addEventListener("click", () => {
          const ok = +b.dataset.j === a.fausse;
          if (ok) pts += 1;
          div.querySelectorAll(".lignes button").forEach((x, j) => { x.disabled = true; if (j === a.fausse) x.classList.add(ok ? "juste" : "faux"); });
          div.querySelector("#retA").innerHTML = `<div class="retour ${ok ? "ok" : "ko"}"><b>${ok ? "Bien vu !" : "Non : l'erreur est à la ligne surlignée."}</b><div class="det">${a.explication}</div></div>`;
          suite();
        }));
      } else {
        const ordre = melange(a.choix.map((x, j) => j));
        div.innerHTML = `<div class="etape">Rédaction</div><p>${a.consigne}</p>
          <div class="choix">${ordre.map((j) => `<button data-j="${j}">${a.choix[j]}</button>`).join("")}</div><div id="retA"></div>`;
        div.querySelectorAll(".choix button").forEach((b) => b.addEventListener("click", () => {
          const ok = +b.dataset.j === a.juste;
          if (ok) pts += 1;
          div.querySelectorAll(".choix button").forEach((x) => { x.disabled = true; if (+x.dataset.j === a.juste) x.classList.add("juste"); });
          if (!ok) b.classList.add("faux");
          div.querySelector("#retA").innerHTML = `<div class="retour ${ok ? "ok" : "ko"}"><b>${ok ? "Oui !" : "Non."}</b><div class="det">${a.explication}</div></div>`;
          suite();
        }));
      }
    }

    function etapeModele(q) {
      const div = document.createElement("div");
      const avecTrace = !!q.saisie;          // une trace écrite est demandée pour les questions qui ont un résultat
      const tel = estTelephone();
      div.innerHTML = `<div class="etape">Ta trace écrite</div>
        <div class="trace"></div>
        <div class="apres-trace" ${avecTrace ? "hidden" : ""}>
          <div class="etape">Compare avec ton cahier</div>
          <div class="comparer"><div class="ma-photo"></div><div><div class="sous">Rédaction modèle</div><div class="modele">${q.modele}</div></div></div>
          <p class="sous">Coche ce que tu as fait sur ton cahier :</p>
          <div class="grille-auto">${q.criteres.map((c) => `<label><input type="checkbox"> ${esc(c)}</label>`).join("")}</div>
          <button class="btn" id="suiv">${i + 1 < t.questions.length ? "Question suivante" : "Terminer le problème"}</button></div>`;
      let trace = false;
      const montrer = (photoData) => {
        div.querySelector(".apres-trace").hidden = false;
        if (photoData) div.querySelector(".ma-photo").innerHTML = `<div class="sous">Ta rédaction</div><img class="photo-galerie" src="${photoData}" alt="Photo de ta rédaction">`;
        const sansTrace = div.querySelector(".sans-trace"); if (sansTrace) sansTrace.remove();
      };
      const zt = div.querySelector(".trace");
      if (avecTrace) {
        if (tel) {
          zt.appendChild(zonePhoto(`${id}-v${k + 1}-q${i + 1}`, `${p.titre} — version ${k + 1}, question ${i + 1}`, (data) => { trace = true; montrer(data); }));
          zt.insertAdjacentHTML("beforeend", `<p class="sous ou">ou</p>`);
        }
        zt.appendChild(zonePhrase(q.saisie, (ok) => { trace = trace || ok; montrer(null); }));
        zt.insertAdjacentHTML("beforeend", `<button class="lien sans-trace" type="button">Voir la correction sans laisser de trace (pas de 3<sup>e</sup> étoile)</button>`);
        zt.querySelector(".sans-trace").addEventListener("click", () => montrer(null));
      } else {
        zt.innerHTML = `<p class="sous">Pas de résultat à recopier pour cette question : compare directement ta rédaction.</p>`;
      }
      zone().appendChild(div);
      div.querySelector("#suiv").addEventListener("click", () => {
        const cases = div.querySelectorAll(".grille-auto input");
        const coches = Array.from(cases).filter((x) => x.checked).length;
        crit += coches; critMax += cases.length;
        if (coches === cases.length) grillesCompletes++;
        if (avecTrace) { nbTraces++; if (trace) photos++; }
        html.push(`<div class="carte"><b>Question ${i + 1}</b><p>${q.texte}</p><div class="modele">${q.modele}</div></div>`);
        i++; afficher();
      });
    }

    function fin() {
      const r = max ? pts / max : 0, red = critMax ? crit / critMax : 0;
      const global = 0.75 * r + 0.25 * red;
      const nq = t.questions.length, complet = grillesCompletes === nq && photos === nbTraces;
      const et = r >= 0.8 ? (complet ? 3 : 2) : r >= 0.5 ? 1 : 0;
      e.meilleur = Math.max(e.meilleur || 0, global); e.etoiles = Math.max(e.etoiles || 0, et); e.fois = (e.fois || 0) + 1; sauver();
      const conseil = et === 3 ? "Bravo : problème réussi et entièrement rédigé !"
        : r >= 0.8 ? `Résultats justes ! Pour la 3<sup>e</sup> étoile, il faut une rédaction complète : toute la grille cochée <b>et</b> une trace écrite à chaque question : photo de ton cahier ou phrase de réponse recopiée (${photos}/${nbTraces} traces, ${grillesCompletes}/${nq} grilles complètes).`
        : "Refais ce problème : la prochaine version aura d'autres nombres.";
      vue.innerHTML = entete() + `<div class="carte"><h2>Bilan</h2>
        <p class="score">${etoiles(et)}</p>
        <p>Résultats et rédaction guidée : <b>${Math.round(r * 100)} %</b>${jauge(r)}</p>
        <p>Ta rédaction (d'après ta grille) : <b>${Math.round(red * 100)} %</b>${jauge(red)}</p>
        <p>Traces écrites (photo ou phrase) : <b>${photos} / ${nbTraces}</b></p>
        <p>${conseil}</p>
        <a class="btn" href="#probleme/${id}" id="encore">Nouvelle version</a><a class="btn second" href="#problemes">Autres problèmes</a></div>` + html.join("");
      document.getElementById("encore").addEventListener("click", (ev) => { ev.preventDefault(); probleme(id); window.scrollTo(0, 0); });
      window.scrollTo(0, 0);
    }
    afficher();
    window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------ contrôle blanc
  // automatismes (sans QCM, réponses sur le cahier) puis problèmes, comme au contrôle commun (enseignant, 2026-12-01)
  const DUREE_BLANC = 55 * 60, PTS_AUTO = 6, PTS_PB = 14;
  function tirerAutosBlanc() {
    const ctrl = toutesComp().filter((c) => c.chap.groupe === "controle");
    const fond = toutesComp().filter((c) => c.chap.groupe === "fondamentaux");
    const ouverte = (c) => (D.questions[c.id] || []).some((q) => q.saisie.type !== "choix");
    return melange(melange(ctrl.filter(ouverte)).slice(0, 4).concat(melange(fond.filter(ouverte)).slice(0, 2))).map((c) => {
      const pool = D.questions[c.id].map((q, j) => [q, j]).filter(([q]) => q.saisie.type !== "choix");
      return [c.id, hasard(pool)[1]];
    });
  }
  const autoBlanc = ([cid, j]) => D.questions[cid][j];
  function blanc() {
    const b = etat.blanc;
    if (b && !b.fini) return blancSujet();
    if (b && b.fini) return finBlanc();
    vue.innerHTML = `<p><a href="#accueil">← Accueil</a></p><h1>Contrôle blanc</h1>
      <div class="carte"><p>Comme au contrôle commun : <b>partie 1, six automatismes</b> (sans calculatrice, 6 points), puis <b>partie 2, trois problèmes</b> (un de chaque famille, 14 points).</p>
      <ul><li>Tu as <b>55 minutes</b> en tout : environ 10 minutes pour les automatismes, 45 minutes pour les problèmes. Le chronomètre tourne même si tu quittes la page.</li>
      <li>Il n'y a <b>ni aide ni saisie</b> : tout se rédige sur ton cahier.</li>
      <li>À la fin, la correction s'ouvre : tu compares, tu photographies ta copie et tu notes ta réussite.</li></ul>
      <button class="btn" id="go">Commencer le contrôle blanc</button></div>` + historiqueBlancs();
    document.getElementById("go").addEventListener("click", () => {
      const choix = Object.keys(FAMILLES).map((f) => {
        const pb = hasard(D.problemes.filter((p) => p.famille === f));
        return [pb.id, Math.floor(Math.random() * pb.tirages.length)];
      });
      etat.blanc = { debut: Date.now(), autos: tirerAutosBlanc(), choix, fini: false }; sauver();
      blancSujet();
    });
  }
  function historiqueBlancs() {
    const h = etat.blancs || [];
    if (!h.length) return "";
    return `<h2>Mes contrôles blancs</h2><div class="carte">` + h.slice(-5).reverse().map((x) =>
      `<div class="ligne"><span>${new Date(x.date).toLocaleDateString("fr-FR")}</span><b>${x.score} %</b></div>`).join("") + `</div>`;
  }
  function blancSujet() {
    const b = etat.blanc;
    const restant = () => Math.max(0, DUREE_BLANC - Math.floor((Date.now() - b.debut) / 1000));
    let h = `<div class="chrono" id="chrono"></div><h1>Contrôle blanc</h1><p class="sous">Rédige tout sur ton cahier. Écris le numéro de chaque automatisme et le titre de chaque problème.</p>`;
    h += `<h2>Partie 1 : automatismes (sans calculatrice)</h2><div class="carte">` + (b.autos || []).map((a, j) => {
      const q = autoBlanc(a);
      return `<div class="q-blanc"><b>Automatisme ${j + 1}.</b> ${q.figure ? `<div class="figure">${q.figure}</div>` : ""}<p>${q.enonce}</p></div>`;
    }).join("") + `</div><h2>Partie 2 : problèmes</h2>`;
    b.choix.forEach(([pid, k], n) => {
      const pb = D.problemes.find((x) => x.id === pid), t = pb.tirages[k];
      h += `<div class="carte"><h2>Problème ${n + 1} : ${pb.titre}</h2><p>${t.enonce}</p>${t.figure || ""}` +
        t.questions.map((q, j) => `<div class="q-blanc"><b>${j + 1}.</b> ${q.contexte ? `<p>${q.contexte}</p>` : ""}${q.figure || ""}<p>${q.texte}</p></div>`).join("") + `</div>`;
    });
    h += `<button class="btn" id="fini">J'ai terminé : voir la correction</button>`;
    vue.innerHTML = h;
    const maj = () => {
      const r = restant(), c = document.getElementById("chrono");
      if (!c) return;
      c.textContent = `⏱ ${Math.floor(r / 60)} min ${String(r % 60).padStart(2, "0")} s`;
      if (r <= 0) finBlanc();
    };
    maj();
    CHRONOS.push(setInterval(maj, 1000));
    document.getElementById("fini").addEventListener("click", () => {
      if (restant() > 0 && !confirm("Il reste du temps. Tu as vraiment terminé ?")) return;
      finBlanc();
    });
  }
  function finBlanc() {
    arreterChronos();
    const b = etat.blanc; b.fini = true; sauver();
    let h = `<h1>Correction du contrôle blanc</h1><p class="sous">Pour chaque question, compare avec ton cahier : coche si ton résultat est juste, puis coche la grille de rédaction.</p>`;
    h += `<h2>Partie 1 : automatismes</h2><div class="carte">` + (b.autos || []).map((a, j) => {
      const q = autoBlanc(a);
      return `<div class="q-blanc"><b>Automatisme ${j + 1}.</b> ${q.enonce}<div class="modele">Réponse : <b>${attendu(q.saisie)}</b><br>${q.correction}</div>
        <label class="juste-ou-pas"><input type="checkbox" class="res-auto"> Ma réponse est juste</label></div>`;
    }).join("") + `</div><h2>Partie 2 : problèmes</h2>`;
    b.choix.forEach(([pid, k], n) => {
      const pb = D.problemes.find((x) => x.id === pid), t = pb.tirages[k];
      h += `<div class="carte" data-pb="${n}"><h2>Problème ${n + 1} : ${pb.titre}</h2><div class="photo-blanc"></div>` + t.questions.map((q, j) =>
        `<div class="q-blanc"><b>${j + 1}.</b> ${q.texte}<div class="modele">${q.modele}</div>
          <label class="juste-ou-pas"><input type="checkbox" class="res"> Mon résultat est juste</label>
          <div class="grille-auto">${q.criteres.map((c) => `<label><input type="checkbox" class="crit"> ${esc(c)}</label>`).join("")}</div></div>`).join("") + `</div>`;
    });
    h += `<button class="btn" id="score">Calculer ma note</button><div id="note"></div>`;
    vue.innerHTML = h;
    window.scrollTo(0, 0);
    if (estTelephone()) document.querySelectorAll("[data-pb]").forEach((el) => {
      const [pid, k] = b.choix[+el.dataset.pb];
      el.querySelector(".photo-blanc").appendChild(zonePhoto(`blanc-${b.debut}-${pid}`, `Contrôle blanc — ${D.problemes.find((x) => x.id === pid).titre} (version ${k + 1})`, () => {}));
    });
    document.getElementById("score").addEventListener("click", () => {
      const res = document.querySelectorAll(".res"), crit = document.querySelectorAll(".crit");
      const r = Array.from(res).filter((x) => x.checked).length / res.length, c = Array.from(crit).filter((x) => x.checked).length / crit.length;
      const au = document.querySelectorAll(".res-auto"), na = Array.from(au).filter((x) => x.checked).length;
      const npb = PTS_PB * (0.6 * r + 0.4 * c);
      const note = au.length ? Math.round(2 * (na * PTS_AUTO / au.length + npb)) / 2 : null;   // sur 20, au demi-point
      const score = note === null ? Math.round(100 * (0.6 * r + 0.4 * c)) : Math.round(5 * note);
      (etat.blancs = etat.blancs || []).push({ date: new Date().toISOString(), score });
      delete etat.blanc; sauver();
      document.getElementById("note").innerHTML = `<div class="carte"><p class="score">${note === null ? score + " %" : String(note).replace(".", ",") + " / 20"}</p>
        ${note === null ? "" : `<p>Automatismes : ${na} / ${au.length} · Problèmes : ${String(Math.round(2 * npb) / 2).replace(".", ",")} / ${PTS_PB}</p>`}
        <p>Problèmes — résultats justes : ${Math.round(r * 100)} % · Rédaction : ${Math.round(c * 100)} %</p>
        <p>${score >= 80 ? "Excellent : tu es prêt !" : score >= 50 ? "Bien. Reprends les questions ratées avec les problèmes guidés." : "Entraîne-toi encore sur les problèmes guidés, puis refais un contrôle blanc."}</p>
        <a class="btn" href="#accueil">Accueil</a><a class="btn second" href="#problemes">Problèmes guidés</a></div>`;
      document.getElementById("score").remove();
    });
  }

  // ------------------------------------------------------------ mes rédactions (photos)
  async function redactions() {
    vue.innerHTML = `<p><a href="#accueil">← Accueil</a></p><h1>Mes rédactions</h1><p class="sous">Les photos de ton cahier, gardées seulement sur ce téléphone.</p><div id="galerie">Chargement…</div>`;
    const ph = (await PHOTOS.tout()).sort((a, b) => (a.date < b.date ? 1 : -1));
    const g = document.getElementById("galerie"); if (!g) return;
    g.innerHTML = ph.length ? ph.map((x) => `<div class="carte"><b>${esc(x.titre)}</b><br><small class="sous">${new Date(x.date).toLocaleString("fr-FR")}</small>
      <img class="photo-galerie" src="${x.data}" alt="Photo de rédaction"></div>`).join("") + `<button class="lien" id="vider">Effacer toutes mes photos</button>`
      : `<div class="carte">Pas encore de photo. Dans un problème, après chaque question, appuie sur « 📷 Prends ta rédaction en photo ».</div>`;
    const v = document.getElementById("vider");
    if (v) v.addEventListener("click", async () => { if (confirm("Effacer toutes les photos de ce téléphone ?")) { await PHOTOS.vider(); redactions(); } });
  }


  // ------------------------------------------------------------ pavé mathématique (facultatif)
  // Champs de nombre, fraction, exposant, expression, trous : pavé complet qui remplace le clavier du téléphone.
  // Phrases (zone de texte) : le clavier du téléphone reste, avec une barre de symboles juste au-dessus.
  const PAVE = (function () {
    const CLE_PREF = "revisions3e-pave";
    let actif = false;
    try { actif = localStorage.getItem(CLE_PREF) === "1"; } catch (e) { /* rien */ }
    let cible = null;
    const estTexte = (el) => el && ((el.tagName === "INPUT" && (!el.type || el.type === "text")) || el.tagName === "TEXTAREA") && !el.disabled && el.closest("#vue");
    const estPhrase = (el) => el && el.tagName === "TEXTAREA";
    const lettre = () => (cible && cible.dataset.lettre) || "x";
    const TOUCHES = [
      ["7"], ["8"], ["9"], ["÷", "op"], ["(", "op"], [")", "op"],
      ["4"], ["5"], ["6"], ["×", "op"], ["LETTRE", "op"], ["²", "op"],
      ["1"], ["2"], ["3"], ["−", "op"], ["^", "op", "puissance"], ["√", "op"],
      ["0"], [","], ["+", "op"], ["/", "op", "fraction (a/b)"], ["=", "op"], ["⌫", "eff", "effacer"],
      ["◀", "nav", "curseur à gauche"], ["▶", "nav", "curseur à droite"], ["⇥", "nav", "case suivante"], ["✓ Valider", "ok"],
    ];
    const SYMBOLES = ["²", "³", "√", "×", "÷", "−", "π", "°", "€", "≈", "≠"];
    const el = document.createElement("div");
    el.id = "pave";
    el.setAttribute("role", "group");
    el.setAttribute("aria-label", "Pavé mathématique");
    el.hidden = true;
    document.body.appendChild(el);

    function dessiner() {
      if (!cible) { el.hidden = true; document.body.style.paddingBottom = ""; return; }
      el.hidden = false;
      if (estPhrase(cible)) {
        el.className = "pave-barre";
        el.innerHTML = `<div class="pave-symboles">${SYMBOLES.map((t) => `<button type="button" data-k="${t}">${t}</button>`).join("")}</div>`;
      } else if (!actif) {
        el.className = "pave-mini";
        el.innerHTML = `<button type="button" class="pave-ouvrir" data-k="OUVRIR">√<i class="var">x</i>&nbsp; Pavé maths</button>`;
      } else {
        el.className = "pave-plein";
        el.innerHTML = `<div class="pave-tete"><span>Pavé maths</span><button type="button" data-k="FERMER">Clavier du téléphone</button></div>
          <div class="pave-grille">${TOUCHES.map(([t, c, aria]) => {
            const lab = t === "LETTRE" ? `<i class="var">${lettre()}</i>` : t;
            return `<button type="button" class="k ${c ? "k-" + c : ""}" data-k="${t}" aria-label="${aria || (t === "LETTRE" ? "lettre " + lettre() : t)}">${lab}</button>`;
          }).join("")}</div>`;
      }
      placer();
    }
    // reste visible au-dessus du clavier du téléphone (barre de symboles), et ne cache pas le champ
    function placer() {
      if (el.hidden) return;
      const vv = window.visualViewport;
      const dessous = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
      el.style.bottom = dessous + "px";
      document.body.style.paddingBottom = el.offsetHeight + 16 + "px";
      if (cible) {
        const bloc = cible.closest(".saisie, .phrase-zone") || cible;   // toute la zone de réponse (fraction : deux cases)
        const r = bloc.getBoundingClientRect(), haut = el.getBoundingClientRect().top;
        if (r.bottom > haut - 8) window.scrollBy({ top: r.bottom - haut + 24, behavior: "smooth" });
      }
    }
    function clavierNatif(on) {   // le pavé complet remplace le clavier du téléphone
      document.querySelectorAll("#vue input[type=text], #vue input:not([type])").forEach((i) => {
        if (on) { if (i.dataset.im === undefined) i.dataset.im = i.getAttribute("inputmode") || ""; i.setAttribute("inputmode", i.dataset.im || "text"); }
        else { if (i.dataset.im === undefined) i.dataset.im = i.getAttribute("inputmode") || ""; i.setAttribute("inputmode", "none"); }
      });
    }
    function inserer(t) {
      if (!cible) return;
      const a = cible.selectionStart ?? cible.value.length, b = cible.selectionEnd ?? cible.value.length;
      cible.setRangeText(t, a, b, "end");
      cible.dispatchEvent(new Event("input", { bubbles: true }));
    }
    function champsVisibles() {
      return Array.from(document.querySelectorAll("#vue input, #vue textarea")).filter((i) => estTexte(i) && i.offsetParent !== null);
    }
    function valider() {
      if (!cible) return;
      const zone = cible.closest(".saisie, .phrase-zone, .texte-trous, .carte");
      const bouton = (cible.closest(".phrase-zone") && cible.closest(".phrase-zone").querySelector("button"))
        || (zone && zone.querySelector("[data-ok], #ok"))
        || (cible.closest(".texte-trous") && document.getElementById("vt"));
      if (bouton && !bouton.disabled) bouton.click();
      else cible.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      // réponse validée : le champ est désactivé, le pavé se range pour laisser voir la correction
      setTimeout(() => {
        if (cible && cible.disabled) {
          const ret = cible.closest(".carte, .phrase-zone, .texte-trous");
          cible = null; dessiner();
          const r = ret && ret.querySelector(".retour, .retour-zone");
          if (r) r.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 60);
    }
    function appui(k) {
      if (k === "OUVRIR") { actif = true; try { localStorage.setItem(CLE_PREF, "1"); } catch (e) { /* rien */ } clavierNatif(false); cible && cible.blur(); setTimeout(() => cible && cible.focus({ preventScroll: true }), 30); dessiner(); return; }
      if (k === "FERMER") { actif = false; try { localStorage.setItem(CLE_PREF, "0"); } catch (e) { /* rien */ } clavierNatif(true); if (cible) { cible.blur(); setTimeout(() => cible && cible.focus(), 30); } dessiner(); return; }
      if (!cible) return;
      if (k === "⌫") {
        const a = cible.selectionStart, b = cible.selectionEnd;
        if (a !== b) cible.setRangeText("", a, b, "end");
        else if (a > 0) cible.setRangeText("", a - 1, a, "end");
        cible.dispatchEvent(new Event("input", { bubbles: true }));
      } else if (k === "◀" || k === "▶") {
        const pos = Math.max(0, Math.min(cible.value.length, cible.selectionStart + (k === "◀" ? -1 : 1)));
        cible.setSelectionRange(pos, pos);
      } else if (k === "⇥") {
        const ch = champsVisibles(), j = ch.indexOf(cible);
        if (j >= 0 && ch[j + 1]) { ch[j + 1].focus(); }
      } else if (k === "✓ Valider") {
        valider();
      } else if (k === "LETTRE") inserer(lettre());
      else inserer(k);
    }
    // les touches ne prennent pas le focus : le curseur reste dans le champ
    for (const t of ["pointerdown", "mousedown"])   // pas touchstart : il annulerait le clic au doigt
      el.addEventListener(t, (ev) => { if (ev.target.closest("button")) ev.preventDefault(); }, { passive: false });
    el.addEventListener("click", () => { if (cible && document.activeElement !== cible) cible.focus({ preventScroll: true }); }, true);
    el.addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (b) appui(b.dataset.k); });
    document.addEventListener("focusin", (ev) => {
      if (!estTexte(ev.target)) return;
      cible = ev.target;
      if (actif && !estPhrase(cible)) cible.setAttribute("inputmode", "none");
      dessiner();
    });
    document.addEventListener("focusout", () => {
      setTimeout(() => {
        const a = document.activeElement;
        if (!estTexte(a)) { cible = null; dessiner(); }
      }, 120);
    });
    if (window.visualViewport) { visualViewport.addEventListener("resize", placer); visualViewport.addEventListener("scroll", placer); }
    return { fermer: () => { cible = null; dessiner(); } };
  })();

  // ------------------------------------------------------------ routage
  const CHRONOS = [];
  function arreterChronos() { while (CHRONOS.length) clearInterval(CHRONOS.pop()); }
  function route() {
    const [v, arg] = (location.hash.slice(1) || "accueil").split("/");
    arreterChronos();
    PAVE.fermer();
    const vues = { accueil, themes, problemes, echauffement, blanc, redactions, theme: () => serieTheme(arg), probleme: () => probleme(arg) };
    (vues[v] || accueil)();
    vue.focus({ preventScroll: true });
    if (v !== "probleme") window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  document.getElementById("raz").addEventListener("click", () => {
    if (confirm("Effacer tous tes résultats sur cet appareil ?")) { etat = { comp: {}, pb: {}, vues: {} }; sauver(); route(); }
  });
  route();
})();
