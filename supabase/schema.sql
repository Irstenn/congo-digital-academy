-- Congo Digital Academy — base de données Supabase
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».
-- Peut être relancé sans danger (il ne supprime aucune donnée).

-- 1. Les administrateurs (vous) -------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 2. Les inscriptions -----------------------------------------------------
create table if not exists public.inscriptions (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  prenom        text not null check (char_length(prenom) between 1 and 80),
  nom           text not null check (char_length(nom) between 1 and 80),
  email         text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  whatsapp      text check (char_length(whatsapp) <= 40),
  ville         text check (char_length(ville) <= 80),
  age           int  check (age between 10 and 99),
  parcours      text not null check (char_length(parcours) <= 80),
  situation     text check (char_length(situation) <= 80),
  motivation    text check (char_length(motivation) <= 2000),
  consentement  boolean not null check (consentement),
  statut        text not null default 'en_attente'
                check (statut in ('en_attente', 'acceptee', 'refusee', 'liste_attente')),
  notes_admin   text
);

-- 3. Les opportunités (stages, missions…) --------------------------------
create table if not exists public.opportunites (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  titre       text not null check (char_length(titre) between 1 and 150),
  texte       text check (char_length(texte) <= 2000),
  lien        text check (char_length(lien) <= 500),
  publie      boolean not null default true
);

-- 4. Sécurité : personne n'a accès à rien par défaut ----------------------
alter table public.admins       enable row level security;
alter table public.inscriptions enable row level security;
alter table public.opportunites enable row level security;

grant execute on function public.is_admin() to anon, authenticated;

-- Admins : chacun ne voit que sa propre ligne (pour savoir s'il est admin)
grant select on public.admins to authenticated;
drop policy if exists "admins_lire_soi" on public.admins;
create policy "admins_lire_soi" on public.admins
  for select to authenticated using (user_id = auth.uid());

-- Inscriptions : un visiteur peut seulement ENVOYER une candidature.
-- Seuls les admins peuvent les lire, les modifier ou les supprimer.
grant insert on public.inscriptions to anon, authenticated;
grant select, update, delete on public.inscriptions to authenticated;

drop policy if exists "inscriptions_envoyer" on public.inscriptions;
create policy "inscriptions_envoyer" on public.inscriptions
  for insert to anon, authenticated
  with check (statut = 'en_attente' and notes_admin is null);

drop policy if exists "inscriptions_admin_lire" on public.inscriptions;
create policy "inscriptions_admin_lire" on public.inscriptions
  for select to authenticated using (public.is_admin());

drop policy if exists "inscriptions_admin_modifier" on public.inscriptions;
create policy "inscriptions_admin_modifier" on public.inscriptions
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "inscriptions_admin_supprimer" on public.inscriptions;
create policy "inscriptions_admin_supprimer" on public.inscriptions
  for delete to authenticated using (public.is_admin());

-- Opportunités : tout le monde lit celles qui sont publiées ; seuls les admins écrivent.
grant select on public.opportunites to anon, authenticated;
grant insert, update, delete on public.opportunites to authenticated;

drop policy if exists "opportunites_lire" on public.opportunites;
create policy "opportunites_lire" on public.opportunites
  for select to anon, authenticated using (publie or public.is_admin());

drop policy if exists "opportunites_admin_ajouter" on public.opportunites;
create policy "opportunites_admin_ajouter" on public.opportunites
  for insert to authenticated with check (public.is_admin());

drop policy if exists "opportunites_admin_modifier" on public.opportunites;
create policy "opportunites_admin_modifier" on public.opportunites
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "opportunites_admin_supprimer" on public.opportunites;
create policy "opportunites_admin_supprimer" on public.opportunites
  for delete to authenticated using (public.is_admin());
