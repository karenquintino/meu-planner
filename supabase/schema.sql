-- =====================================================================
-- Meu Planner — estrutura do banco no Supabase
-- Como usar: Supabase › SQL Editor › New query › cole TODO este arquivo › Run.
-- Pode rodar mais de uma vez sem problema.
-- =====================================================================

-- 1) Dados do planner (tarefas, anotações, dias e categorias) -----------
create table if not exists public.planner_items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('tasks', 'notes', 'days', 'categories')),
  id text not null,
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  client_updated_at bigint not null default 0,
  server_updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);
create index if not exists planner_items_sync_idx on public.planner_items (user_id, server_updated_at);

alter table public.planner_items enable row level security;
drop policy if exists "planner_items: dono lê" on public.planner_items;
drop policy if exists "planner_items: dono cria" on public.planner_items;
drop policy if exists "planner_items: dono altera" on public.planner_items;
drop policy if exists "planner_items: dono exclui" on public.planner_items;
create policy "planner_items: dono lê" on public.planner_items for select to authenticated using (user_id = auth.uid());
create policy "planner_items: dono cria" on public.planner_items for insert to authenticated with check (user_id = auth.uid());
create policy "planner_items: dono altera" on public.planner_items for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "planner_items: dono exclui" on public.planner_items for delete to authenticated using (user_id = auth.uid());

-- Mantém sempre a versão mais recente (se chegar uma alteração mais antiga, ela é ignorada)
create or replace function public.planner_items_antes_gravar()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.client_updated_at < old.client_updated_at then
    return null;
  end if;
  new.server_updated_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists planner_items_antes_gravar on public.planner_items;
create trigger planner_items_antes_gravar before insert or update on public.planner_items
  for each row execute function public.planner_items_antes_gravar();

-- 2) Inscrições de notificação push (uma por aparelho) ------------------
create table if not exists public.planner_push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists planner_push_user_idx on public.planner_push_subscriptions (user_id);
alter table public.planner_push_subscriptions enable row level security;
drop policy if exists "push: dono gerencia" on public.planner_push_subscriptions;
create policy "push: dono gerencia" on public.planner_push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 3) Fila de lembretes (preenchida automaticamente a partir das tarefas) --
create table if not exists public.planner_reminders (
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id text not null,
  fire_at timestamptz not null,
  title text not null default '',
  body text,
  urgent boolean not null default false,
  sent_at timestamptz,
  primary key (user_id, task_id)
);
create index if not exists planner_reminders_due_idx on public.planner_reminders (fire_at) where sent_at is null;
-- Sem políticas: só o servidor (função de envio) acessa esta tabela.
alter table public.planner_reminders enable row level security;

create or replace function public.planner_atualizar_lembrete()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  quando timestamptz;
  texto text;
begin
  if new.kind <> 'tasks' then return null; end if;

  if not new.deleted
     and jsonb_typeof(new.data -> 'fireAt') = 'number'
     and coalesce(new.data ->> 'status', '') <> 'concluida' then
    quando := to_timestamp((new.data ->> 'fireAt')::numeric / 1000.0);
  end if;

  if quando is null then
    delete from public.planner_reminders where user_id = new.user_id and task_id = new.id;
    return null;
  end if;

  texto := concat_ws(' · ',
    case when coalesce(new.data ->> 'date', '') <> '' then to_char((new.data ->> 'date')::date, 'DD/MM') end,
    nullif(new.data ->> 'time', ''),
    nullif(left(coalesce(new.data ->> 'notes', ''), 120), ''));

  insert into public.planner_reminders (user_id, task_id, fire_at, title, body, urgent, sent_at)
  values (new.user_id, new.id, quando, coalesce(new.data ->> 'title', 'Lembrete'), texto,
          coalesce(new.data ->> 'priority', '') = 'urgente' or coalesce(new.data ->> 'status', '') = 'urgente', null)
  on conflict (user_id, task_id) do update set
    title = excluded.title,
    body = excluded.body,
    urgent = excluded.urgent,
    sent_at = case when planner_reminders.fire_at = excluded.fire_at then planner_reminders.sent_at else null end,
    fire_at = excluded.fire_at;
  return null;
end $$;

drop trigger if exists planner_items_lembrete on public.planner_items;
create trigger planner_items_lembrete after insert or update on public.planner_items
  for each row execute function public.planner_atualizar_lembrete();

-- 4) Tempo real (atualiza o outro aparelho na hora) ---------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'planner_items') then
    alter publication supabase_realtime add table public.planner_items;
  end if;
end $$;
