-- Migração 52: horário do primeiro contato e do fechamento (contador de tempo em horas e minutos).
alter table public.atendimentos add column if not exists hora time;           -- horário do primeiro contato
alter table public.atendimentos add column if not exists fechado_hora time;   -- horário em que fechou ou desistiu

select 'ok' as horario;
