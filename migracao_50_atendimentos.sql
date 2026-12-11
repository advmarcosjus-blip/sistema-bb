-- Migração 50: atendimentos (CRM) — quem procurou o escritório, em que etapa está e se fechou contrato.
-- Quem vê/edita: as mesmas permissões de Clientes.
create table if not exists public.atendimentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default public.dono_id() references auth.users on delete cascade,
  data date not null default current_date,        -- dia do primeiro contato
  nome text not null,
  telefone text,
  email text,
  origem text,                                    -- indicação, Instagram, Google...
  area text,                                      -- área do direito
  assunto text,                                   -- resumo do caso
  etapa text not null default 'novo',             -- novo, atendido, proposta, fechou, perdido
  etapa_ant text,                                 -- até onde chegou antes de "não fechou" (para o funil)
  motivo_perda text,
  valor_proposto numeric(12,2),
  valor_fechado numeric(12,2),
  retorno date,                                   -- próximo contato combinado
  fechado_em date,                                -- quando fechou ou desistiu
  cliente_id uuid references public.clientes on delete set null,
  obs text,
  created_at timestamptz not null default now()
);
create index if not exists atendimentos_user_data on public.atendimentos (user_id, data);
alter table public.atendimentos enable row level security;
drop policy if exists atendimentos_dono on public.atendimentos;
create policy atendimentos_dono on public.atendimentos for all
  using (user_id = public.dono_id() and public.pode('clientes','ver'))
  with check (user_id = public.dono_id() and public.pode('clientes','editar'));
drop policy if exists atendimentos_excluir on public.atendimentos;
create policy atendimentos_excluir on public.atendimentos as restrictive for delete using (public.pode('clientes','excluir'));

select 'ok' as atendimentos;
