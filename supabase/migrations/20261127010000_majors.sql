-- Specific majors per scholarship (e.g. "Civil Engineering"). Empty until the crawler fills it;
-- `fields` keeps the broad categories the filters use today.
alter table scholarships add column majors text[] not null default '{}';
