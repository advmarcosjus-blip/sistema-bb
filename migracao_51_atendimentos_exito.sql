-- Migração 51: atendimentos com honorários de êxito ou misto (pró-labore + êxito).
alter table public.atendimentos add column if not exists tipo_honorario text not null default 'fixo';  -- fixo, exito, misto
alter table public.atendimentos add column if not exists exito_pct numeric(5,2);                      -- percentual de êxito
alter table public.atendimentos add column if not exists exito_estimado numeric(12,2);                -- quanto o êxito deve render, se ganhar

select 'ok' as exito;
