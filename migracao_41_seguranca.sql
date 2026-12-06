-- Migração 41: segurança das assinaturas e trava contra lançamentos fixos em dobro
-- Pode rodar mais de uma vez sem problema.

-- 1) ASSINATURAS ---------------------------------------------------------------
-- Antes: quem podia gerar documentos podia também alterar ou apagar qualquer registro de assinatura.
-- Agora: membros consultam, criam e cancelam pedidos pendentes; só o titular exclui;
-- os dados da assinatura (arquivos, hashes, código, data, evidências) só mudam pelo servidor.
drop policy if exists dono on assinaturas;
drop policy if exists assin_ver on assinaturas;
drop policy if exists assin_criar on assinaturas;
drop policy if exists assin_alterar on assinaturas;
drop policy if exists assin_excluir on assinaturas;
create policy assin_ver on assinaturas for select
  using (user_id = (select public.dono_id()) and (select public.pode('documentos','gerar')));
create policy assin_criar on assinaturas for insert
  with check (user_id = (select public.dono_id()) and (select public.pode('documentos','gerar'))
    and status = 'pendente' and assinado_em is null and arquivo_assinado is null and hash_assinado is null);
create policy assin_alterar on assinaturas for update
  using (user_id = (select public.dono_id()) and (select public.pode('documentos','gerar')))
  with check (user_id = (select public.dono_id()) and (select public.pode('documentos','gerar')));
create policy assin_excluir on assinaturas for delete
  using (user_id = (select public.dono_id()) and (select public.eh_dono()));

create or replace function public.assinaturas_protege() returns trigger language plpgsql as $$
declare papel text := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role', '');
begin
  -- o servidor (service role) e o editor SQL não têm restrição
  if papel not in ('authenticated', 'anon') then return new; end if;
  if new.user_id is distinct from old.user_id or new.token is distinct from old.token or new.codigo is distinct from old.codigo
     or new.arquivo_original is distinct from old.arquivo_original or new.hash_original is distinct from old.hash_original
     or new.arquivo_assinado is distinct from old.arquivo_assinado or new.hash_assinado is distinct from old.hash_assinado
     or new.assinado_em is distinct from old.assinado_em or new.evidencias is distinct from old.evidencias
     or new.tentativas is distinct from old.tentativas then
    raise exception 'Os dados da assinatura não podem ser alterados pelo sistema.';
  end if;
  -- situação: só pode passar de pendente para cancelado
  if new.status is distinct from old.status and not (old.status = 'pendente' and new.status = 'cancelado') then
    raise exception 'Só é possível cancelar um pedido de assinatura pendente.';
  end if;
  -- histórico: só pode acrescentar eventos, nunca apagar ou trocar os que já existem
  if jsonb_array_length(coalesce(new.eventos, '[]')) < jsonb_array_length(coalesce(old.eventos, '[]'))
     or exists (select 1 from generate_series(0, jsonb_array_length(coalesce(old.eventos, '[]')) - 1) i
                where new.eventos->i is distinct from old.eventos->i) then
    raise exception 'O histórico da assinatura não pode ser apagado nem alterado.';
  end if;
  return new;
end $$;
drop trigger if exists assinaturas_protege on assinaturas;
create trigger assinaturas_protege before update on assinaturas for each row execute function public.assinaturas_protege();

-- 2) LANÇAMENTOS FIXOS EM DOBRO ---------------------------------------------------
-- Com o sistema aberto em dois aparelhos na virada do mês, o mesmo mês de um lançamento fixo podia ser criado duas vezes.
-- Remove as cópias repetidas ainda em aberto e sem boleto (fica a paga, a com boleto ou a mais antiga) e cria a trava.
delete from lancamentos a using lancamentos b
 where a.recorrente and b.recorrente and a.grupo_id = b.grupo_id and a.parcela = b.parcela and a.id <> b.id
   and not a.pago and a.efi_charge_id is null
   and (b.pago or b.efi_charge_id is not null or (a.created_at, a.id) > (b.created_at, b.id));
do $$ begin
  create unique index if not exists lancamentos_recorrente_mes_unico on lancamentos (grupo_id, parcela) where recorrente;
exception when unique_violation then
  raise notice 'Ainda há meses de lançamento fixo repetidos e já pagos: a trava não foi criada. Confira com: select grupo_id, parcela, count(*) from lancamentos where recorrente group by 1,2 having count(*) > 1;';
end $$;

select
  (select count(*) from pg_policies where tablename = 'assinaturas') as regras_assinaturas,
  (select count(*) from pg_indexes where indexname = 'lancamentos_recorrente_mes_unico') as trava_fixos;
