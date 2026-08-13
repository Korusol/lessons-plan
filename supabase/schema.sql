-- Схема БД для приложения «Планы уроков музыки»
-- Запусти этот скрипт в Supabase: SQL Editor -> New query -> Run

-- ============================================================
-- Вспомогательная функция для обновления updated_at
-- ============================================================
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- Глобальные категории (общие для всех планов пользователя)
-- ============================================================
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index categories_user_id_idx on public.categories (user_id);

alter table public.categories enable row level security;

create policy "categories_select_own" on public.categories
  for select using (auth.uid() = user_id);

create policy "categories_insert_own" on public.categories
  for insert with check (auth.uid() = user_id);

create policy "categories_update_own" on public.categories
  for update using (auth.uid() = user_id);

create policy "categories_delete_own" on public.categories
  for delete using (auth.uid() = user_id);

-- ============================================================
-- Планы уроков
-- ============================================================
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index plans_user_id_idx on public.plans (user_id);

alter table public.plans enable row level security;

create policy "plans_select_own" on public.plans
  for select using (auth.uid() = user_id);

create policy "plans_insert_own" on public.plans
  for insert with check (auth.uid() = user_id);

create policy "plans_update_own" on public.plans
  for update using (auth.uid() = user_id);

create policy "plans_delete_own" on public.plans
  for delete using (auth.uid() = user_id);

create trigger plans_set_updated_at
  before update on public.plans
  for each row execute function public.set_updated_at();

-- ============================================================
-- Задачи (активности) внутри плана
-- ============================================================
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  title text not null,
  description text not null default '',
  planned_minutes int not null default 0 check (planned_minutes >= 0),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index tasks_plan_id_idx on public.tasks (plan_id);
create index tasks_category_id_idx on public.tasks (category_id);

alter table public.tasks enable row level security;

-- Задача видна владельцу плана (через join к планам)
create policy "tasks_select_own" on public.tasks
  for select using (
    exists (select 1 from public.plans p where p.id = tasks.plan_id and p.user_id = auth.uid())
  );

create policy "tasks_insert_own" on public.tasks
  for insert with check (
    exists (select 1 from public.plans p where p.id = tasks.plan_id and p.user_id = auth.uid())
  );

create policy "tasks_update_own" on public.tasks
  for update using (
    exists (select 1 from public.plans p where p.id = tasks.plan_id and p.user_id = auth.uid())
  );

create policy "tasks_delete_own" on public.tasks
  for delete using (
    exists (select 1 from public.plans p where p.id = tasks.plan_id and p.user_id = auth.uid())
  );

-- ============================================================
-- Замеры таймера (фактическое время по задачам)
-- ============================================================
create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_sec int not null default 0 check (duration_sec >= 0),
  created_at timestamptz not null default now()
);

create index time_entries_user_id_idx on public.time_entries (user_id);
create index time_entries_task_id_idx on public.time_entries (task_id);

alter table public.time_entries enable row level security;

create policy "time_entries_select_own" on public.time_entries
  for select using (auth.uid() = user_id);

create policy "time_entries_insert_own" on public.time_entries
  for insert with check (auth.uid() = user_id);

create policy "time_entries_update_own" on public.time_entries
  for update using (auth.uid() = user_id);

create policy "time_entries_delete_own" on public.time_entries
  for delete using (auth.uid() = user_id);
