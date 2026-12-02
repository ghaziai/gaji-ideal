create schema if not exists private;

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function private.is_admin() from public;
grant usage on schema private to authenticated, service_role;
grant execute on function private.is_admin() to authenticated, service_role;

create table public.regions (
  id int generated always as identity primary key,
  name text not null unique check (length(name) between 3 and 100),
  type text not null check (type in ('kabupaten','kota')),
  active boolean not null default true
);
create table public.sectors (
  id int generated always as identity primary key,
  name text not null unique check (length(name) between 2 and 100),
  active boolean not null default true
);
create table public.positions (
  id int generated always as identity primary key,
  name text not null unique check (length(name) between 2 and 100),
  sector_ids int[] not null check (cardinality(sector_ids) > 0),
  active boolean not null default true
);
create table public.job_levels (
  id int generated always as identity primary key,
  name text not null unique,
  ordinal int not null check (ordinal between 0 and 100),
  active boolean not null default true
);
create table public.experience_levels (
  id int generated always as identity primary key,
  name text not null unique,
  ordinal int not null check (ordinal between 0 and 100),
  active boolean not null default true
);
create table public.education_levels (
  id int generated always as identity primary key,
  name text not null unique,
  ordinal int not null check (ordinal between 0 and 100),
  active boolean not null default true
);
create table public.study_programs (
  id int generated always as identity primary key,
  name text not null unique check (length(name) between 2 and 120),
  category text not null check (category in ('SMK','Perguruan Tinggi')),
  active boolean not null default true
);
-- position_ids kosong = skill berlaku untuk semua posisi
create table public.skills (
  id int generated always as identity primary key,
  name text not null check (length(name) between 2 and 100),
  kind text not null check (kind in ('hard','soft')),
  position_ids int[] not null default '{}',
  weight numeric(6,4) not null default 0 check (weight between 0 and 1),
  active boolean not null default true,
  unique (name, kind)
);

create table public.ump (
  id int generated always as identity primary key,
  year int not null unique check (year between 2000 and 2100),
  effective_from date not null,
  amount numeric(14,2) not null check (amount > 0),
  source text,
  source_url text,
  active boolean not null default true
);
create table public.umk (
  id int generated always as identity primary key,
  region_id int not null references public.regions(id),
  year int not null check (year between 2000 and 2100),
  effective_from date not null,
  amount numeric(14,2) not null check (amount > 0),
  source text,
  source_url text,
  active boolean not null default true,
  unique (region_id, year)
);
create table public.living_costs (
  id int generated always as identity primary key,
  region_id int not null references public.regions(id),
  year int not null check (year between 2000 and 2100),
  effective_from date not null,
  amount numeric(14,2) not null check (amount > 0),
  source text not null,
  source_url text,
  active boolean not null default true,
  unique (region_id, year)
);
create table public.companies (
  id int generated always as identity primary key,
  name text not null check (length(name) between 2 and 150),
  region_id int not null references public.regions(id),
  sector_id int not null references public.sectors(id),
  size text not null check (size in ('mikro','kecil','menengah','besar')),
  scope text not null check (scope in ('lokal','nasional','multinasional')),
  is_startup boolean not null default false,
  source text,
  source_url text,
  active boolean not null default true,
  unique (name, region_id)
);

create table public.coefficients (
  id int generated always as identity primary key,
  factor text not null check (factor in ('posisi','level','pengalaman','pendidikan','sektor','ukuran','cakupan','startup','tipe_kerja')),
  option_key text not null,
  label text not null,
  value numeric(6,4) not null default 1 check (value > 0 and value <= 10),
  is_assumption boolean not null default true,
  unique (factor, option_key)
);
create table public.settings (
  id int primary key default 1 check (id = 1),
  bonus_skill_max numeric(5,4) not null default 0.25 check (bonus_skill_max between 0 and 2),
  range_pct numeric(5,4) not null default 0.15 check (range_pct between 0 and 0.9),
  floor_sizes text[] not null default '{menengah,besar}' check (floor_sizes <@ array['mikro','kecil','menengah','besar']),
  min_training_rows int not null default 300 check (min_training_rows >= 30),
  confidence_medium int not null default 10 check (confidence_medium >= 1),
  confidence_high int not null default 30,
  check (confidence_high > confidence_medium)
);

