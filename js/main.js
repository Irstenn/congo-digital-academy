// Congo Digital Academy — scripts du site public
(function () {
  'use strict';

  var data = window.CDA_DATA || { formations: [], projets: [], opportunites: [] };
  var config = window.CDA_CONFIG || { contact: {} };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(sel) { return document.querySelector(sel); }

  // ---- Menu mobile ----
  var menuBtn = $('.menu-btn');
  var menu = $('#menu');
  if (menuBtn && menu) {
    menuBtn.addEventListener('click', function () {
      var open = menu.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    menu.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        menu.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // ---- Formations : onglets + programme ----
  var tabs = $('#tabs');
  var course = $('#course');
  var current = 0;

  function renderCourse() {
    var f = data.formations[current];
    if (!f) return;
    tabs.innerHTML = data.formations.map(function (c, i) {
      return '<button type="button" class="tab" role="tab" data-i="' + i + '" aria-selected="' + (i === current) + '">' + esc(c.titre) + '</button>';
    }).join('');
    course.innerHTML =
      '<div class="course-info">' +
        '<p class="tag">' + esc(f.tag) + '</p>' +
        '<h3>' + esc(f.titre) + '</h3>' +
        '<p>' + esc(f.description) + '</p>' +
        (f.outils ? '<p class="meta">Outils : ' + esc(f.outils) + '</p>' : '') +
        '<p class="meta">Durée : ' + f.semaines.length + ' semaines, en ligne</p>' +
      '</div>' +
      '<div class="weeks">' +
        f.semaines.map(function (t, i) {
          return '<div class="week"><b>Sem. ' + (i + 1) + '</b><span>' + esc(t) + '</span></div>';
        }).join('') +
        (f.projet ? '<div class="final"><strong>Projet final</strong> — ' + esc(f.projet) + '</div>' : '') +
      '</div>';
  }
  if (tabs && course) {
    tabs.addEventListener('click', function (e) {
      var b = e.target.closest('.tab');
      if (!b) return;
      current = Number(b.dataset.i);
      renderCourse();
      var again = tabs.querySelector('[data-i="' + current + '"]');
      if (again) again.focus();
    });
    renderCourse();
  }

  // ---- Liste des parcours dans le formulaire ----
  var select = $('#select-parcours');
  function fillSelect() {
    if (!select) return;
    select.innerHTML = data.formations.map(function (f) {
      return '<option value="' + esc(f.titre) + '">' + esc(f.titre) + '</option>';
    }).join('');
  }
  fillSelect();

  // ---- Catalogue à jour depuis l'administration (Supabase) ----
  (function () {
    var sb = config.supabase || {};
    if (!sb.url || !sb.anonKey || !window.fetch) return;
    var h = { apikey: sb.anonKey };
    if (sb.anonKey.indexOf('eyJ') === 0) h.Authorization = 'Bearer ' + sb.anonKey;
    fetch(sb.url.replace(/\/$/, '') + '/rest/v1/formations?select=id,titre,tag,outils,description,semaines,projet&publie=eq.true&order=ordre.asc', { headers: h })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (list) {
        if (!list || !list.length) return;
        data.formations = list.map(function (f) {
          return { id: f.id, titre: f.titre, tag: f.tag || '', outils: f.outils || '', description: f.description || '',
                   semaines: Array.isArray(f.semaines) ? f.semaines : [], projet: f.projet || '' };
        });
        current = 0;
        if (tabs && course) renderCourse();
        fillSelect();
      })
      .catch(function () {});
  })();

  // ---- Projets ----
  var icons = {
    leaf: '<path d="M12 22V12"/><path d="M12 12C12 7 8 4 3 4c0 5 4 8 9 8z"/><path d="M12 14c0-4 3-7 9-7 0 4-3 7-9 7"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    doc: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h6M9 11h6M9 15h3"/>'
  };
  var projects = $('#projects');
  if (projects) {
    projects.innerHTML = data.projets.map(function (p) {
      return '<div class="card line"><span class="ico"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        (icons[p.icone] || icons.chart) + '</svg></span><h3>' + esc(p.titre) + '</h3><p>' + esc(p.texte) + '</p></div>';
    }).join('');
  }

  // ---- Opportunités ----
  var opps = $('#opps');
  function renderOpps(list) {
    if (!opps || !list.length) return;
    opps.innerHTML = list.map(function (o) {
      var lien = /^https?:\/\//.test(o.lien || '') ? ' <a href="' + esc(o.lien) + '" target="_blank" rel="noopener">Voir l\'offre</a>' : '';
      return '<div class="opp"><strong>' + esc(o.titre) + '</strong>' + lien + (o.texte ? '<p class="muted">' + esc(o.texte) + '</p>' : '') + '</div>';
    }).join('');
  }
  renderOpps(data.opportunites);
  // Opportunités publiées depuis l'administration (Supabase)
  var sbc = config.supabase || {};
  if (opps && sbc.url && sbc.anonKey && window.fetch) {
    var h = { apikey: sbc.anonKey };
    if (sbc.anonKey.indexOf('eyJ') === 0) h.Authorization = 'Bearer ' + sbc.anonKey;
    fetch(sbc.url.replace(/\/$/, '') + '/rest/v1/opportunites?select=titre,texte,lien&publie=eq.true&order=created_at.desc', { headers: h })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (list) { renderOpps(list || []); })
      .catch(function () {});
  }

  // ---- Contact ----
  var c = config.contact || {};
  function setLink(id, href, text) {
    var el = document.getElementById(id);
    if (!el || !href) return;
    el.textContent = text || href;
    el.href = href;
    el.parentNode.hidden = false;
  }
  if (c.email) setLink('c-email', 'mailto:' + c.email, c.email);
  if (c.whatsapp) {
    var w = $('#c-whatsapp');
    if (w) { w.textContent = c.whatsapp; w.parentNode.hidden = false; }
  }
  if (/^https?:\/\//.test(c.linkedin || '')) setLink('c-linkedin', c.linkedin, 'Notre page LinkedIn');
  if (/^https?:\/\//.test(c.facebook || '')) setLink('c-facebook', c.facebook, 'Notre page Facebook');
  var cl = $('.contact-links');
  if (cl && !cl.querySelector('p:not([hidden])')) cl.hidden = true;

  var year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());

  // ---- Formulaire d'inscription ----
  // Pour l'instant la candidature n'est envoyée nulle part : elle sera enregistrée
  // dans Supabase à l'étape « base de données » (fonction envoyerCandidature).
  var form = $('#form-inscription');
  var ok = $('#form-ok');
  var err = $('#form-error');

  // Insère une ligne dans une table Supabase (sans pouvoir la relire : sécurité).
  function sbInsert(table, row) {
    var sb = config.supabase || {};
    if (!sb.url || !sb.anonKey) {
      return Promise.reject(new Error('Supabase non configuré (js/config.js)'));
    }
    var headers = {
      'apikey': sb.anonKey,
      'Content-Type': 'application/json',
      'Prefer': 'return=minimal'
    };
    // Les anciennes clés « anon » (eyJ…) vont aussi dans Authorization ; les clés sb_publishable_ non.
    if (sb.anonKey.indexOf('eyJ') === 0) headers['Authorization'] = 'Bearer ' + sb.anonKey;
    return fetch(sb.url.replace(/\/$/, '') + '/rest/v1/' + table, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(row)
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (t) { throw new Error('Erreur ' + res.status + ' : ' + t); });
      }
      return row;
    });
  }

  function envoyerCandidature(candidature) {
    return sbInsert('inscriptions', Object.assign({ consentement: true }, candidature));
  }

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      err.textContent = '';
      if (!form.checkValidity()) {
        var bad = form.querySelector(':invalid');
        err.textContent = 'Merci de remplir les champs obligatoires (prénom, nom, e-mail valide) et d\'accepter la confidentialité.';
        if (bad) bad.focus();
        return;
      }
      var fd = new FormData(form);
      var candidature = {
        prenom: String(fd.get('prenom') || '').trim(),
        nom: String(fd.get('nom') || '').trim(),
        email: String(fd.get('email') || '').trim(),
        whatsapp: String(fd.get('whatsapp') || '').trim(),
        ville: String(fd.get('ville') || '').trim(),
        age: fd.get('age') ? Number(fd.get('age')) : null,
        parcours: String(fd.get('parcours') || ''),
        situation: String(fd.get('situation') || ''),
        motivation: String(fd.get('motivation') || '').trim()
      };
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      envoyerCandidature(candidature).then(function () {
        $('#ok-name').textContent = candidature.prenom;
        $('#ok-course').textContent = candidature.parcours;
        form.hidden = true;
        ok.hidden = false;
      }).catch(function (e) {
        if (window.console) console.error(e);
        err.textContent = "L'envoi a échoué. Vérifiez votre connexion et réessayez dans un instant.";
      }).then(function () { btn.disabled = false; });
    });

    $('#form-again').addEventListener('click', function () {
      form.reset();
      ok.hidden = true;
      form.hidden = false;
      form.querySelector('input').focus();
    });
  }

  // ---- Formulaire de contact ----
  var cform = $('#form-contact');
  if (cform) {
    cform.addEventListener('submit', function (e) {
      e.preventDefault();
      var cerr = $('#contact-error');
      cerr.textContent = '';
      if (!cform.checkValidity()) {
        cerr.textContent = 'Merci de renseigner votre nom, un e-mail valide et votre message.';
        var bad = cform.querySelector(':invalid');
        if (bad) bad.focus();
        return;
      }
      var fd = new FormData(cform);
      var msg = {
        nom: String(fd.get('nom') || '').trim(),
        email: String(fd.get('email') || '').trim(),
        organisation: String(fd.get('organisation') || '').trim() || null,
        objet: String(fd.get('objet') || ''),
        message: String(fd.get('message') || '').trim()
      };
      var b = cform.querySelector('button[type="submit"]');
      b.disabled = true;
      sbInsert('messages', msg).then(function () {
        cform.hidden = true;
        $('#contact-ok').hidden = false;
      }).catch(function (e2) {
        if (window.console) console.error(e2);
        cerr.textContent = "L'envoi a échoué. Réessayez dans un instant.";
      }).then(function () { b.disabled = false; });
    });
  }
})();
