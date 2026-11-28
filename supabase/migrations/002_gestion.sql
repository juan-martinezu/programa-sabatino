-- Invitaciones, administración de miembros y guardado atómico de
-- plantillas y cantos. Ejecutar después de 001_schema.sql.

create table public.invitations (
  church_id uuid not null references public.churches on delete cascade,
  email text not null check (email = lower(trim(email)) and email like '%_@_%'),
  role text not null check (role in ('admin', 'editor')),
  created_at timestamptz not null default now(),
  primary key (church_id, email)
);
create index on public.invitations (email);

alter table public.invitations enable row level security;
revoke all on public.invitations from anon, authenticated;
grant select, insert, update, delete on public.invitations to authenticated;
create policy manage on public.invitations for all to authenticated
  using (public.is_admin(church_id)) with check (public.is_admin(church_id));

-- Convierte en membresías las invitaciones al correo (confirmado) de quien llama.
create function public.accept_invitations() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  mail text;
  accepted integer;
begin
  select lower(u.email) into mail from auth.users u
  where u.id = auth.uid() and u.email_confirmed_at is not null;
  if mail is null then
    return 0;
  end if;
  insert into public.members (church_id, user_id, role)
    select i.church_id, auth.uid(), i.role from public.invitations i where i.email = mail
    on conflict do nothing;
  delete from public.invitations i where i.email = mail;
  get diagnostics accepted = row_count;
  return accepted;
end
$$;

-- Miembros con su correo; solo para administradores.
create function public.list_members(church uuid)
returns table (user_id uuid, email text, role text)
language sql stable security definer set search_path = '' as $$
  select m.user_id, u.email::text, m.role
  from public.members m join auth.users u on u.id = m.user_id
  where m.church_id = church and public.is_admin(church)
  order by u.email
$$;

create function public.protect_last_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') then
    -- bloquea la iglesia para que dos cambios simultáneos no la dejen sin admin;
    -- si no existe, se está borrando entera
    perform 1 from public.churches c where c.id = old.church_id for update;
    if found and not exists (
      select 1 from public.members m
      where m.church_id = old.church_id and m.role = 'admin' and m.user_id <> old.user_id
    ) then
      raise exception 'La iglesia debe tener al menos un administrador';
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end
$$;

create trigger protect_last_admin before update or delete on public.members
  for each row execute function public.protect_last_admin();

-- security invoker: las políticas RLS siguen aplicando (solo administradores).
create function public.save_template(
  template uuid, church uuid, template_name text, template_title text, parts jsonb
) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.templates (id, church_id, name, title)
    values (template, church, template_name, template_title)
    on conflict (id) do update set name = excluded.name, title = excluded.title;

  if exists (
    select 1 from jsonb_array_elements(parts) p
    where p ->> 'categoryKey' is not null and not exists (
      select 1 from public.categories c
      where c.church_id = church and c.key = p ->> 'categoryKey'
    )
  ) then
    raise exception 'Categoría desconocida';
  end if;

  delete from public.template_parts tp where tp.template_id = template;
  insert into public.template_parts
    (church_id, template_id, position, heading, category_id, song_count, show_leader, fixed_lines)
  select
    church, template, p.ordinality - 1, p.value ->> 'heading', c.id,
    (p.value ->> 'songCount')::integer, (p.value ->> 'showLeader')::boolean,
    array(select jsonb_array_elements_text(p.value -> 'fixedLines'))
  from jsonb_array_elements(parts) with ordinality p
  left join public.categories c
    on c.church_id = church and c.key = p.value ->> 'categoryKey';
end
$$;

create function public.save_song(
  song uuid, church uuid, song_section text, song_number integer, song_title text,
  category_keys text[]
) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.songs (id, church_id, section, number, title)
    values (song, church, song_section, song_number, song_title)
    on conflict (id) do update
      set section = excluded.section, number = excluded.number, title = excluded.title;

  delete from public.song_categories sc where sc.song_id = song;
  insert into public.song_categories (church_id, song_id, category_id)
    select church, song, c.id from public.categories c
    where c.church_id = church and c.key = any (category_keys);
end
$$;

revoke execute on function public.accept_invitations() from public, anon;
revoke execute on function public.list_members(uuid) from public, anon;
revoke execute on function public.protect_last_admin() from public, anon, authenticated;
revoke execute on function public.save_template(uuid, uuid, text, text, jsonb) from public, anon;
revoke execute on function public.save_song(uuid, uuid, text, integer, text, text[]) from public, anon;
grant execute on function public.accept_invitations() to authenticated;
grant execute on function public.list_members(uuid) to authenticated;
grant execute on function public.save_template(uuid, uuid, text, text, jsonb) to authenticated;
grant execute on function public.save_song(uuid, uuid, text, integer, text, text[]) to authenticated;
