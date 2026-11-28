-- Hosted projects do not grant table access to the API roles by default, so grant it explicitly.
-- Row-level security (see the init migration) still decides which rows each role can see or change.

-- Public site: read published scholarships and their cycles, file a report.
grant select on scholarships, cycles to anon, authenticated;
grant insert on reports to anon, authenticated;

-- Signed-in users: admins manage everything through their RLS policies; others get no rows.
grant select, insert, update, delete on scholarships, cycles, sources, pending_changes, reports, admins to authenticated;

-- The crawler uses the service role.
grant all on scholarships, cycles, sources, pending_changes, reports, admins to service_role;

grant execute on function is_admin() to anon, authenticated, service_role;
