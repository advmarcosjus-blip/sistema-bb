-- Compras parceladas no cartão já lançadas: todas as parcelas passam a ter a data da compra (competência)
-- igual à da parcela 1. O vencimento (a fatura de cada parcela) NÃO muda.
-- Não mexe em assinaturas (categoria com "Assinatura" no nome), cobranças fixas mensais nem transferências.
-- O reembolso de custas ligado à parcela (ainda não recebido) acompanha a nova data.
-- Pode rodar mais de uma vez.

with alteradas as (
  update public.lancamentos l set data = p1.data
  from public.lancamentos p1, public.contas c
  where p1.grupo_id = l.grupo_id and p1.parcela = 1
    and c.id = l.conta_id and c.tipo = 'cartao'
    and l.tipo <> 'transferencia' and l.parcela > 1 and not coalesce(l.recorrente, false)
    and l.vencimento is not null and l.data <> p1.data
    and not exists (select 1 from public.categorias k where k.id = l.categoria_id and k.nome ilike '%assinatura%')
  returning l.id, l.data
)
update public.lancamentos r set data = a.data
from alteradas a
where r.reembolso_de = a.id and not coalesce(r.pago, false);

-- quantas compras parceladas no cartão ficaram com a data da compra em todas as parcelas
select count(distinct l.grupo_id) as compras_parceladas_no_cartao
from public.lancamentos l join public.contas c on c.id = l.conta_id
where c.tipo = 'cartao' and l.parcela > 1 and not coalesce(l.recorrente, false)
  and not exists (select 1 from public.categorias k where k.id = l.categoria_id and k.nome ilike '%assinatura%');
