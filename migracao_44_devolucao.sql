-- Migração 44: devolução de despesa de outra pessoa (Pessoal)
-- Quando a pessoa devolve o dinheiro, o sistema cria uma receita ligada à despesa
-- por esta coluna. Ela corrige o saldo da conta, mas não conta como receita sua.
-- Pode rodar mais de uma vez sem problema.
alter table lancamentos add column if not exists devolucao_de uuid references lancamentos(id) on delete set null;
create index if not exists lancamentos_devolucao_idx on lancamentos(devolucao_de);
