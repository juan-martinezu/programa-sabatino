-- Esquema multi-iglesia. Cada fila pertenece a una iglesia y las políticas RLS
-- impiden ver o modificar datos de otra.

create table public.churches (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

create table public.members (
  church_id uuid not null references public.churches on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('admin', 'editor')),
  primary key (church_id, user_id)
);
create index on public.members (user_id);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches on delete cascade,
  key text not null,
  label text not null,
  unique (church_id, key),
  unique (id, church_id)
);

create table public.songs (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches on delete cascade,
  section text not null check (section in ('himnario', 'anexo', 'ac', 'otros')),
  number integer,
  title text not null,
  unique (id, church_id)
);
create index on public.songs (church_id, section, number);

-- church_id repetido + claves compuestas: no se pueden cruzar iglesias.
create table public.song_categories (
  church_id uuid not null references public.churches on delete cascade,
  song_id uuid not null,
  category_id uuid not null,
  primary key (song_id, category_id),
  foreign key (song_id, church_id) references public.songs (id, church_id) on delete cascade,
  foreign key (category_id, church_id) references public.categories (id, church_id) on delete cascade
);
create index on public.song_categories (church_id);

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches on delete cascade,
  name text not null,
  title text not null,
  unique (id, church_id)
);
create index on public.templates (church_id);

create table public.template_parts (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches on delete cascade,
  template_id uuid not null,
  position integer not null,
  heading text not null,
  category_id uuid,
  song_count integer not null default 0 check (song_count between 0 and 20),
  show_leader boolean not null default false,
  fixed_lines text[] not null default '{}',
  foreign key (template_id, church_id) references public.templates (id, church_id) on delete cascade,
  foreign key (category_id, church_id) references public.categories (id, church_id)
);
create index on public.template_parts (template_id, position);

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches on delete cascade,
  template_id uuid,
  service_date date not null,
  content jsonb not null,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  foreign key (template_id, church_id) references public.templates (id, church_id)
    on delete set null (template_id)
);
create index on public.programs (church_id, service_date desc);

-- security definer: consultar members desde sus propias políticas sin recursión.
create function public.is_member(church uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.church_id = church and m.user_id = auth.uid()
  )
$$;

create function public.is_admin(church uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.church_id = church and m.user_id = auth.uid() and m.role = 'admin'
  )
$$;

-- Única forma de crear una iglesia: quien la crea queda como administrador.
create function public.create_church(church_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  new_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Debe iniciar sesión';
  end if;
  insert into public.churches (name) values (church_name) returning id into new_id;
  insert into public.members (church_id, user_id, role) values (new_id, auth.uid(), 'admin');
  return new_id;
end
$$;

revoke execute on function public.is_member(uuid) from public, anon;
revoke execute on function public.is_admin(uuid) from public, anon;
revoke execute on function public.create_church(text) from public, anon;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.is_admin(uuid) to authenticated;
grant execute on function public.create_church(text) to authenticated;

alter table public.churches enable row level security;
alter table public.members enable row level security;
alter table public.categories enable row level security;
alter table public.songs enable row level security;
alter table public.song_categories enable row level security;
alter table public.templates enable row level security;
alter table public.template_parts enable row level security;
alter table public.programs enable row level security;

revoke all on
  public.churches, public.members, public.categories, public.songs,
  public.song_categories, public.templates, public.template_parts, public.programs
from anon, authenticated;

grant select, update, delete on public.churches to authenticated;
grant select, insert, update, delete on
  public.members, public.categories, public.songs, public.song_categories,
  public.templates, public.template_parts, public.programs
to authenticated;

create policy read on public.churches for select to authenticated
  using (public.is_member(id));
create policy change on public.churches for update to authenticated
  using (public.is_admin(id)) with check (public.is_admin(id));
create policy remove on public.churches for delete to authenticated
  using (public.is_admin(id));

-- Catálogo, plantillas y miembros: todos leen, solo administradores escriben.
do $$
declare
  t text;
begin
  foreach t in array array[
    'members', 'categories', 'songs', 'song_categories', 'templates', 'template_parts'
  ] loop
    execute format(
      'create policy read on public.%I for select to authenticated using (public.is_member(church_id))', t);
    execute format(
      'create policy manage on public.%I for all to authenticated using (public.is_admin(church_id)) with check (public.is_admin(church_id))', t);
  end loop;
end
$$;

-- Programas: cualquier miembro (admin o editor).
create policy manage on public.programs for all to authenticated
  using (public.is_member(church_id)) with check (public.is_member(church_id));
