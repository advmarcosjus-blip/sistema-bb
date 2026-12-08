-- Migração 43: despesa de outra pessoa (Pessoal)
-- Guarda o nome do responsável financeiro quando a despesa, embora paga
-- na sua conta ou cartão, é de outra pessoa. Ela continua no saldo e na fatura,
-- mas não entra nas suas despesas do painel.
-- Pode rodar mais de uma vez sem problema.
alter table lancamentos add column if not exists terceiro text;
