/* Site de révision : toutes les réponses sont calculées à la construction (donnees.js) ; ici, on compare et on affiche.
   Résultats gardés dans le navigateur (localStorage), jamais envoyés. */
(function () {
  "use strict";
  const D = window.DONNEES;
  const vue = document.getElementById("vue");
  const CLE = "revisions3e-v1";
  const NB_SERIE = 10;

  // ------------------------------------------------------------ état sauvegardé
  function lire() {
    try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; }
  }
  let etat = Object.assign({ comp: {}, pb: {}, vues: {} }, lire());
  function sauver() { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) { /* navigation privée */ } }

  // ------------------------------------------------------------ outils
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  function fractions(html) {
    return html
      .replace(/⟦([^|⟧]*)\|([^⟧]*)⟧/g, '<span class="frac"><span>$1</span><span>$2</span></span>')
      .replace(/(^|[^\d,\w])(−?\d+)\/(\d+)(?![\d,])/g, '$1<span class="frac"><span>$2</span><span>$3</span></span>');
  }
  const txt = (s) => fractions(esc(s));        // texte venant de la banque
  const riche = (s) => fractions(s);           // HTML écrit par le constructeur (problèmes)
  const melange = (t) => { const a = t.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function nombre(s) {
    s = String(s).trim().replace(/\s/g, "").replace(/−/g, "-").replace(",", ".");
    if (!/^-?\d*\.?\d+$/.test(s)) return null;
    return parseFloat(s);
  }
  const fmt = (x) => String(Math.round(x * 1000) / 1000).replace(".", ",").replace("-", "−");

  // ------------------------------------------------------------ maîtrise
  const toutesComp = () => D.programme.flatMap((ch) => ch.competences.map((c) => Object.assign({ chap: ch }, c)));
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
  function scoreChap(ch) {
    const s = ch.competences.map((c) => stats(c.id).score);
    return s.reduce((a, b) => a + b, 0) / s.length;
  }
  function scorePb() {
    const ids = D.problemes.map((p) => p.id);
    return ids.reduce((a, id) => a + ((etat.pb[id] || {}).meilleur || 0), 0) / ids.length;
  }
  function scoreGroupe(g) {
    const chs = D.programme.filter((c) => c.groupe === g);
    return chs.reduce((a, c) => a + scoreChap(c), 0) / chs.length;
  }
  const NIVEAUX = [[0, "Échauffement"], [0.2, "Apprenti"], [0.4, "Confirmé"], [0.6, "Expert"], [0.8, "Prêt pour le contrôle !"]];
  const nomNiveau = (x) => NIVEAUX.filter((n) => x >= n[0]).pop()[1];
  const jauge = (x) => `<div class="jauge" role="progressbar" aria-valuenow="${Math.round(x * 100)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.round(x * 100)}%"></span></div>`;

  // ------------------------------------------------------------ vues
  function accueil() {
    const ctrl = 0.7 * scoreGroupe("controle") + 0.3 * scorePb();
    let h = `<h1>Réviser le contrôle commun</h1>
      <p class="sous">Calcul numérique (relatifs, fractions, puissances), Pythagore et sa réciproque, fonctions.</p>
      <div class="carte niveau"><div class="rond">${Math.round(ctrl * 100)} %</div>
        <div style="flex:1"><div class="ligne"><b>Niveau : ${nomNiveau(ctrl)}</b></div>${jauge(ctrl)}
        <small class="sous">Ta préparation au contrôle : automatismes (70 %) et problèmes (30 %).</small></div></div>
      <a class="btn" href="#serie/controle">Série express : 10 questions mélangées</a>
      <a class="btn second" href="#problemes">S'entraîner sur un problème</a>`;
    for (const g of Object.keys(D.groupes)) {
      h += `<h2>${D.groupes[g]}</h2>`;
      if (g === "fondamentaux") h += `<a class="btn second" href="#serie/fondamentaux">10 questions mélangées</a>`;
      for (const ch of D.programme.filter((c) => c.groupe === g)) {
        const s = scoreChap(ch);
        const acquis = ch.competences.filter((c) => palier(c.id).etoiles === 3).length;
        h += `<a class="carte chap" href="#chapitre/${ch.id}"><div class="ligne"><b>${ch.titre}</b>
          <span class="sous">${acquis}/${ch.competences.length} acquis</span></div>${jauge(s)}</a>`;
      }
    }
    h += `<h2>Comment ça marche ?</h2><div class="carte">
      <p>Chaque compétence du <a href="#programme">programme de révision</a> gagne des étoiles quand tu réussis ses questions :
      ${etoiles(1)} à retravailler, ${etoiles(2)} en progrès, ${etoiles(3)} acquis (au moins 8 sur tes 10 dernières réponses).</p>
      <p>Pour les problèmes, fais les calculs sur une feuille comme le jour du contrôle, puis compare ta rédaction à la correction.</p></div>`;
    vue.innerHTML = h;
  }

  function programme() {
    let h = `<h1>Programme de révision</h1><p class="sous">Ce qu'il faut savoir faire pour le contrôle. Clique sur une ligne pour t'entraîner.</p>`;
    for (const g of Object.keys(D.groupes)) {
      h += `<h2>${D.groupes[g]}</h2>`;
      for (const ch of D.programme.filter((c) => c.groupe === g)) h += blocChap(ch);
    }
    h += `<h2>Problèmes</h2><div class="carte">` + D.problemes.map((p) => {
      const m = (etat.pb[p.id] || {}).meilleur;
      return `<div class="comp"><div class="txt"><a href="#probleme/${p.id}">${p.titre}</a><br><small class="sous">${p.chapitres.join(" · ")}</small></div>
        <span class="pastille ${m >= 0.8 ? "p3" : m ? "p2" : "p0"}">${m !== undefined ? "Meilleur score : " + Math.round(m * 100) + " %" : "À faire"}</span></div>`;
    }).join("") + `</div>`;
    vue.innerHTML = h;
  }
  function blocChap(ch) {
    return `<div class="carte"><div class="ligne"><b>${ch.titre}</b><a class="btn second" href="#serie/${ch.id}">S'entraîner</a></div>` +
      ch.competences.map((c) => {
        const p = palier(c.id), s = stats(c.id);
        return `<a class="comp chap" href="#serie/${c.id}"><div class="txt">${c.titre}<br>${etoiles(p.etoiles)}
          ${s.n ? `<small class="sous"> ${Math.round(s.taux * 100)} % sur tes ${Math.min(10, s.n)} dernières réponses</small>` : ""}</div>
          <span class="pastille ${p.cls}">${p.nom}</span></a>`;
      }).join("") + `</div>`;
  }
  function chapitre(id) {
    const ch = D.programme.find((c) => c.id === id);
    if (!ch) return accueil();
    vue.innerHTML = `<p><a href="#accueil">← Accueil</a></p><h1>${ch.titre}</h1>` + blocChap(ch);
  }

  // ------------------------------------------------------------ séries d'automatismes
  function tirer(cible) {
    let comps;
    const toutes = toutesComp();
    if (cible === "controle" || cible === "fondamentaux") comps = toutes.filter((c) => c.chap.groupe === cible);
    else if (D.programme.some((c) => c.id === cible)) comps = toutes.filter((c) => c.chap.id === cible);
    else comps = toutes.filter((c) => c.id === cible);
    if (!comps.length) return [];
    // les compétences les moins maîtrisées reviennent plus souvent
    const poids = comps.map((c) => 1.5 - stats(c.id).score);
    const vues = new Set(etat.vues[cible] || []);
    const serie = [];
    for (let k = 0; k < NB_SERIE; k++) {
      let r = Math.random() * poids.reduce((a, b) => a + b, 0), i = 0;
      while (r > poids[i] && i < poids.length - 1) { r -= poids[i]; i++; }
      const pool = D.questions[comps[i].id] || [];
      const libres = pool.filter((q) => !vues.has(q.question) && !serie.includes(q));
      const cand = libres.length ? libres : pool.filter((x) => !serie.includes(x));
      const q = cand[Math.floor(Math.random() * cand.length)];
      if (q) { serie.push(q); vues.add(q.question); }
    }
    etat.vues[cible] = Array.from(vues).slice(-300);
    sauver();
    return serie;
  }
  function serie(cible) {
    const qs = tirer(cible);
    if (!qs.length) return accueil();
    const titre = cible === "controle" ? "Série express" : cible === "fondamentaux" ? "Fondamentaux" :
      (D.programme.find((c) => c.id === cible) || {}).titre || (toutesComp().find((c) => c.id === cible) || {}).titre;
    let i = 0, bons = 0;
    function afficher() {
      if (i >= qs.length) return fin();
      const q = qs[i];
      const rep = melange(q.reponses);
      vue.innerHTML = `<p><a href="#accueil">← Accueil</a></p><div class="ligne"><span class="sous">${esc(titre)}</span><span class="sous">Question ${i + 1} / ${qs.length}</span></div>
        ${jauge(i / qs.length)}<div class="carte">
        ${q.calculatrice ? '<span class="tag">Calculatrice autorisée</span>' : ""}
        ${q.carte ? `<p>${txt(q.carte)}</p>` : ""}
        ${q.figure ? `<div class="figure"><img src="${q.figure}" alt="Figure de la question"></div>` : ""}
        <p class="question">${txt(q.question)}</p>
        <div class="choix">${rep.map((r, k) => `<button data-k="${k}">${txt(r.texte)}</button>`).join("")}</div>
        <div id="retour"></div></div>`;
      vue.querySelectorAll(".choix button").forEach((b) => b.addEventListener("click", () => {
        const r = rep[+b.dataset.k];
        vue.querySelectorAll(".choix button").forEach((x, k) => { x.disabled = true; if (rep[k].juste) x.classList.add("juste"); });
        if (!r.juste) b.classList.add("faux");
        else bons++;
        (etat.comp[q.competence] = etat.comp[q.competence] || []).push(r.juste ? 1 : 0);
        etat.comp[q.competence] = etat.comp[q.competence].slice(-30);
        sauver();
        const juste = q.reponses.find((x) => x.juste).texte;
        const err = !r.juste && q.erreurs && q.erreurs[r.texte];
        document.getElementById("retour").innerHTML = `<div class="retour ${r.juste ? "ok" : "ko"}">
          <b>${r.juste ? "Bravo !" : "Pas tout à fait."}</b>
          ${r.juste ? "" : `<div class="det">La bonne réponse est <b>${txt(juste)}</b>.</div>`}
          ${err ? `<div class="det">Erreur fréquente : ${esc(err)}.</div>` : ""}
          ${q.methode ? `<div class="det">${txt(q.methode)}</div>` : ""}</div>
          <button class="btn" id="suite">${i + 1 < qs.length ? "Question suivante" : "Voir mon score"}</button>`;
        const s = document.getElementById("suite"); s.focus();
        s.addEventListener("click", () => { i++; afficher(); window.scrollTo(0, 0); });
      }));
    }
    function fin() {
      const touchees = Array.from(new Set(qs.map((q) => q.competence)));
      vue.innerHTML = `<h1>Résultat</h1><div class="carte"><div class="score">${bons} / ${qs.length}</div>
        <p>${bons >= 8 ? "Excellent travail !" : bons >= 5 ? "C'est bien, continue !" : "Courage : refais une série, les questions changent."}</p></div>
        <h2>Tes compétences</h2><div class="carte">${touchees.map((cid) => {
          const c = toutesComp().find((x) => x.id === cid), p = palier(cid);
          return `<div class="comp"><div class="txt">${c.titre}<br>${etoiles(p.etoiles)}</div><span class="pastille ${p.cls}">${p.nom}</span></div>`;
        }).join("")}</div>
        <a class="btn" href="#serie/${cible}" id="encore">Nouvelle série</a><a class="btn second" href="#programme">Programme de révision</a>`;
      document.getElementById("encore").addEventListener("click", (e) => { e.preventDefault(); serie(cible); });
    }
    afficher();
  }

  // ------------------------------------------------------------ problèmes
  function problemes() {
    vue.innerHTML = `<h1>Problèmes</h1><p class="sous">Fais chaque question sur une feuille, comme au contrôle. Le site vérifie tes résultats,
      t'aide à rédiger, puis te montre une rédaction modèle. Chaque problème existe en plusieurs versions : les nombres changent.</p>` +
      D.problemes.map((p) => {
        const e = etat.pb[p.id] || {};
        return `<a class="carte chap" href="#probleme/${p.id}"><div class="ligne"><b>${p.titre}</b>
          <span class="sous">${e.meilleur !== undefined ? "Meilleur : " + Math.round(e.meilleur * 100) + " %" : "À faire"}</span></div>
          <small class="sous">${p.chapitres.join(" · ")}</small>${jauge(e.meilleur || 0)}</a>`;
      }).join("");
  }

  function probleme(id) {
    const p = D.problemes.find((x) => x.id === id);
    if (!p) return problemes();
    const e = etat.pb[id] = etat.pb[id] || {};
    const k = ((e.dernier === undefined ? -1 : e.dernier) + 1) % p.tirages.length;
    e.dernier = k; sauver();
    const t = p.tirages[k];
    let i = 0, pts = 0, max = 0, crit = 0, critMax = 0;
    const html = [];
    function entete() {
      return `<p><a href="#problemes">← Problèmes</a></p><h1>${p.titre}</h1><span class="sous">Version ${k + 1} sur ${p.tirages.length}</span>
        <div class="carte"><p>${riche(t.enonce)}</p>${t.figure || ""}</div>`;
    }
    function afficher() {
      if (i >= t.questions.length) return fin();
      const q = t.questions[i];
      vue.innerHTML = entete() + html.join("") + `<div class="carte" id="qcour">
        <div class="ligne"><b>Question ${i + 1}</b><span class="sous">${i + 1} / ${t.questions.length}</span></div>
        ${q.contexte ? `<p>${riche(q.contexte)}</p>` : ""}${q.figure || ""}
        <p class="question">${riche(q.texte)}</p>
        <p class="sous">Fais la question sur ta feuille, puis :</p>
        <div id="zone"></div><div id="indices"></div>
        ${q.indices && q.indices.length ? `<button class="lien" id="bIndice">Besoin d'un indice ?</button>` : ""}</div>`;
      let ni = 0;
      const bI = document.getElementById("bIndice");
      if (bI) bI.addEventListener("click", () => {
        document.getElementById("indices").insertAdjacentHTML("beforeend", `<div class="indice">💡 ${riche(q.indices[ni])}</div>`);
        ni++; if (ni >= q.indices.length) bI.remove();
      });
      document.getElementById("qcour").scrollIntoView({ behavior: "smooth", block: "start" });
      etapeSaisie(q, () => etapeActivite(q, () => etapeModele(q)));
    }
    const zone = () => document.getElementById("zone");

    function etapeSaisie(q, suite) {
      const s = q.saisie;
      if (!s) return suite();
      max += 2;
      let essais = 0;
      let champ;
      if (s.type === "qcm") {
        champ = `<div class="choix">${s.choix.map((c, j) => `<button data-j="${j}">${riche(c)}</button>`).join("")}</div>`;
      } else if (s.type === "nombres") {
        champ = `<div class="saisie"><input inputmode="decimal" aria-label="premier nombre"> et <input inputmode="decimal" aria-label="second nombre"> ${s.unite}
          <button class="btn" id="ok">Vérifier</button></div>`;
      } else if (s.type === "fraction") {
        champ = `<div class="saisie"><input aria-label="fraction" placeholder="ex. 2/7"><button class="btn" id="ok">Vérifier</button></div>`;
      } else {
        champ = `<div class="saisie"><input inputmode="decimal" aria-label="ta réponse"> ${s.unite || ""}<button class="btn" id="ok">Vérifier</button></div>`;
      }
      zone().innerHTML = `<div class="etape">Ton résultat</div>${champ}<div id="ret"></div>`;
      const juger = (rep) => {
        if (s.type === "qcm") return rep === s.juste;
        if (s.type === "nombre") { const x = nombre(rep[0]); return x !== null && Math.abs(x - s.valeur) <= s.tolerance + 1e-9; }
        if (s.type === "nombres") {
          const xs = rep.map(nombre); if (xs.includes(null)) return false;
          const v = s.valeurs.slice().sort((a, b) => a - b); xs.sort((a, b) => a - b);
          return xs.every((x, j) => Math.abs(x - v[j]) <= s.tolerance + 1e-9);
        }
        if (s.type === "fraction") {
          const m = String(rep[0]).replace(/\s/g, "").replace(/−/g, "-").match(/^(-?\d+)\/(\d+)$/);
          return !!m && +m[2] !== 0 && (+m[1]) * s.den === s.num * (+m[2]);
        }
      };
      const attendu = () => s.type === "qcm" ? riche(s.choix[s.juste]) : s.type === "nombres" ? s.valeurs.map(fmt).join(" et ") + " " + s.unite :
        s.type === "fraction" ? riche(`${s.num}/${s.den}`) : fmt(s.valeur) + " " + (s.unite || "");
      const conclure = (ok, rep) => {
        essais++;
        const ret = document.getElementById("ret");
        if (ok || essais >= 2) {
          if (ok) pts += essais === 1 ? 2 : 1;
          zone().querySelectorAll("input, button").forEach((x) => (x.disabled = true));
          let plus = "";
          if (ok && s.type === "fraction") {
            const m = String(rep[0]).replace(/\s/g, "").match(/^(-?\d+)\/(\d+)$/);
            if (m && +m[2] !== s.den) plus = ` Tu peux simplifier : ${riche(s.num + "/" + s.den)}.`;
          }
          ret.innerHTML = `<div class="retour ${ok ? "ok" : "ko"}"><b>${ok ? "Juste !" : "Ce n'est pas ça."}</b>${plus}
            ${ok ? "" : `<div class="det">Le résultat attendu est <b>${attendu()}</b>. Regarde la rédaction modèle pour comprendre.</div>`}</div>`;
          suite();
        } else {
          ret.innerHTML = `<div class="retour ko"><b>Pas encore.</b> <span class="det">Vérifie ton calcul (un indice peut t'aider) et réessaie.</span></div>`;
        }
      };
      if (s.type === "qcm") {
        zone().querySelectorAll(".choix button").forEach((b) => b.addEventListener("click", () => {
          const ok = juger(+b.dataset.j);
          b.classList.add(ok ? "juste" : "faux");
          if (ok || essais >= 1) zone().querySelectorAll(".choix button").forEach((x, j) => { if (j === s.juste) x.classList.add("juste"); });
          if (!ok && essais === 0) b.disabled = true;
          conclure(ok, null);
        }));
      } else {
        const ins = zone().querySelectorAll("input");
        const go = () => conclure(juger(Array.from(ins).map((x) => x.value)), Array.from(ins).map((x) => x.value));
        document.getElementById("ok").addEventListener("click", go);
        ins.forEach((x) => x.addEventListener("keydown", (ev) => { if (ev.key === "Enter") go(); }));
        ins[0].focus({ preventScroll: true });
      }
    }

    function etapeActivite(q, suite) {
      const a = q.activite;
      if (!a) return suite();
      max += 1;
      const div = document.createElement("div");
      zone().appendChild(div);
      if (a.type === "ordre") {
        const ordre = melange(a.etapes.map((x, j) => j));
        const pris = [];
        div.innerHTML = `<div class="etape">Rédaction</div><p>${a.consigne} Clique sur les lignes dans le bon ordre.</p>
          <ol class="ordre" id="pris"></ol><div class="lignes">${ordre.map((j) => `<button data-j="${j}">${riche(a.etapes[j])}</button>`).join("")}</div>
          <button class="lien" id="annuler">Recommencer</button><div id="retA"></div>`;
        const maj = () => { div.querySelector("#pris").innerHTML = pris.map((j) => `<li>${riche(a.etapes[j])}</li>`).join(""); };
        div.querySelectorAll(".lignes button").forEach((b) => b.addEventListener("click", () => {
          if (b.classList.contains("choisi")) return;
          b.classList.add("choisi"); pris.push(+b.dataset.j); maj();
          if (pris.length === a.etapes.length) {
            const ok = pris.every((j, r) => j === r);
            if (ok) pts += 1;
            div.querySelector("#annuler").remove();
            div.querySelectorAll(".lignes button").forEach((x) => (x.disabled = true));
            div.querySelector("#retA").innerHTML = `<div class="retour ${ok ? "ok" : "ko"}"><b>${ok ? "Bien ordonné !" : "L'ordre n'est pas le bon."}</b>
              ${ok ? "" : `<div class="det">Le bon ordre :<ol class="ordre">${a.etapes.map((x) => `<li>${riche(x)}</li>`).join("")}</ol></div>`}</div>`;
            suite();
          }
        }));
        div.querySelector("#annuler").addEventListener("click", () => {
          pris.length = 0; maj(); div.querySelectorAll(".lignes button").forEach((x) => x.classList.remove("choisi"));
        });
      } else if (a.type === "erreur") {
        div.innerHTML = `<div class="etape">Rédaction</div><p>${a.consigne}</p>
          <div class="lignes">${a.lignes.map((l, j) => `<button data-j="${j}">${riche(l)}</button>`).join("")}</div><div id="retA"></div>`;
        div.querySelectorAll(".lignes button").forEach((b) => b.addEventListener("click", () => {
          const ok = +b.dataset.j === a.fausse;
          if (ok) pts += 1;
          div.querySelectorAll(".lignes button").forEach((x, j) => { x.disabled = true; if (j === a.fausse) x.classList.add(ok ? "juste" : "faux"); });
          div.querySelector("#retA").innerHTML = `<div class="retour ${ok ? "ok" : "ko"}"><b>${ok ? "Bien vu !" : "Non : l'erreur est à la ligne surlignée."}</b>
            <div class="det">${riche(a.explication)}</div></div>`;
          suite();
        }));
      } else {
        const ordre = melange(a.choix.map((x, j) => j));
        div.innerHTML = `<div class="etape">Rédaction</div><p>${a.consigne}</p>
          <div class="choix">${ordre.map((j) => `<button data-j="${j}">${riche(a.choix[j])}</button>`).join("")}</div><div id="retA"></div>`;
        div.querySelectorAll(".choix button").forEach((b) => b.addEventListener("click", () => {
          const ok = +b.dataset.j === a.juste;
          if (ok) pts += 1;
          div.querySelectorAll(".choix button").forEach((x) => { x.disabled = true; if (+x.dataset.j === a.juste) x.classList.add("juste"); });
          if (!ok) b.classList.add("faux");
          div.querySelector("#retA").innerHTML = `<div class="retour ${ok ? "ok" : "ko"}"><b>${ok ? "Oui !" : "Non."}</b><div class="det">${riche(a.explication)}</div></div>`;
          suite();
        }));
      }
    }

    function etapeModele(q) {
      const div = document.createElement("div");
      div.innerHTML = `<div class="etape">Compare avec ta feuille</div><div class="modele">${riche(q.modele)}</div>
        <p class="sous">Coche ce que tu as fait sur ta feuille :</p>
        <div class="grille-auto">${q.criteres.map((c, j) => `<label><input type="checkbox" data-j="${j}"> ${esc(c)}</label>`).join("")}</div>
        <button class="btn" id="suiv">${i + 1 < t.questions.length ? "Question suivante" : "Terminer le problème"}</button>`;
      zone().appendChild(div);
      div.querySelector("#suiv").addEventListener("click", () => {
        const cases = div.querySelectorAll(".grille-auto input");
        crit += Array.from(cases).filter((x) => x.checked).length; critMax += cases.length;
        html.push(`<div class="carte"><b>Question ${i + 1}</b><p>${riche(q.texte)}</p><div class="modele">${riche(q.modele)}</div></div>`);
        i++; afficher();
      });
    }

    function fin() {
      const r = max ? pts / max : 0, red = critMax ? crit / critMax : 0;
      const global = 0.75 * r + 0.25 * red;
      e.meilleur = Math.max(e.meilleur || 0, global); e.fois = (e.fois || 0) + 1; sauver();
      vue.innerHTML = entete() + `<div class="carte"><h2>Bilan</h2>
        <p>Résultats et rédaction guidée : <b>${Math.round(r * 100)} %</b>${jauge(r)}</p>
        <p>Ta rédaction (d'après ta grille) : <b>${Math.round(red * 100)} %</b>${jauge(red)}</p>
        <p class="score">${Math.round(global * 100)} %</p>
        <p>${global >= 0.8 ? "Très bien : tu es prêt pour ce type de problème." : "Refais ce problème : la prochaine version aura d'autres nombres."}</p>
        <a class="btn" href="#probleme/${id}" id="encore">Nouvelle version</a><a class="btn second" href="#problemes">Autres problèmes</a></div>` + html.join("");
      document.getElementById("encore").addEventListener("click", (ev) => { ev.preventDefault(); probleme(id); window.scrollTo(0, 0); });
      window.scrollTo(0, 0);
    }
    afficher();
    window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------ routage
  function route() {
    const [v, arg] = (location.hash.slice(1) || "accueil").split("/");
    ({ accueil, programme, problemes, chapitre: () => chapitre(arg), serie: () => serie(arg), probleme: () => probleme(arg) }[v] || accueil)();
    vue.focus({ preventScroll: true });
    if (v !== "probleme") window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  document.getElementById("raz").addEventListener("click", () => {
    if (confirm("Effacer tous tes résultats sur cet appareil ?")) { etat = { comp: {}, pb: {}, vues: {} }; sauver(); route(); }
  });
  route();
})();
