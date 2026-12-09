-- Migração 46: passivos pessoais (dívidas em aberto, negociação e acordos). Só o titular vê.
create table if not exists public.passivos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  instituicao text not null,
  descricao text,
  valor_original numeric(12,2),
  valor_atual numeric(12,2) not null default 0,
  atualizado_em date,
  situacao text not null default 'aberto',   -- aberto, negociacao, acordo, encerrado
  prioridade int not null default 2,          -- 1 alta, 2 média, 3 baixa
  grupo_id uuid,                              -- parcelas do acordo (lançamentos com este grupo_id)
  obs text,
  created_at timestamptz not null default now()
);
alter table public.passivos enable row level security;
drop policy if exists passivos_dono on public.passivos;
create policy passivos_dono on public.passivos for all
  using (user_id = auth.uid() and auth.uid() = public.dono_id())
  with check (user_id = auth.uid() and auth.uid() = public.dono_id());
