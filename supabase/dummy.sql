-- HANYA UNTUK PENGEMBANGAN. 100 baris data gaji ACAK berlabel is_sample (tidak ikut training).
-- Hapus lewat tombol "Hapus semua data contoh" atau: delete from public.salary_data where is_sample;
insert into public.salary_data
  (region_id, sector_id, position_id, job_level_id, experience_id, education_id, size, scope, is_startup, work_type,
   base_salary, year, source, verified, is_sample)
select r.id, p.sector_ids[1], p.id, l.id, e.id, d.id, 'menengah', 'nasional', false, 'onsite',
       round((u.amount * (1 + random()))::numeric, -3), u.year, 'DATA CONTOH ACAK', false, true
from generate_series(1, 100) g
cross join lateral (select id from public.regions order by random() + g * 0 limit 1) r
cross join lateral (select id, sector_ids from public.positions order by random() + g * 0 limit 1) p
cross join lateral (select id from public.job_levels order by random() + g * 0 limit 1) l
cross join lateral (select id from public.experience_levels order by random() + g * 0 limit 1) e
cross join lateral (select id from public.education_levels order by random() + g * 0 limit 1) d
join public.umk u on u.region_id = r.id and u.year = 2026;
