-- Migração 58: contador de atos realizados (só ações feitas por uma pessoa no sistema)
-- e a marcação "Demanda reprimida" em clientes e processos (cadastro de algo que já existia,
-- que não conta como cliente novo nem como processo novo).
create table if not exists public.atos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default public.dono_id() references auth.users on delete cascade,
  autor uuid default auth.uid(),          -- quem fez
  autor_nome text,
  tipo text not null,                     -- pub_tratada, evento_concluido, processo, cliente, documento...
  data timestamptz not null default now(),
  ref_id text,                            -- id do registro de origem (publicação, evento, processo...)
  processo_id uuid,
  cliente_id uuid,
  descricao text,
  created_at timestamptz not null default now()
);
create index if not exists atos_user_data on public.atos (user_id, data);
create index if not exists atos_ref on public.atos (user_id, tipo, ref_id);
alter table public.atos enable row level security;
drop policy if exists atos_ler on public.atos;
create policy atos_ler on public.atos for select using (user_id = public.dono_id());
drop policy if exists atos_gravar on public.atos;
create policy atos_gravar on public.atos for insert with check (user_id = public.dono_id() and autor = auth.uid());
drop policy if exists atos_apagar on public.atos;
create policy atos_apagar on public.atos for delete using (user_id = public.dono_id());

alter table public.clientes  add column if not exists demanda_reprimida boolean not null default false;
alter table public.processos add column if not exists demanda_reprimida boolean not null default false;

select 'ok' as atos;
