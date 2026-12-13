-- Congo Digital Academy — espace étudiant (formations, cours, étudiants, fichiers)
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».
-- Peut être relancé sans danger : il ne supprime aucune donnée.

-- 1. Formations (catalogue affiché sur le site) ---------------------------
create table if not exists public.formations (
  id           text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  created_at   timestamptz not null default now(),
  titre        text not null check (char_length(titre) between 1 and 120),
  tag          text check (char_length(tag) <= 120),
  outils       text check (char_length(outils) <= 300),
  description  text check (char_length(description) <= 2000),
  semaines     jsonb not null default '[]'::jsonb,
  projet       text check (char_length(projet) <= 1000),
  ordre        int not null default 0,
  publie       boolean not null default true
);

-- 2. Étudiants inscrits (un compte peut suivre plusieurs formations) ------
create table if not exists public.etudiants (
  user_id       uuid not null references auth.users (id) on delete cascade,
  formation_id  text not null references public.formations (id) on delete cascade,
  prenom        text check (char_length(prenom) <= 80),
  nom           text check (char_length(nom) <= 80),
  email         text check (char_length(email) <= 200),
  created_at    timestamptz not null default now(),
  primary key (user_id, formation_id)
);

-- 3. Leçons (contenu des cours) ------------------------------------------
create table if not exists public.lecons (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  formation_id  text not null references public.formations (id) on delete cascade,
  semaine       int not null default 1 check (semaine between 1 and 52),
  ordre         int not null default 0,
  titre         text not null check (char_length(titre) between 1 and 200),
  contenu       text check (char_length(contenu) <= 20000),
  video_url     text check (char_length(video_url) <= 500),
  fichier_path  text check (char_length(fichier_path) <= 500),
  fichier_nom   text check (char_length(fichier_nom) <= 200),
  publie        boolean not null default true
);
create index if not exists lecons_formation_idx on public.lecons (formation_id, semaine, ordre);

-- 4. L'utilisateur connecté suit-il cette formation ? ---------------------
create or replace function public.is_enrolled(f text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.etudiants where user_id = auth.uid() and formation_id = f);
$$;
grant execute on function public.is_enrolled(text) to authenticated;

-- 5. Sécurité --------------------------------------------------------------
alter table public.formations enable row level security;
alter table public.etudiants  enable row level security;
alter table public.lecons     enable row level security;

-- Formations : tout le monde lit celles qui sont publiées ; seuls les admins écrivent.
grant select on public.formations to anon, authenticated;
grant insert, update, delete on public.formations to authenticated;
drop policy if exists "formations_lire" on public.formations;
create policy "formations_lire" on public.formations
  for select to anon, authenticated using (publie or public.is_admin());
drop policy if exists "formations_admin_ecrire" on public.formations;
create policy "formations_admin_ecrire" on public.formations
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Étudiants : chacun voit ses propres inscriptions ; seuls les admins gèrent.
grant select, insert, update, delete on public.etudiants to authenticated;
drop policy if exists "etudiants_lire" on public.etudiants;
create policy "etudiants_lire" on public.etudiants
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "etudiants_admin_ecrire" on public.etudiants;
create policy "etudiants_admin_ecrire" on public.etudiants
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Leçons : visibles par les étudiants inscrits à la formation ; seuls les admins écrivent.
grant select, insert, update, delete on public.lecons to authenticated;
drop policy if exists "lecons_lire" on public.lecons;
create policy "lecons_lire" on public.lecons
  for select to authenticated
  using (public.is_admin() or (publie and public.is_enrolled(formation_id)));
drop policy if exists "lecons_admin_ecrire" on public.lecons;
create policy "lecons_admin_ecrire" on public.lecons
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- La fonction « gerer-etudiant » utilise le rôle service_role : il lui faut ces droits
-- (le projet n'accorde pas l'accès automatiquement aux nouvelles tables).
grant select on public.admins to service_role;
grant select on public.formations to service_role;
grant select, insert, update, delete on public.etudiants to service_role;

-- 6. Fichiers des cours (PDF…) : espace de stockage privé « cours » -------
-- Chemin des fichiers : <formation_id>/<nom du fichier>
insert into storage.buckets (id, name, public, file_size_limit)
values ('cours', 'cours', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "cours_lire" on storage.objects;
create policy "cours_lire" on storage.objects
  for select to authenticated
  using (bucket_id = 'cours' and (public.is_admin() or public.is_enrolled((storage.foldername(name))[1])));
drop policy if exists "cours_admin_ajouter" on storage.objects;
create policy "cours_admin_ajouter" on storage.objects
  for insert to authenticated with check (bucket_id = 'cours' and public.is_admin());
drop policy if exists "cours_admin_modifier" on storage.objects;
create policy "cours_admin_modifier" on storage.objects
  for update to authenticated using (bucket_id = 'cours' and public.is_admin());
drop policy if exists "cours_admin_supprimer" on storage.objects;
create policy "cours_admin_supprimer" on storage.objects
  for delete to authenticated using (bucket_id = 'cours' and public.is_admin());

-- 7. Les trois premières formations (reprises du site) --------------------
insert into public.formations (id, titre, tag, outils, description, semaines, projet, ordre) values
('data-science', 'Data Science', 'Parcours 1 · recommandé pour débuter', 'Python, pandas, Jupyter, matplotlib',
 'Découvrir l''analyse de données avec Python : lire un jeu de données, le nettoyer, l''explorer et en tirer des conclusions claires.',
 '["Découvrir la Data Science et Python","Nettoyer et analyser des données","Créer des graphiques et des visualisations","Réaliser un projet pratique"]',
 'analyser un jeu de données publiques sur l''agriculture ou l''économie du Congo et présenter les résultats dans un tableau de bord.', 1),
('business-intelligence', 'Business Intelligence', 'Parcours 2', 'Excel, Power BI',
 'Transformer les chiffres d''une activité en tableaux de bord lisibles pour aider à décider : ventes, stocks, budgets.',
 '["Excel pour l''analyse : formules et tableaux croisés","Préparer et relier des données","Construire un tableau de bord Power BI","Présenter des indicateurs à un décideur"]',
 'concevoir le tableau de bord d''une petite entreprise congolaise (commerce, pharmacie, transport).', 2),
('intelligence-artificielle', 'Intelligence artificielle', 'Parcours 3', 'IA générative, outils d''automatisation, Python',
 'Utiliser l''IA de façon professionnelle : rédiger, analyser, automatiser des tâches et créer un assistant simple.',
 '["Comprendre l''IA et ses limites","Bien utiliser l''IA générative au travail","Automatiser des tâches répétitives","Créer un petit assistant intelligent"]',
 'un assistant ou une automatisation qui répond à un besoin réel d''une association ou d''une entreprise locale.', 3)
on conflict (id) do nothing;
