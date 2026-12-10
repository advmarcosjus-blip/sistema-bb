-- Migração 48: várias partes por polo, terceiros interessados, jurisdição e Ministério Público
alter table public.processos add column if not exists partes jsonb;
alter table public.processos add column if not exists jurisdicao text not null default 'contenciosa';
alter table public.processos add column if not exists mp_atua boolean not null default false;
