-- Run this in your Supabase SQL editor
-- https://supabase.com/dashboard/project/_/sql

create table if not exists whereabouts (
  id          bigint generated always as identity primary key,
  employee    text not null,
  date        date not null,
  am          text not null default 'unknown',
  pm          text not null default 'unknown',
  all_day     boolean not null default false,
  note        text not null default '',
  updated_at  timestamptz not null default now(),
  unique (employee, date)
);

-- Auto-update the updated_at timestamp
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger whereabouts_updated_at
  before update on whereabouts
  for each row execute function update_updated_at();

-- Allow anyone with the anon key to read and write
-- (fine for an internal team tool — no sensitive data)
alter table whereabouts enable row level security;

create policy "Allow all" on whereabouts
  for all using (true) with check (true);
