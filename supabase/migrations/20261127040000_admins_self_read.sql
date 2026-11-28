-- A signed-in user may see their own row in admins, so the admin page can tell whether they are one.
-- Only the service role (or SQL in the dashboard) adds or removes admins.
create policy "read own admin row" on admins for select to authenticated using (user_id = auth.uid());
