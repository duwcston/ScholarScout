-- Visitors can suggest a scholarship or source page. Admins review the queue.
create table suggestions (
  id uuid primary key default gen_random_uuid(),
  url text not null check (char_length(url) between 8 and 500 and url ~* '^https?://'),
  note text check (char_length(note) <= 500),
  status text not null default 'new' check (status in ('new', 'added', 'rejected')),
  created_at timestamptz not null default now()
);

alter table suggestions enable row level security;

create policy "anyone suggests" on suggestions for insert with check (status = 'new');
create policy "admin all suggestions" on suggestions for all using (is_admin()) with check (is_admin());

grant insert on suggestions to anon, authenticated;
grant select, update, delete on suggestions to authenticated;
grant all on suggestions to service_role;