create table public.salary_data (
  id bigint generated always as identity primary key,
  region_id int not null references public.regions(id),
  sector_id int not null references public.sectors(id),
  position_id int not null references public.positions(id),
  job_level_id int not null references public.job_levels(id),
  experience_id int not null references public.experience_levels(id),
  education_id int not null references public.education_levels(id),
  study_program_id int references public.study_programs(id),
  company_id int references public.companies(id),
  size text not null check (size in ('mikro','kecil','menengah','besar')),
  scope text not null check (scope in ('lokal','nasional','multinasional')),
  is_startup boolean not null default false,
  work_type text not null check (work_type in ('onsite','hybrid','remote')),
  skill_ids int[] not null default '{}',
  base_salary numeric(14,2) not null check (base_salary > 0 and base_salary < 10000000000),
  fixed_allowance numeric(14,2) not null default 0 check (fixed_allowance >= 0 and fixed_allowance < 10000000000),
  year int not null check (year between 2000 and 2100),
  source text not null check (length(source) between 2 and 300),
  verified boolean not null default false,
  is_sample boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index salary_similar_idx on public.salary_data (position_id, job_level_id, region_id)
  where verified and active and not is_sample;
create index salary_region_idx on public.salary_data (region_id);
create index salary_sector_idx on public.salary_data (sector_id);
create index salary_level_idx on public.salary_data (job_level_id);
create index salary_exp_idx on public.salary_data (experience_id);
create index salary_edu_idx on public.salary_data (education_id);
create index salary_prog_idx on public.salary_data (study_program_id);
create index salary_company_idx on public.salary_data (company_id);
create index companies_region_idx on public.companies (region_id);
create index companies_sector_idx on public.companies (sector_id);

create table public.model_versions (
  id int generated always as identity primary key,
  weights jsonb not null,
  feature_schema jsonb not null,
  metrics jsonb not null,
  row_count int not null check (row_count >= 0),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  activated_at timestamptz
);
create unique index one_active_model on public.model_versions (is_active) where is_active;

create table public.rate_limits (
  key_hash text primary key,
  window_start timestamptz not null,
  hits int not null
);

-- validasi relasi berbentuk array
create function private.check_ids() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'positions' then
    if exists (select 1 from unnest(new.sector_ids) x where not exists (select 1 from public.sectors s where s.id = x)) then
      raise exception 'sektor tidak dikenal';
    end if;
  elsif tg_table_name = 'skills' then
    if exists (select 1 from unnest(new.position_ids) x where not exists (select 1 from public.positions p where p.id = x)) then
      raise exception 'posisi tidak dikenal';
    end if;
  else
    if exists (select 1 from unnest(new.skill_ids) x where not exists (select 1 from public.skills s where s.id = x)) then
      raise exception 'skill tidak dikenal';
    end if;
    if not exists (select 1 from public.positions p where p.id = new.position_id and new.sector_id = any(p.sector_ids)) then
      raise exception 'posisi tidak terdaftar pada sektor ini';
    end if;
  end if;
  return new;
end $$;
create trigger positions_ids before insert or update on public.positions for each row execute function private.check_ids();
create trigger skills_ids before insert or update on public.skills for each row execute function private.check_ids();
create trigger salary_ids before insert or update on public.salary_data for each row execute function private.check_ids();

-- setiap opsi referensi otomatis punya baris koefisien
create function private.sync_coefficient() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.coefficients (factor, option_key, label)
  values (tg_argv[0], new.id::text, new.name)
  on conflict (factor, option_key) do update set label = excluded.label;
  return new;
end $$;
create trigger c_positions after insert or update of name on public.positions for each row execute function private.sync_coefficient('posisi');
create trigger c_sectors after insert or update of name on public.sectors for each row execute function private.sync_coefficient('sektor');
create trigger c_levels after insert or update of name on public.job_levels for each row execute function private.sync_coefficient('level');
create trigger c_exp after insert or update of name on public.experience_levels for each row execute function private.sync_coefficient('pengalaman');
create trigger c_edu after insert or update of name on public.education_levels for each row execute function private.sync_coefficient('pendidikan');

-- syarat aktivasi model ditegakkan di database
create function private.guard_model() returns trigger
language plpgsql set search_path = '' as $$
declare
  min_rows int;
  valid_rows bigint;
  mae numeric;
  base numeric;
begin
  if tg_op = 'UPDATE' and (new.weights, new.feature_schema, new.metrics, new.row_count)
     is distinct from (old.weights, old.feature_schema, old.metrics, old.row_count) then
    raise exception 'isi versi model tidak boleh diubah';
  end if;
  if new.is_active and (tg_op = 'INSERT' or not old.is_active) then
    select min_training_rows into min_rows from public.settings where id = 1;
    select count(*) into valid_rows from public.salary_data where verified and active and not is_sample;
    mae := (new.metrics->>'mae')::numeric;
    base := (new.metrics->>'baselineMae')::numeric;
    if min_rows is null or valid_rows < min_rows or new.row_count < min_rows then
      raise exception 'data gaji terverifikasi belum mencapai minimum';
    end if;
    if mae is null or base is null or not (mae < base) then
      raise exception 'MAE model tidak lebih kecil daripada rumus dasar';
    end if;
    new.activated_at := now();
  end if;
  return new;
end $$;
create trigger model_guard before insert or update on public.model_versions for each row execute function private.guard_model();

-- aktivasi/rollback atomik; p_id null = kembali ke rumus dasar
create function public.activate_model(p_id int) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'khusus admin'; end if;
  update public.model_versions set is_active = false where is_active;
  if p_id is not null then
    update public.model_versions set is_active = true where id = p_id;
    if not found then raise exception 'versi model tidak ditemukan'; end if;
  end if;
end $$;
revoke all on function public.activate_model(int) from public, anon;
grant execute on function public.activate_model(int) to authenticated;

create function public.hit_rate_limit(p_key text, p_max int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from public.rate_limits where window_start < now() - interval '1 hour';
  insert into public.rate_limits as r (key_hash, window_start, hits) values (p_key, now(), 1)
  on conflict (key_hash) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into n;
  return n <= p_max;
end $$;
revoke all on function public.hit_rate_limit(text,int,int) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text,int,int) to service_role;

-- RLS dan hak akses
do $$
declare t text;
begin
  foreach t in array array['admins','regions','sectors','positions','job_levels','experience_levels','education_levels',
    'study_programs','skills','ump','umk','living_costs','companies','coefficients','settings','salary_data','model_versions','rate_limits']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array['regions','sectors','positions','job_levels','experience_levels','education_levels',
    'study_programs','skills','ump','umk','living_costs','companies','coefficients','settings','salary_data','model_versions']
  loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy admin_all on public.%I for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
  end loop;
  foreach t in array array['regions','sectors','positions','job_levels','experience_levels','education_levels','study_programs','skills']
  loop
    execute format('create policy anon_read on public.%I for select to anon using (active)', t);
  end loop;
end $$;

grant select on public.admins to authenticated;
create policy own_row on public.admins for select to authenticated using (user_id = (select auth.uid()));

grant select (id, name, type, active) on public.regions to anon;
grant select (id, name, active) on public.sectors to anon;
grant select (id, name, sector_ids, active) on public.positions to anon;
grant select (id, name, ordinal, active) on public.job_levels to anon;
grant select (id, name, ordinal, active) on public.experience_levels to anon;
grant select (id, name, ordinal, active) on public.education_levels to anon;
grant select (id, name, category, active) on public.study_programs to anon;
-- bobot skill sengaja tidak diberikan ke anonim
grant select (id, name, kind, position_ids, active) on public.skills to anon;
