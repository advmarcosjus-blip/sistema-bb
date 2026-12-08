-- Migração 45: crédito de outra pessoa (Pessoal)
-- Dinheiro que a pessoa te passa antes ("vai pagando umas contas minhas") vira crédito dela.
-- Despesa dela quitada com esse crédito fica marcada aqui, sem lançar dinheiro de novo.
-- Pode rodar mais de uma vez sem problema.
alter table lancamentos add column if not exists devolvido_credito boolean not null default false;
