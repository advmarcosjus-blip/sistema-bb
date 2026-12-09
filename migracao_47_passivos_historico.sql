-- Migração 47: histórico de valores e situações dos passivos
alter table public.passivos add column if not exists historico jsonb not null default '[]'::jsonb;
