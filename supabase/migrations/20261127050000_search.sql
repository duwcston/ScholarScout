-- Server-side search with pagination. The site asks for one page at a time instead of every scholarship.
-- Status (open / upcoming / expected), filtering, ordering and the totals all live here, in one place.

create function today_utc() returns date language sql stable as $$ select (now() at time zone 'utc')::date $$;

-- Where each scholarship stands today, worked out from its yearly cycles.
--   open: a cycle is accepting applications (open date reached, deadline not passed; a missing date never blocks)
--   upcoming: no open cycle, but a known cycle opens later
--   expected: every known cycle has ended, so the last one is projected a year ahead
create view scholarship_status with (security_invoker = true) as
select
  s.id as scholarship_id,
  case when l.intake_year is not null then 'open' when n.intake_year is not null then 'upcoming' else 'expected' end as kind,
  coalesce(l.intake_year, n.intake_year, z.intake_year + 1) as intake_year,
  case when l.intake_year is not null then l.opens_on when n.intake_year is not null then n.opens_on else (z.opens_on + interval '1 year')::date end as opens_on,
  case when l.intake_year is not null then l.deadline when n.intake_year is not null then n.deadline else (z.deadline + interval '1 year')::date end as deadline,
  case when l.intake_year is not null then l.basis = 'estimated' when n.intake_year is not null then n.basis = 'estimated' else true end as estimated,
  case when l.intake_year is not null and l.deadline is not null then l.deadline - today_utc() + 1 end as days_left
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
  select c.intake_year, c.opens_on, c.deadline from cycles c
  where c.scholarship_id = s.id
  order by c.intake_year desc limit 1
) z on true;

-- One page of results plus the totals the page needs (count, how many are open to all fields, deadline span).
-- A scholarship open to every field matches any field or major filter when p_include_all is true.
-- Programmes that name the field come first when a field or major filter is active.
create function search_scholarships(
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
  p_offset int default 0
) returns jsonb
language sql stable security invoker as $$
  with f as (
    select s.*, st.kind as st_kind, st.intake_year as st_year, st.opens_on as st_opens, st.deadline as st_deadline,
           st.estimated as st_estimated, st.days_left as st_days, ('All' = any(s.fields)) as all_fields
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
        case st_kind when 'open' then 0 when 'upcoming' then 1 else 2 end,
        st_deadline nulls last,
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
        'status', jsonb_build_object('kind', o.st_kind, 'intake_year', o.st_year, 'opens_on', o.st_opens, 'deadline', o.st_deadline,
                                     'estimated', o.st_estimated, 'days_left', o.st_days)
      ) order by o.rn)
      from ordered o
      where o.rn > greatest(coalesce(p_offset, 0), 0) and o.rn <= greatest(coalesce(p_offset, 0), 0) + least(greatest(coalesce(p_limit, 20), 1), 100)
    ), '[]'::jsonb)
  );
$$;

-- Options for the filter panel, independent of the current filters.
create function scholarship_facets() returns jsonb
language sql stable security invoker as $$
  select jsonb_build_object(
    'total', (select count(*) from scholarships),
    'countries', coalesce((select jsonb_agg(c order by c) from (select distinct host_country as c from scholarships) x), '[]'::jsonb),
    'fields', coalesce((
      select jsonb_agg(jsonb_build_object('field', f, 'count', n) order by f)
      from (select u as f, count(*) as n from scholarships, unnest(fields) as u where u <> 'All' group by u) y
    ), '[]'::jsonb)
  );
$$;

grant select on scholarship_status to anon, authenticated, service_role;
grant execute on function today_utc() to anon, authenticated, service_role;
grant execute on function search_scholarships(text, text, text, text[], text, boolean, text, text, text[], int, int) to anon, authenticated, service_role;
grant execute on function scholarship_facets() to anon, authenticated, service_role;
