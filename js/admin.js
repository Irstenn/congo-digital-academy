// Congo Digital Academy — espace d'administration
(function () {
  'use strict';

  var cfg = (window.CDA_CONFIG || {}).supabase || {};
  var $ = function (s) { return document.querySelector(s); };
  var loading = $('#loading');

  if (!window.supabase || !cfg.url || !cfg.anonKey) {
    loading.textContent = 'Configuration Supabase manquante (js/config.js) ou bibliothèque non chargée.';
    return;
  }
  var db = window.supabase.createClient(cfg.url, cfg.anonKey);

  var STATUTS = {
    en_attente: 'En attente',
    acceptee: 'Acceptée',
    liste_attente: "Liste d'attente",
    refusee: 'Refusée'
  };
  var all = [];

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function show(id) {
    ['#view-login', '#view-denied', '#view-dash'].forEach(function (v) { $(v).hidden = (v !== id); });
    loading.hidden = true;
  }
  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2500);
  }
  function fmtDate(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) +
      ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  // ---------- Connexion ----------
  async function start() {
    var res = await db.auth.getSession();
    var session = res.data && res.data.session;
    if (!session) { show('#view-login'); return; }
    $('#who').textContent = session.user.email;
    $('#logout').hidden = false;
    var adm = await db.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
    if (adm.error || !adm.data) { show('#view-denied'); return; }
    show('#view-dash');
    window.CDA_ADMIN = { db: db, esc: esc, toast: toast, fmtDate: fmtDate, session: session };
    document.dispatchEvent(new CustomEvent('cda:admin-ready'));
    await Promise.all([loadInscriptions(), loadOpps(), loadMessages()]);
  }

  $('#login-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = new FormData(e.target);
    var err = $('#login-error');
    err.textContent = '';
    var btn = e.target.querySelector('button');
    btn.disabled = true;
    var res = await db.auth.signInWithPassword({ email: String(f.get('email')), password: String(f.get('password')) });
    btn.disabled = false;
    if (res.error) { err.textContent = 'E-mail ou mot de passe incorrect.'; return; }
    start();
  });

  $('#logout').addEventListener('click', async function () {
    await db.auth.signOut();
    location.reload();
  });

  // ---------- Candidatures ----------
  async function loadInscriptions() {
    var res = await db.from('inscriptions').select('*').order('created_at', { ascending: false });
    if (res.error) { toast('Erreur de chargement : ' + res.error.message); return; }
    all = res.data || [];
    var parcours = Array.from(new Set(all.map(function (r) { return r.parcours; }))).sort();
    var sel = $('#f-parcours');
    var cur = sel.value;
    sel.innerHTML = '<option value="">Tous</option>' + parcours.map(function (p) {
      return '<option value="' + esc(p) + '">' + esc(p) + '</option>';
    }).join('');
    sel.value = cur;
    render();
  }

  function accesHtml(r) {
    if (r.statut !== 'acceptee') return '';
    var E = window.CDA_ETUDIANTS;
    var deja = E ? E.acces(r.email) : [];
    if (deja.indexOf(r.parcours) !== -1) return '<p class="acces-ok">✓ Accès à l\'espace étudiant envoyé</p>';
    return '<button type="button" class="btn btn-primary btn-sm" data-act="acces">Donner accès à l\'espace étudiant</button>' +
      '<p class="muted small" style="margin:0">Crée son compte et lui envoie ses identifiants par e-mail.</p>';
  }

  function render() {
    // Statistiques
    var counts = { total: all.length, en_attente: 0, acceptee: 0, liste_attente: 0, refusee: 0 };
    var byCourse = {};
    all.forEach(function (r) {
      counts[r.statut] = (counts[r.statut] || 0) + 1;
      byCourse[r.parcours] = (byCourse[r.parcours] || 0) + 1;
    });
    $('#stats').innerHTML =
      '<div class="stat"><b>' + counts.total + '</b><span>Candidatures</span></div>' +
      Object.keys(STATUTS).map(function (k) {
        return '<div class="stat s-' + k + '"><b>' + (counts[k] || 0) + '</b><span>' + STATUTS[k] + '</span></div>';
      }).join('');
    var max = Math.max.apply(null, [1].concat(Object.values(byCourse)));
    $('#by-course').innerHTML = '<strong>Par parcours</strong>' + (Object.keys(byCourse).length ? Object.keys(byCourse).map(function (k) {
      return '<div class="row"><span>' + esc(k) + '</span><div class="bar-bg"><div class="bar-fg" style="width:' +
        Math.round(byCourse[k] / max * 100) + '%"></div></div><span class="n">' + byCourse[k] + '</span></div>';
    }).join('') : '<span class="muted small">Aucune candidature pour le moment.</span>');

    // Liste filtrée
    var q = $('#f-search').value.trim().toLowerCase();
    var fs = $('#f-statut').value;
    var fp = $('#f-parcours').value;
    var rows = all.filter(function (r) {
      if (fs && r.statut !== fs) return false;
      if (fp && r.parcours !== fp) return false;
      if (q) {
        var hay = [r.prenom, r.nom, r.email, r.ville, r.whatsapp].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    $('#count').textContent = rows.length + ' candidature' + (rows.length > 1 ? 's' : '') + ' affichée' + (rows.length > 1 ? 's' : '');
    $('#list').innerHTML = rows.length ? rows.map(function (r) {
      return '<article class="item" data-id="' + esc(r.id) + '">' +
        '<div>' +
          '<span class="badge ' + esc(r.statut) + '">' + esc(STATUTS[r.statut] || r.statut) + '</span>' +
          '<h3>' + esc(r.prenom) + ' ' + esc(r.nom) + '</h3>' +
          '<div class="meta">' +
            '<span><a href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a></span>' +
            (r.whatsapp ? '<span>WhatsApp : ' + esc(r.whatsapp) + '</span>' : '') +
            (r.ville ? '<span>' + esc(r.ville) + '</span>' : '') +
            (r.age ? '<span>' + esc(r.age) + ' ans</span>' : '') +
          '</div>' +
          '<div class="meta"><span><strong>' + esc(r.parcours) + '</strong></span><span>' + esc(r.situation || '') + '</span><span>Reçue le ' + esc(fmtDate(r.created_at)) + '</span></div>' +
          (r.motivation ? '<p class="motiv">' + esc(r.motivation) + '</p>' : '') +
        '</div>' +
        '<div class="side">' +
          '<label>Statut<select data-act="statut">' + Object.keys(STATUTS).map(function (k) {
            return '<option value="' + k + '"' + (k === r.statut ? ' selected' : '') + '>' + STATUTS[k] + '</option>';
          }).join('') + '</select></label>' +
          '<label>Notes internes<textarea data-act="notes" placeholder="Visible uniquement par vous">' + esc(r.notes_admin || '') + '</textarea></label>' +
          accesHtml(r) +
          '<button type="button" class="link-danger" data-act="delete">Supprimer</button>' +
        '</div>' +
      '</article>';
    }).join('') : '<p class="muted">Aucune candidature ne correspond.</p>';
  }

  ['#f-search', '#f-statut', '#f-parcours'].forEach(function (s) {
    $(s).addEventListener('input', render);
  });
  $('#refresh').addEventListener('click', function () { Promise.all([loadInscriptions(), loadMessages()]).then(function () { toast('Liste à jour'); }); });

  $('#list').addEventListener('change', async function (e) {
    var el = e.target;
    var card = el.closest('.item');
    if (!card) return;
    var id = card.dataset.id;
    var patch = null;
    if (el.dataset.act === 'statut') patch = { statut: el.value };
    if (el.dataset.act === 'notes') patch = { notes_admin: el.value };
    if (!patch) return;
    var res = await db.from('inscriptions').update(patch).eq('id', id);
    if (res.error) { toast('Erreur : ' + res.error.message); return; }
    var row = all.find(function (r) { return r.id === id; });
    if (row) Object.assign(row, patch);
    if (patch.statut) render();
    toast(patch.statut === 'acceptee' ? 'Acceptée — vous pouvez maintenant lui donner accès' : 'Enregistré');
  });

  document.addEventListener('cda:etudiants', function () { if (all.length) render(); });

  $('#list').addEventListener('click', async function (e) {
    if (e.target.dataset.act === 'acces') {
      var card = e.target.closest('.item');
      var c = all.find(function (r) { return r.id === card.dataset.id; });
      if (!c || !window.CDA_ETUDIANTS) return;
      if (!window.confirm('Créer l\'accès de ' + c.prenom + ' ' + c.nom + ' à « ' + c.parcours + ' » et lui envoyer ses identifiants par e-mail (' + c.email + ') ?')) return;
      e.target.disabled = true;
      e.target.textContent = 'Envoi…';
      try {
        var res = await window.CDA_ETUDIANTS.donnerAcces(c);
        var d = res.data;
        var info = document.createElement('div');
        info.className = 'acces-result';
        info.innerHTML = d.email_envoye
          ? '<strong>✓ Accès créé, e-mail envoyé à ' + esc(c.email) + '.</strong>'
          : '<strong>Accès créé.</strong> ⚠️ E-mail non envoyé' + (d.mot_de_passe ? ' — mot de passe provisoire : <code>' + esc(d.mot_de_passe) + '</code>' : '');
        if (res.whatsapp) info.innerHTML += ' <a href="' + esc(res.whatsapp) + '" target="_blank" rel="noopener">Envoyer aussi par WhatsApp</a>';
        card.querySelector('.side').appendChild(info);
        toast(d.email_envoye ? 'Identifiants envoyés par e-mail à ' + c.email : 'E-mail non envoyé : identifiants affichés dans l\'onglet Étudiants');
      } catch (ex) {
        toast(ex.message);
        e.target.disabled = false;
        e.target.textContent = 'Donner accès à l\'espace étudiant';
      }
      return;
    }
    if (e.target.dataset.act !== 'delete') return;
    var id = e.target.closest('.item').dataset.id;
    var row = all.find(function (r) { return r.id === id; });
    if (!window.confirm('Supprimer définitivement la candidature de ' + (row ? row.prenom + ' ' + row.nom : 'cette personne') + ' ?')) return;
    var res = await db.from('inscriptions').delete().eq('id', id);
    if (res.error) { toast('Erreur : ' + res.error.message); return; }
    all = all.filter(function (r) { return r.id !== id; });
    render();
    toast('Candidature supprimée');
  });

  // Export CSV (s'ouvre dans Excel ; séparateur « ; » pour Excel en français)
  $('#export').addEventListener('click', function () {
    var cols = ['created_at', 'statut', 'prenom', 'nom', 'email', 'whatsapp', 'ville', 'age', 'parcours', 'situation', 'motivation', 'notes_admin'];
    var head = ['Date', 'Statut', 'Prénom', 'Nom', 'E-mail', 'WhatsApp', 'Ville', 'Âge', 'Parcours', 'Situation', 'Motivation', 'Notes'];
    function cell(v) {
      var s = String(v == null ? '' : v);
      if (/^[=+\-@]/.test(s)) s = "'" + s; // évite les formules dans Excel
      return '"' + s.replace(/"/g, '""') + '"';
    }
    var lines = [head.map(cell).join(';')].concat(all.map(function (r) {
      return cols.map(function (c) {
        if (c === 'created_at') return cell(fmtDate(r.created_at));
        if (c === 'statut') return cell(STATUTS[r.statut] || r.statut);
        return cell(r[c]);
      }).join(';');
    }));
    var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    var d = new Date();
    a.download = 'candidatures-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  // ---------- Messages ----------
  async function loadMessages() {
    var res = await db.from('messages').select('*').order('created_at', { ascending: false });
    var box = $('#msg-list');
    if (res.error) {
      box.innerHTML = '<p class="muted small">Table « messages » introuvable : exécutez supabase/messages.sql dans Supabase.</p>';
      return;
    }
    var list = res.data || [];
    var nonLus = list.filter(function (m) { return !m.traite; }).length;
    $('#msg-count').textContent = nonLus ? nonLus + ' à traiter' : '';
    box.innerHTML = list.length ? list.map(function (m) {
      return '<article class="item msg' + (m.traite ? ' done' : '') + '" data-id="' + esc(m.id) + '">' +
        '<div>' +
          (m.traite ? '<span class="badge liste_attente">Traité</span>' : '<span class="badge">À traiter</span>') +
          '<h3>' + esc(m.objet || 'Message') + ' — ' + esc(m.nom) + '</h3>' +
          '<div class="meta"><span><a href="mailto:' + esc(m.email) + '">' + esc(m.email) + '</a></span>' +
            (m.organisation ? '<span>' + esc(m.organisation) + '</span>' : '') +
            '<span>Reçu le ' + esc(fmtDate(m.created_at)) + '</span></div>' +
          '<p class="motiv">' + esc(m.message) + '</p>' +
        '</div>' +
        '<div class="side">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-act="traite" data-v="' + (m.traite ? '0' : '1') + '">' + (m.traite ? 'Marquer à traiter' : 'Marquer comme traité') + '</button>' +
          '<button type="button" class="link-danger" data-act="del">Supprimer</button>' +
        '</div>' +
      '</article>';
    }).join('') : '<p class="muted small">Aucun message pour le moment.</p>';
  }

  $('#msg-list').addEventListener('click', async function (e) {
    var act = e.target.dataset.act;
    if (!act) return;
    var id = e.target.closest('.item').dataset.id;
    var res;
    if (act === 'traite') res = await db.from('messages').update({ traite: e.target.dataset.v === '1' }).eq('id', id);
    if (act === 'del') {
      if (!window.confirm('Supprimer ce message ?')) return;
      res = await db.from('messages').delete().eq('id', id);
    }
    if (res && res.error) { toast('Erreur : ' + res.error.message); return; }
    loadMessages();
    toast('Enregistré');
  });

  // ---------- Opportunités ----------
  async function loadOpps() {
    var res = await db.from('opportunites').select('*').order('created_at', { ascending: false });
    if (res.error) { toast('Erreur : ' + res.error.message); return; }
    var list = res.data || [];
    $('#opp-list').innerHTML = list.length ? list.map(function (o) {
      return '<div class="opp" data-id="' + esc(o.id) + '"><div><strong>' + esc(o.titre) + '</strong>' +
        (o.publie ? '' : ' <span class="badge liste_attente">Masquée</span>') +
        (o.texte ? '<div class="muted small">' + esc(o.texte) + '</div>' : '') + '</div>' +
        '<div class="acts"><button type="button" class="btn btn-ghost btn-sm" data-act="toggle" data-v="' + (o.publie ? '0' : '1') + '">' + (o.publie ? 'Masquer' : 'Publier') + '</button>' +
        '<button type="button" class="link-danger" data-act="del">Supprimer</button></div></div>';
    }).join('') : '<p class="muted small">Aucune opportunité pour le moment.</p>';
  }

  $('#opp-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = new FormData(e.target);
    var err = $('#opp-error');
    err.textContent = '';
    var row = {
      titre: String(f.get('titre') || '').trim(),
      lien: String(f.get('lien') || '').trim() || null,
      texte: String(f.get('texte') || '').trim() || null
    };
    var res = await db.from('opportunites').insert(row);
    if (res.error) { err.textContent = 'Erreur : ' + res.error.message; return; }
    e.target.reset();
    loadOpps();
    toast('Opportunité publiée sur le site');
  });

  $('#opp-list').addEventListener('click', async function (e) {
    var act = e.target.dataset.act;
    if (!act) return;
    var id = e.target.closest('.opp').dataset.id;
    var res;
    if (act === 'toggle') res = await db.from('opportunites').update({ publie: e.target.dataset.v === '1' }).eq('id', id);
    if (act === 'del') {
      if (!window.confirm('Supprimer cette opportunité ?')) return;
      res = await db.from('opportunites').delete().eq('id', id);
    }
    if (res && res.error) { toast('Erreur : ' + res.error.message); return; }
    loadOpps();
    toast('Enregistré');
  });

  // ---------- Onglets ----------
  var tabs = document.querySelectorAll('.tabs-admin [data-tab]');
  function openTab(name) {
    tabs.forEach(function (t) { t.setAttribute('aria-selected', String(t.dataset.tab === name)); });
    document.querySelectorAll('.tab-panel').forEach(function (p) { p.hidden = p.id !== 'tab-' + name; });
    document.dispatchEvent(new CustomEvent('cda:tab', { detail: name }));
  }
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      openTab(t.dataset.tab);
      try { history.replaceState(null, '', '#' + t.dataset.tab); } catch (e) {}
    });
  });
  var h = (location.hash || '').slice(1);
  if (h && document.getElementById('tab-' + h)) openTab(h);

  start();
})();
