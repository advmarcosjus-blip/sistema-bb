-- Migração 56: custa reembolsável paga em parte com o adiantamento do cliente.
-- credito_usado = quanto da custa saiu do adiantamento de custas do cliente; o resto vira reembolso a receber.
-- (Custa paga inteira com o adiantamento continua marcada só por devolvido_credito.)
alter table public.lancamentos add column if not exists credito_usado numeric(14,2);
