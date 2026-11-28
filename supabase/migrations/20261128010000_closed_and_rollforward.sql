-- What a visitor sees when a deadline passes. The crawler runs weekly, but status is worked out on every request,
-- so a row changes the moment its deadline is over, with no crawl needed.
--
--   closed_on / closed_estimated  the last cycle's deadline and whether it was only an estimate. Set only for "expected" rows,
--                                 so the site can say "closed on ..." instead of silently showing next year.
--   projection                    an ended cycle is projected forward by whole years until the date is in the future. Before,
--                                 it moved exactly one year, so a cycle last seen in 2024 was still "expected" in the past.
create or replace view scholarship_status with (security_invoker = true) as
select
  s.id as scholarship_id,
  case when l.intake_year is not null then 'open' when n.intake_year is not null then 'upcoming' else 'expected' end as kind,
  coalesce(l.intake_year, n.intake_year, z.intake_year + p.years) as intake_year,
  case when l.intake_year is not null then l.opens_on when n.intake_year is not null then n.opens_on else (z.opens_on + make_interval(years => p.years))::date end as opens_on,
  case when l.intake_year is not null then l.deadline when n.intake_year is not null then n.deadline else (z.deadline + make_interval(years => p.years))::date end as deadline,
  case when l.intake_year is not null then l.basis = 'estimated' when n.intake_year is not null then n.basis = 'estimated' else true end as estimated,
  case when l.intake_year is not null and l.deadline is not null then l.deadline - today_utc() + 1 end as days_left,
  case when l.intake_year is null and n.intake_year is null then z.deadline end as closed_on,
  case when l.intake_year is null and n.intake_year is null and z.intake_year is not null then z.basis = 'estimated' end as closed_estimated
from scholarships s
left join lateral (
  select c.intake_year, c.opens_on, c.deadline, c.basis from cycles c
  where c.scholarship_id = s.id
    and coalesce(c.opens_on, '-infinity'::date) <= today_utc()
    and today_utc() <= coalesce(c.deadline, 'infinity'::date)
  order by c.intake_year limit 1
) l on true
left join lateral (
  select c.intake_year, c.opens_on, c.deadline, c.basis from cycles c
  where c.scholarship_id = s.id and c.opens_on > today_utc()
  order by c.intake_year limit 1
) n on true
left join lateral (
  select c.intake_year, c.opens_on, c.deadline, c.basis from cycles c
  where c.scholarship_id = s.id
  order by c.intake_year desc limit 1
) z on true
-- Whole years to add so the projected date is today or later.
left join lateral (
  select greatest(1, extract(year from age(today_utc() - 1, coalesce(z.deadline, z.opens_on)))::int + 1) as years
) p on true;

-- Same function as before; each row's status also carries closed_on and closed_estimated.
create or replace function search_scholarships(
  p_q text default null,
  p_country text default null,
  p_degree text default null,
  p_fields text[] default '{}',
  p_major text default null,
  p_include_all boolean default true,
  p_funding text default null,
  p_status text default null,
  p_slugs text[] default null,
  p_limit int default 20,
  p_offset int default 0,
  p_sort text default null
) returns jsonb
language sql stable security invoker as $$
  with f as (
    select s.*, st.kind as st_kind, st.intake_year as st_year, st.opens_on as st_opens, st.deadline as st_deadline,
           st.estimated as st_estimated, st.days_left as st_days, st.closed_on as st_closed, st.closed_estimated as st_closed_est, ('All' = any(s.fields)) as all_fields
    from scholarships s
    join scholarship_status st on st.scholarship_id = s.id
    where (coalesce(p_country, '') = '' or s.host_country = p_country)
      and (coalesce(p_degree, '') = '' or p_degree = any(s.levels))
      and (coalesce(p_funding, '') = '' or s.funding = p_funding)
      and (coalesce(p_status, '') = '' or st.kind = p_status)
      and (p_slugs is null or s.slug = any(p_slugs))
      and (coalesce(trim(p_q), '') = '' or strpos(lower(s.name || ' ' || s.provider || ' ' || s.host_country || ' ' || s.description), lower(trim(p_q))) > 0)
      and (
        (coalesce(cardinality(p_fields), 0) = 0 and coalesce(trim(p_major), '') = '')
        or ('All' = any(s.fields) and coalesce(p_include_all, true))
        or (
          'All' <> all(s.fields)
          and (coalesce(cardinality(p_fields), 0) = 0 or s.fields && p_fields)
          and (coalesce(trim(p_major), '') = ''
               or strpos(lower(array_to_string(s.fields || s.majors || s.eligibility, ' ') || ' ' || s.description), lower(trim(p_major))) > 0)
        )
      )
  ),
  ordered as (
    select f.*, row_number() over (
      order by
        case when (coalesce(cardinality(p_fields), 0) > 0 or coalesce(trim(p_major), '') <> '') and all_fields then 1 else 0 end,
        case when coalesce(p_sort, '') not in ('verified', 'name') then case st_kind when 'open' then 0 when 'upcoming' then 1 else 2 end end,
        case when coalesce(p_sort, '') not in ('verified', 'name') then st_deadline end nulls last,
        case when p_sort = 'verified' then last_verified_at end desc nulls last,
        name,
        id
    ) as rn
    from f
  )
  select jsonb_build_object(
    'total', (select count(*) from f),
    'open_to_all', (select count(*) from f where all_fields),
    'deadline_min', (select min(st_deadline) from f),
    'deadline_max', (select max(st_deadline) from f),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'slug', o.slug, 'name', o.name, 'provider', o.provider, 'host_country', o.host_country,
        'levels', o.levels, 'fields', o.fields, 'majors', o.majors, 'funding', o.funding, 'coverage', o.coverage,
        'eligibility', o.eligibility, 'nationalities', o.nationalities, 'duration', o.duration, 'description', o.description,
        'apply_url', o.apply_url, 'last_verified_at', o.last_verified_at,
        'date_note', o.date_note, 'date_note_at', o.date_note_at,
        'status', jsonb_build_object('kind', o.st_kind, 'intake_year', o.st_year, 'opens_on', o.st_opens, 'deadline', o.st_deadline,
                                     'estimated', o.st_estimated, 'days_left', o.st_days,
                                     'closed_on', o.st_closed, 'closed_estimated', o.st_closed_est)
      ) order by o.rn)
      from ordered o
      where o.rn > greatest(coalesce(p_offset, 0), 0) and o.rn <= greatest(coalesce(p_offset, 0), 0) + least(greatest(coalesce(p_limit, 20), 1), 100)
    ), '[]'::jsonb)
  );
$$;
