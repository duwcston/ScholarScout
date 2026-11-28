-- Month-only dates and pages that need a real browser.
--
-- date_note: what the official page says when it gives only a month ("by December 2026"), with the day
-- left unknown. It never changes a date. The site shows it next to the deadline so visitors know the
-- month was checked against the page.
alter table scholarships add column date_note text, add column date_note_at timestamptz;

-- fetch_mode: 'browser' for pages that are empty until JavaScript runs. The crawler sets it itself.
alter table sources add column fetch_mode text not null default 'auto' check (fetch_mode in ('auto', 'browser'));

-- Same function as before, now returning date_note and date_note_at for each row.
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
        'date_note', o.date_note, 'date_note_at', o.date_note_at,
        'status', jsonb_build_object('kind', o.st_kind, 'intake_year', o.st_year, 'opens_on', o.st_opens, 'deadline', o.st_deadline,
                                     'estimated', o.st_estimated, 'days_left', o.st_days)
      ) order by o.rn)
      from ordered o
      where o.rn > greatest(coalesce(p_offset, 0), 0) and o.rn <= greatest(coalesce(p_offset, 0), 0) + least(greatest(coalesce(p_limit, 20), 1), 100)
    ), '[]'::jsonb)
  );
$$;
