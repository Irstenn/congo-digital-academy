-- Congo Digital Academy — table des messages (formulaire « Nous écrire »)
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».

create table if not exists public.messages (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  nom           text not null check (char_length(nom) between 1 and 120),
  email         text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  organisation  text check (char_length(organisation) <= 150),
  objet         text check (char_length(objet) <= 80),
  message       text not null check (char_length(message) between 1 and 3000),
  traite        boolean not null default false
);

alter table public.messages enable row level security;

-- Un visiteur peut seulement ENVOYER un message ; seuls les admins lisent, modifient, suppriment.
grant insert on public.messages to anon, authenticated;
grant select, update, delete on public.messages to authenticated;

drop policy if exists "messages_envoyer" on public.messages;
create policy "messages_envoyer" on public.messages
  for insert to anon, authenticated with check (traite = false);

drop policy if exists "messages_admin_lire" on public.messages;
create policy "messages_admin_lire" on public.messages
  for select to authenticated using (public.is_admin());

drop policy if exists "messages_admin_modifier" on public.messages;
create policy "messages_admin_modifier" on public.messages
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "messages_admin_supprimer" on public.messages;
create policy "messages_admin_supprimer" on public.messages
  for delete to authenticated using (public.is_admin());
