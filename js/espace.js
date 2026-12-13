// Congo Digital Academy — espace étudiant
(function () {
  'use strict';

  var cfg = (window.CDA_CONFIG || {}).supabase || {};
  var $ = function (s) { return document.querySelector(s); };
  var loading = $('#loading');
  if (!window.supabase || !cfg.url || !cfg.anonKey) {
    loading.textContent = 'Le service est momentanément indisponible. Réessayez plus tard.';
    return;
  }
  var db = window.supabase.createClient(cfg.url, cfg.anonKey);
  var user = null, formations = [], current = null, lecons = [];

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  // Texte échappé avec liens cliquables
  function texte(s) {
    return esc(s).replace(/https?:\/\/[^\s<]+/g, function (u) {
      return '<a href="' + u + '" target="_blank" rel="noopener">' + u + '</a>';
    });
  }
  function show(id) {
    ['#view-login', '#view-pw', '#view-none', '#view-cours'].forEach(function (v) { $(v).hidden = v !== id; });
    loading.hidden = true;
  }
  var tt;
  function toast(m) { var t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 2500); }

  // Vidéo : YouTube et Vimeo intégrées, sinon simple lien
  function embed(url) {
    var m = String(url || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    if (m) return 'https://www.youtube-nocookie.com/embed/' + m[1];
    m = String(url || '').match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (m) return 'https://player.vimeo.com/video/' + m[1];
    return null;
  }

  // Progression (gardée dans ce navigateur)
  function doneKey() { return 'cda-done-' + (user ? user.id : ''); }
  function getDone() { try { return JSON.parse(localStorage.getItem(doneKey()) || '{}'); } catch (e) { return {}; } }
  function setDone(id, v) { try { var d = getDone(); if (v) d[id] = 1; else delete d[id]; localStorage.setItem(doneKey(), JSON.stringify(d)); } catch (e) {} }

  // ---------- Démarrage ----------
  async function start() {
    var s = await db.auth.getSession();
    var session = s.data && s.data.session;
    if (!session) { show('#view-login'); return; }
    user = session.user;
    $('#who').textContent = user.email;
    $('#logout').hidden = false;
    $('#pw-open').hidden = false;

    var adm = await db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
    var isAdmin = !!(adm.data);
    var ins = await db.from('etudiants').select('formation_id').eq('user_id', user.id);
    var ids = (ins.data || []).map(function (r) { return r.formation_id; });

    var fq = db.from('formations').select('*').order('ordre');
    if (!isAdmin) {
      if (!ids.length) { show('#view-none'); return; }
      fq = fq.in('id', ids);
    }
    var fr = await fq;
    formations = fr.data || [];
    if (!formations.length) { show('#view-none'); return; }

    var sw = $('#c-switch');
    sw.innerHTML = formations.map(function (f) { return '<option value="' + esc(f.id) + '">' + esc(f.titre) + '</option>'; }).join('');
    $('#c-switch-wrap').hidden = formations.length < 2;
    var saved = null;
    try { saved = localStorage.getItem('cda-formation'); } catch (e) {}
    current = formations.some(function (f) { return f.id === saved; }) ? saved : formations[0].id;
    sw.value = current;
    show('#view-cours');
    loadCours();
  }

  $('#c-switch').addEventListener('change', function (e) {
    current = e.target.value;
    try { localStorage.setItem('cda-formation', current); } catch (ex) {}
    loadCours();
  });

  async function loadCours() {
    var f = formations.find(function (x) { return x.id === current; });
    $('#c-tag').textContent = f.tag || '';
    $('#c-titre').textContent = f.titre;
    $('#c-desc').textContent = f.description || '';
    $('#c-weeks').innerHTML = '<p class="muted">Chargement des cours…</p>';
    var res = await db.from('lecons').select('*').eq('formation_id', current).eq('publie', true)
      .order('semaine').order('ordre').order('created_at');
    lecons = res.data || [];
    render(f);
  }

  function render(f) {
    var semaines = f.semaines || [];
    var max = Math.max(semaines.length, lecons.reduce(function (m, l) { return Math.max(m, l.semaine); }, 0));
    var done = getDone();
    var html = '';
    for (var w = 1; w <= max; w++) {
      var list = lecons.filter(function (l) { return l.semaine === w; });
      html += '<section class="semaine"><h2><span>Semaine ' + w + '</span>' + (semaines[w - 1] ? ' — ' + esc(semaines[w - 1]) : '') + '</h2>';
      if (!list.length) html += '<p class="empty-week">Les cours de cette semaine seront bientôt disponibles.</p>';
      list.forEach(function (l) {
        var src = embed(l.video_url);
        html += '<details class="cours" data-id="' + esc(l.id) + '"><summary>' + esc(l.titre) +
          '<span class="done-dot">' + (done[l.id] ? '✓ Terminé' : '') + '</span></summary><div class="cours-body">' +
          (src ? '<div class="video"><iframe src="' + esc(src) + '" title="' + esc(l.titre) + '" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>'
               : (l.video_url ? '<p><a href="' + esc(l.video_url) + '" target="_blank" rel="noopener">Voir la vidéo</a></p>' : '')) +
          (l.contenu ? '<div class="texte">' + texte(l.contenu) + '</div>' : '') +
          '<div class="cours-actions">' +
          (l.fichier_path ? '<button type="button" class="btn btn-primary btn-sm" data-act="dl">Télécharger ' + esc(l.fichier_nom || 'le fichier') + '</button>' : '') +
          '<label class="check-inline"><input type="checkbox" data-act="done"' + (done[l.id] ? ' checked' : '') + '> J\'ai terminé ce cours</label>' +
          '</div></div></details>';
      });
      html += '</section>';
    }
    if (!max) html = '<p class="empty-week">Les cours seront bientôt disponibles.</p>';
    $('#c-weeks').innerHTML = html;
    var pj = $('#c-projet');
    pj.hidden = !f.projet;
    pj.innerHTML = f.projet ? '<strong>Projet final</strong> — ' + esc(f.projet) : '';
    progress();
  }

  function progress() {
    var done = getDone();
    var n = lecons.filter(function (l) { return done[l.id]; }).length;
    var t = lecons.length;
    $('#c-bar').style.width = (t ? Math.round(n / t * 100) : 0) + '%';
    $('#c-prog').textContent = t ? n + ' / ' + t + ' cours terminés' : '';
  }

  $('#c-weeks').addEventListener('click', async function (e) {
    if (e.target.dataset.act !== 'dl') return;
    var l = lecons.find(function (x) { return x.id === e.target.closest('.cours').dataset.id; });
    e.target.disabled = true;
    var r = await db.storage.from('cours').createSignedUrl(l.fichier_path, 3600, { download: l.fichier_nom || true });
    e.target.disabled = false;
    if (r.error || !r.data) { toast('Téléchargement impossible pour le moment.'); return; }
    window.location.href = r.data.signedUrl;
  });
  $('#c-weeks').addEventListener('change', function (e) {
    if (e.target.dataset.act !== 'done') return;
    var card = e.target.closest('.cours');
    setDone(card.dataset.id, e.target.checked);
    card.querySelector('.done-dot').textContent = e.target.checked ? '✓ Terminé' : '';
    progress();
  });

  // ---------- Connexion ----------
  $('#login-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var fd = new FormData(e.target);
    var err = $('#login-error');
    err.textContent = '';
    var b = e.target.querySelector('button');
    b.disabled = true;
    var r = await db.auth.signInWithPassword({ email: String(fd.get('email')).trim(), password: String(fd.get('password')) });
    b.disabled = false;
    if (r.error) { err.textContent = 'E-mail ou mot de passe incorrect.'; return; }
    start();
  });
  $('#logout').addEventListener('click', async function () { await db.auth.signOut(); location.reload(); });

  // ---------- Mot de passe ----------
  $('#pw-open').addEventListener('click', function () { show('#view-pw'); });
  $('#pw-cancel').addEventListener('click', function () { start(); });
  $('#pw-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var fd = new FormData(e.target);
    var err = $('#pw-error');
    err.textContent = '';
    var p1 = String(fd.get('p1')), p2 = String(fd.get('p2'));
    if (p1.length < 8) { err.textContent = '8 caractères minimum.'; return; }
    if (p1 !== p2) { err.textContent = 'Les deux mots de passe ne sont pas identiques.'; return; }
    var r = await db.auth.updateUser({ password: p1 });
    if (r.error) { err.textContent = 'Modification impossible : ' + r.error.message; return; }
    e.target.reset();
    toast('Mot de passe modifié');
    start();
  });

  start();
})();
