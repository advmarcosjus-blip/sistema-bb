-- Publicações: vencimento digitado à mão (diferente do calculado pelo sistema).
-- Com prazo_manual = true, a data em data_fim prevalece e a "Revisão de prazos" não a altera.
alter table public.publicacoes add column if not exists prazo_manual boolean not null default false;
