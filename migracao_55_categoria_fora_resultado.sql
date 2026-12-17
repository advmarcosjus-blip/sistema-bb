-- Migração 55: categoria que não conta como receita/despesa ("dinheiro de passagem").
-- Ex.: valor passado na maquininha do escritório com o próprio cartão, só para levantar dinheiro.
-- Os lançamentos continuam no saldo das contas e na fatura do cartão, mas ficam fora do painel,
-- dos relatórios e das notas fiscais.
alter table public.categorias add column if not exists fora_resultado boolean not null default false;
