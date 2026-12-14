// Congo Digital Academy — administration : formations, cours et étudiants
(function () {
  'use strict';

  var A, db, esc, toast;
  var $ = function (s) { return document.querySelector(s); };
  var SITE = location.origin.indexOf('http') === 0 ? location.origin : 'https://congodigitalacademy.com';
  var formations = [];
  var current = null;      // id de la formation ouverte
  var lecons = [];
  var editLecon = null;    // leçon en cours de modification (ou {} pour une nouvelle)
  var etudiants = [];
  var ready = false;

  document.addEventListener('cda:admin-ready', function () {
    A = window.CDA_ADMIN; db = A.db; esc = A.esc; toast = A.toast;
    ready = true;
    loadFormations();
    loadEtudiants();
  });
  document.addEventListener('cda:tab', function (e) {
    if (!ready) return;
    if (e.detail === 'formations') loadFormations();
    if (e.detail === 'etudiants') loadEtudiants();
  });

  function slug(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  }
  function lignes(t) { return String(t || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }

  // ================= Formations =================
  async function loadFormations() {
    var res = await db.from('formations').select('*').order('ordre').order('titre');
    if (res.error) {
      $('#f-setup').hidden = false;
      $('#f-list').innerHTML = '';
      return;
    }
    $('#f-setup').hidden = true;
    formations = res.data || [];
    renderFormationList();
    fillFormationSelect();
    if (current && formations.some(function (f) { return f.id === current; })) renderDetail();
  }

  function renderFormationList() {
    $('#f-list').innerHTML = formations.length ? formations.map(function (f) {
      return '<button type="button" class="f-item" data-id="' + esc(f.id) + '" aria-current="' + (f.id === current) + '">' +
        esc(f.titre) + (f.publie ? '' : ' <span class="badge liste_attente">Masquée</span>') +
        '<small>' + esc(f.tag || '') + '</small></button>';
    }).join('') : '<p class="muted small">Aucune formation. Cliquez sur « Nouvelle formation ».</p>';
  }

  function fillFormationSelect() {
    var sel = $('#e-formation');
    if (!sel) return;
    var cur = sel.value;
    sel.innerHTML = formations.map(function (f) { return '<option value="' + esc(f.id) + '">' + esc(f.titre) + '</option>'; }).join('');
    if (cur) sel.value = cur;
  }

  $('#f-list').addEventListener('click', function (e) {
    var b = e.target.closest('.f-item');
    if (!b) return;
    current = b.dataset.id;
    editLecon = null;
    renderFormationList();
    renderDetail();
  });

  $('#f-new').addEventListener('click', function () {
    current = '__new__';
    editLecon = null;
    renderFormationList();
    renderDetail();
  });

  function formationForm(f) {
    var isNew = !f.id;
    return '<form id="ff" class="grid2">' +
      '<label class="full">Titre<input name="titre" required maxlength="120" value="' + esc(f.titre || '') + '"></label>' +
      '<label>Étiquette<input name="tag" maxlength="120" placeholder="Parcours 4" value="' + esc(f.tag || '') + '"></label>' +
      '<label>Outils<input name="outils" maxlength="300" placeholder="Python, Excel…" value="' + esc(f.outils || '') + '"></label>' +
      '<label class="full">Description<textarea name="description" rows="3" maxlength="2000">' + esc(f.description || '') + '</textarea></label>' +
      '<label class="full">Programme — une semaine par ligne<textarea name="semaines" rows="4">' + esc((f.semaines || []).join('\n')) + '</textarea></label>' +
      '<label class="full">Projet final<textarea name="projet" rows="2" maxlength="1000">' + esc(f.projet || '') + '</textarea></label>' +
      '<label>Ordre d\'affichage<input name="ordre" type="number" min="0" max="999" value="' + esc(f.ordre == null ? formations.length + 1 : f.ordre) + '"></label>' +
      '<label class="check-inline"><input type="checkbox" name="publie"' + (f.publie === false ? '' : ' checked') + '> Visible sur le site</label>' +
      '<p class="form-error full" id="ff-error" role="alert"></p>' +
      '<div class="row-actions full"><button type="submit" class="btn btn-primary btn-sm">' + (isNew ? 'Créer la formation' : 'Enregistrer la fiche') + '</button>' +
      (isNew ? '' : '<button type="button" class="link-danger" id="ff-del">Supprimer la formation</button>') + '</div>' +
      '</form>';
  }

  function renderDetail() {
    var box = $('#f-detail');
    if (current === '__new__') {
      box.innerHTML = '<h2>Nouvelle formation</h2>' + formationForm({});
      bindFormationForm(null);
      return;
    }
    var f = formations.find(function (x) { return x.id === current; });
    if (!f) { box.innerHTML = '<p class="muted">Choisissez une formation.</p>'; return; }
    box.innerHTML = '<h2>' + esc(f.titre) + '</h2>' + formationForm(f) +
      '<h3>Cours de la formation</h3>' +
      '<div id="l-list"><p class="muted small">Chargement des cours…</p></div>' +
      '<div class="row-actions"><button type="button" class="btn btn-ghost btn-sm" id="l-new">Ajouter un cours</button></div>' +
      '<div id="l-edit"></div>';
    bindFormationForm(f);
    $('#l-new').addEventListener('click', function () { editLecon = {}; renderLeconForm(); });
    loadLecons();
  }

  function bindFormationForm(f) {
    $('#ff').addEventListener('submit', async function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var err = $('#ff-error');
      err.textContent = '';
      var row = {
        titre: String(fd.get('titre') || '').trim(),
        tag: String(fd.get('tag') || '').trim() || null,
        outils: String(fd.get('outils') || '').trim() || null,
        description: String(fd.get('description') || '').trim() || null,
        semaines: lignes(fd.get('semaines')),
        projet: String(fd.get('projet') || '').trim() || null,
        ordre: Number(fd.get('ordre') || 0),
        publie: fd.get('publie') === 'on'
      };
      var res;
      if (!f) {
        row.id = slug(row.titre);
        if (row.id.length < 2) { err.textContent = 'Titre trop court.'; return; }
        if (formations.some(function (x) { return x.id === row.id; })) { err.textContent = 'Une formation porte déjà ce nom.'; return; }
        res = await db.from('formations').insert(row);
      } else {
        res = await db.from('formations').update(row).eq('id', f.id);
      }
      if (res.error) { err.textContent = 'Erreur : ' + res.error.message; return; }
      if (!f) current = row.id;
      toast(f ? 'Fiche enregistrée' : 'Formation créée');
      loadFormations();
    });
    var del = $('#ff-del');
    if (del) del.addEventListener('click', async function () {
      if (!window.confirm('Supprimer « ' + f.titre + ' » ? Ses cours et les inscriptions des étudiants à cette formation seront aussi supprimés.')) return;
      var files = lecons.filter(function (l) { return l.fichier_path; }).map(function (l) { return l.fichier_path; });
      if (files.length) await db.storage.from('cours').remove(files);
      var res = await db.from('formations').delete().eq('id', f.id);
      if (res.error) { toast('Erreur : ' + res.error.message); return; }
      current = null;
      $('#f-detail').innerHTML = '<p class="muted">Formation supprimée.</p>';
      toast('Formation supprimée');
      loadFormations();
    });
  }

  // ================= Leçons =================
  async function loadLecons() {
    var res = await db.from('lecons').select('*').eq('formation_id', current).order('semaine').order('ordre').order('created_at');
    if (res.error) { $('#l-list').innerHTML = '<p class="form-error">' + esc(res.error.message) + '</p>'; return; }
    lecons = res.data || [];
    renderLecons();
  }

  function renderLecons() {
    var f = formations.find(function (x) { return x.id === current; }) || { semaines: [] };
    if (!lecons.length) { $('#l-list').innerHTML = '<p class="muted small">Aucun cours pour l\'instant.</p>'; return; }
    var html = '', last = null;
    lecons.forEach(function (l) {
      if (l.semaine !== last) {
        last = l.semaine;
        var t = (f.semaines || [])[l.semaine - 1];
        html += '<p class="week-title">Semaine ' + esc(l.semaine) + (t ? ' — ' + esc(t) : '') + '</p>';
      }
      html += '<div class="lecon" data-id="' + esc(l.id) + '"><div><strong>' + esc(l.titre) + '</strong>' +
        (l.publie ? '' : ' <span class="badge liste_attente">Brouillon</span>') +
        '<div class="muted small">' + [l.video_url ? 'Vidéo' : '', l.fichier_nom ? 'Fichier : ' + esc(l.fichier_nom) : '', l.contenu ? 'Texte' : ''].filter(Boolean).join(' · ') + '</div></div>' +
        '<div class="row-actions" style="margin:0"><button type="button" class="btn btn-ghost btn-sm" data-act="edit">Modifier</button>' +
        '<button type="button" class="link-danger" data-act="del">Supprimer</button></div></div>';
    });
    $('#l-list').innerHTML = html;
    $('#l-list').onclick = async function (e) {
      var act = e.target.dataset.act;
      if (!act) return;
      var l = lecons.find(function (x) { return x.id === e.target.closest('.lecon').dataset.id; });
      if (act === 'edit') { editLecon = l; renderLeconForm(); return; }
      if (act === 'del') {
        if (!window.confirm('Supprimer le cours « ' + l.titre + ' » ?')) return;
        if (l.fichier_path) await db.storage.from('cours').remove([l.fichier_path]);
        var r = await db.from('lecons').delete().eq('id', l.id);
        if (r.error) { toast('Erreur : ' + r.error.message); return; }
        toast('Cours supprimé');
        loadLecons();
      }
    };
  }

  function renderLeconForm() {
    var l = editLecon || {};
    var f = formations.find(function (x) { return x.id === current; }) || { semaines: [] };
    var nb = Math.max((f.semaines || []).length, l.semaine || 1, 1);
    var opts = '';
    for (var i = 1; i <= nb + 1; i++) {
      var t = (f.semaines || [])[i - 1];
      opts += '<option value="' + i + '"' + ((l.semaine || 1) === i ? ' selected' : '') + '>Semaine ' + i + (t ? ' — ' + esc(t) : '') + '</option>';
    }
    $('#l-edit').innerHTML = '<div class="panel" style="margin-top:12px"><h3 style="margin-top:0">' + (l.id ? 'Modifier le cours' : 'Nouveau cours') + '</h3>' +
      '<form id="lf" class="grid2">' +
      '<label class="full">Titre du cours<input name="titre" required maxlength="200" value="' + esc(l.titre || '') + '"></label>' +
      '<label>Semaine<select name="semaine">' + opts + '</select></label>' +
      '<label>Ordre dans la semaine<input name="ordre" type="number" min="0" max="99" value="' + esc(l.ordre || 0) + '"></label>' +
      '<label class="full">Lien vidéo (YouTube non répertoriée, Vimeo…)<input name="video_url" type="url" maxlength="500" placeholder="https://www.youtube.com/watch?v=…" value="' + esc(l.video_url || '') + '"></label>' +
      '<label class="full">Texte du cours, consignes, exercices<textarea name="contenu" rows="6" maxlength="20000">' + esc(l.contenu || '') + '</textarea></label>' +
      '<label class="full">Fichier (PDF, Excel, notebook… 50 Mo max)' + (l.fichier_nom ? ' — actuel : ' + esc(l.fichier_nom) : '') + '<input name="fichier" type="file"></label>' +
      (l.fichier_path ? '<label class="check-inline full"><input type="checkbox" name="retirer"> Retirer le fichier actuel</label>' : '') +
      '<label class="check-inline full"><input type="checkbox" name="publie"' + (l.publie === false ? '' : ' checked') + '> Visible par les étudiants</label>' +
      '<p class="form-error full" id="lf-error" role="alert"></p>' +
      '<div class="row-actions full"><button type="submit" class="btn btn-primary btn-sm">Enregistrer le cours</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="lf-cancel">Annuler</button></div>' +
      '</form></div>';
    $('#lf-cancel').addEventListener('click', function () { editLecon = null; $('#l-edit').innerHTML = ''; });
    $('#lf').addEventListener('submit', saveLecon);
    $('#lf').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function saveLecon(e) {
    e.preventDefault();
    var form = e.target;
    var fd = new FormData(form);
    var err = $('#lf-error');
    err.textContent = '';
    var l = editLecon || {};
    var video = String(fd.get('video_url') || '').trim();
    if (video && !/^https?:\/\//.test(video)) { err.textContent = 'Le lien vidéo doit commencer par https://'; return; }
    var row = {
      formation_id: current,
      titre: String(fd.get('titre') || '').trim(),
      semaine: Number(fd.get('semaine') || 1),
      ordre: Number(fd.get('ordre') || 0),
      video_url: video || null,
      contenu: String(fd.get('contenu') || '').trim() || null,
      publie: fd.get('publie') === 'on'
    };
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      var file = fd.get('fichier');
      var oldPath = l.fichier_path || null;
      if (file && file.size) {
        if (file.size > 50 * 1024 * 1024) throw new Error('Fichier trop lourd (50 Mo maximum).');
        btn.textContent = 'Envoi du fichier…';
        var clean = file.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-');
        var path = current + '/' + Date.now() + '-' + clean;
        var up = await db.storage.from('cours').upload(path, file, { upsert: false, contentType: file.type || undefined });
        if (up.error) throw new Error('Envoi du fichier impossible : ' + up.error.message);
        row.fichier_path = path;
        row.fichier_nom = file.name.slice(0, 200);
      } else if (fd.get('retirer') === 'on') {
        row.fichier_path = null;
        row.fichier_nom = null;
      }
      var res = l.id ? await db.from('lecons').update(row).eq('id', l.id) : await db.from('lecons').insert(row);
      if (res.error) throw new Error(res.error.message);
      if (oldPath && row.fichier_path !== undefined && row.fichier_path !== oldPath) {
        await db.storage.from('cours').remove([oldPath]);
      }
      editLecon = null;
      $('#l-edit').innerHTML = '';
      toast('Cours enregistré');
      loadLecons();
    } catch (ex) {
      err.textContent = ex.message || String(ex);
      btn.disabled = false;
      btn.textContent = 'Enregistrer le cours';
    }
  }

  // ================= Étudiants =================
  async function loadEtudiants() {
    var res = await db.from('etudiants').select('*').order('created_at', { ascending: false });
    if (res.error) { $('#e-list').innerHTML = '<p class="muted small">Exécutez d\'abord <code>supabase/espace.sql</code> dans Supabase.</p>'; return; }
    etudiants = res.data || [];
    renderEtudiants();
    document.dispatchEvent(new CustomEvent('cda:etudiants'));
  }

  // ---------- Accès depuis une candidature acceptée ----------
  window.CDA_ETUDIANTS = {
    // formations auxquelles cet e-mail a déjà accès (titres)
    acces: function (email) {
      var e = String(email || '').toLowerCase();
      return etudiants.filter(function (r) { return String(r.email || '').toLowerCase() === e; }).map(function (r) {
        var f = formations.find(function (x) { return x.id === r.formation_id; });
        return f ? f.titre : r.formation_id;
      });
    },
    donnerAcces: async function (c) {
      var f = formations.find(function (x) { return x.titre === c.parcours; });
      if (!f) throw new Error('Aucune formation « ' + c.parcours + ' » dans Formations & cours. Créez-la ou donnez l\'accès depuis l\'onglet Étudiants.');
      var data = await callFn({ action: 'ajouter', prenom: c.prenom, nom: c.nom, email: c.email, formation_id: f.id });
      // E-mail non parti : on garde les identifiants affichés dans l'onglet Étudiants
      if (data.mot_de_passe && !data.email_envoye) showCredentials(c.prenom, c.email, data.mot_de_passe, true, false, c.whatsapp);
      await loadEtudiants();
      var texte = data.mot_de_passe ? messageAcces(c.prenom, c.email, data.mot_de_passe, true) : '';
      return { data: data, formation: f.titre, whatsapp: texte ? lienWhatsApp(c.whatsapp, texte) : '' };
    }
  };

  function renderEtudiants() {
    var q = ($('#e-search').value || '').trim().toLowerCase();
    var byUser = {};
    etudiants.forEach(function (r) {
      var u = byUser[r.user_id] || (byUser[r.user_id] = { user_id: r.user_id, prenom: r.prenom, nom: r.nom, email: r.email, formations: [] });
      u.formations.push(r.formation_id);
    });
    var users = Object.values(byUser).filter(function (u) {
      return !q || [u.prenom, u.nom, u.email].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    var titre = function (id) { var f = formations.find(function (x) { return x.id === id; }); return f ? f.titre : id; };
    $('#e-list').innerHTML = users.length ? users.map(function (u) {
      return '<article class="item" data-user="' + esc(u.user_id) + '"><div>' +
        '<h3>' + esc(u.prenom || '') + ' ' + esc(u.nom || '') + '</h3>' +
        '<div class="meta"><span><a href="mailto:' + esc(u.email) + '">' + esc(u.email) + '</a></span></div>' +
        '<div class="meta">' + u.formations.map(function (fid) {
          return '<span class="badge acceptee">' + esc(titre(fid)) + ' <button type="button" class="link-danger" style="min-height:0;padding:0 0 0 6px" data-act="retirer" data-f="' + esc(fid) + '" aria-label="Retirer de ' + esc(titre(fid)) + '">×</button></span>';
        }).join(' ') + '</div></div>' +
        '<div class="side"><button type="button" class="btn btn-ghost btn-sm" data-act="reset">Nouveau mot de passe</button></div>' +
        '</article>';
    }).join('') : '<p class="muted small">Aucun étudiant pour le moment.</p>';
  }
  $('#e-search').addEventListener('input', function () { renderEtudiants(); });

  function messageAcces(prenom, email, password, isNew) {
    return 'Bonjour ' + prenom + ',\n\n' +
      (isNew ? 'Ton accès à l\'espace étudiant de Congo Digital Academy est prêt.' : 'Voici ton nouveau mot de passe pour l\'espace étudiant de Congo Digital Academy.') + '\n\n' +
      'Adresse : ' + SITE + '/espace\nE-mail : ' + email + '\nMot de passe provisoire : ' + password + '\n\n' +
      'Pense à choisir ton propre mot de passe dès ta première connexion (bouton « Changer mon mot de passe »).';
  }
  function lienWhatsApp(numero, texte) {
    var n = String(numero || '').trim();
    if (!n) return '';
    var digits = n.replace(/[^0-9]/g, '');
    if (n.indexOf('00') === 0) digits = digits.slice(2);
    if (!(n.charAt(0) === '+' || n.indexOf('00') === 0) || digits.length < 8) return '';
    return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(texte);
  }

  function showCredentials(prenom, email, password, isNew, emailEnvoye, whatsapp) {
    var msg = messageAcces(prenom, email, password, isNew);
    var wa = lienWhatsApp(whatsapp, msg);
    var box = $('#e-result');
    box.hidden = false;
    box.innerHTML = (emailEnvoye
        ? '<strong>✓ E-mail envoyé automatiquement à ' + esc(email) + '</strong> avec ses identifiants. '
        : '<strong>' + (isNew ? 'Compte créé.' : 'Mot de passe réinitialisé.') + '</strong> ⚠️ L\'e-mail n\'a pas pu être envoyé : transmettez le message ci-dessous. ') +
      'Mot de passe provisoire : <code>' + esc(password) + '</code>' +
      '<p class="small">Si besoin, vous pouvez aussi lui envoyer ce message par WhatsApp (modifiable) :</p>' +
      '<textarea id="e-msg" rows="8">' + esc(msg) + '</textarea>' +
      '<div class="row-actions"><button type="button" class="btn btn-primary btn-sm" id="e-copy">Copier le message</button>' +
      (wa ? '<a class="btn btn-ghost btn-sm" id="e-wa" target="_blank" rel="noopener" href="' + esc(wa) + '">Envoyer par WhatsApp</a>' : '') +
      '<button type="button" class="btn btn-ghost btn-sm" id="e-close">Fermer</button></div>';
    $('#e-copy').addEventListener('click', function () {
      var t = $('#e-msg');
      t.select();
      (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).then(function () { toast('Message copié'); }, function () {
        try { document.execCommand('copy'); toast('Message copié'); } catch (e) { toast('Sélectionnez le texte et copiez-le'); }
      });
    });
    var waBtn = $('#e-wa');
    if (waBtn) $('#e-msg').addEventListener('input', function () { waBtn.href = lienWhatsApp(whatsapp, $('#e-msg').value); });
    $('#e-close').addEventListener('click', function () { box.hidden = true; box.innerHTML = ''; });
  }

  async function callFn(body) {
    var res = await db.functions.invoke('gerer-etudiant', { body: body });
    if (res.error) {
      var detail = '';
      try { detail = (await res.error.context.json()).error || ''; } catch (e) {}
      throw new Error(detail || 'La fonction « gerer-etudiant » ne répond pas. Est-elle déployée (Verify JWT désactivé) ?');
    }
    return res.data;
  }

  $('#e-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var fd = new FormData(e.target);
    var err = $('#e-error');
    err.textContent = '';
    var body = {
      action: 'ajouter',
      prenom: String(fd.get('prenom') || '').trim(),
      nom: String(fd.get('nom') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      formation_id: String(fd.get('formation_id') || '')
    };
    if (!body.formation_id) { err.textContent = 'Créez d\'abord une formation.'; return; }
    var btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      var data = await callFn(body);
      e.target.reset();
      fillFormationSelect();
      if (data.mot_de_passe) showCredentials(body.prenom, body.email, data.mot_de_passe, true, data.email_envoye, '');
      else { $('#e-result').hidden = true; toast('Compte existant : formation ajoutée' + (data.email_envoye ? ' (e-mail envoyé)' : '')); }
      loadEtudiants();
    } catch (ex) {
      err.textContent = ex.message;
    }
    btn.disabled = false;
  });

  $('#e-list').addEventListener('click', async function (e) {
    var act = e.target.dataset.act;
    if (!act) return;
    var card = e.target.closest('.item');
    var uid = card.dataset.user;
    var u = etudiants.find(function (r) { return r.user_id === uid; }) || {};
    if (act === 'retirer') {
      if (!window.confirm('Retirer ' + (u.prenom || 'cet étudiant') + ' de cette formation ?')) return;
      var r = await db.from('etudiants').delete().eq('user_id', uid).eq('formation_id', e.target.dataset.f);
      if (r.error) { toast('Erreur : ' + r.error.message); return; }
      toast('Accès retiré');
      loadEtudiants();
    }
    if (act === 'reset') {
      if (!window.confirm('Générer un nouveau mot de passe pour ' + (u.prenom || 'cet étudiant') + ' ? L\'ancien ne fonctionnera plus.')) return;
      try {
        var data = await callFn({ action: 'reinitialiser', user_id: uid });
        showCredentials(u.prenom || '', u.email || '', data.mot_de_passe, false, data.email_envoye, '');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (ex) { toast(ex.message); }
    }
  });
})();
