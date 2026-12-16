-- Verificação em duas etapas (código do aplicativo autenticador no celular)
-- Quem ativou as duas etapas só lê e grava dados depois de digitar o código.
-- Só a senha não basta: o próprio banco recusa, mesmo que alguém pule a tela do código.
-- Quem ainda não ativou continua entrando só com a senha.
-- Pode rodar mais de uma vez.

-- verdadeiro quando a sessão já passou pelo código, ou quando a pessoa não ativou as duas etapas
create or replace function public.mfa_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
$$;
revoke all on function public.mfa_ok() from public;
grant execute on function public.mfa_ok() to anon, authenticated, service_role;

-- todas as tabelas do sistema (as que têm regras de acesso)
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and rowsecurity loop
    execute format('drop policy if exists duas_etapas on public.%I', t);
    execute format('create policy duas_etapas on public.%I as restrictive for all to authenticated using ((select public.mfa_ok())) with check ((select public.mfa_ok()))', t);
  end loop;
end $$;

-- arquivos (modelos de documentos e documentos de assinatura)
drop policy if exists duas_etapas on storage.objects;
create policy duas_etapas on storage.objects as restrictive for all to authenticated
  using ((select public.mfa_ok())) with check ((select public.mfa_ok()));

-- funções do servidor que conferem se quem chamou é o titular (usuários, boletos) também exigem o código
create or replace function public.eh_dono() returns boolean
language sql stable security definer set search_path = public as $$
  select public.mfa_ok() and exists (select 1 from escritorio where dono_id = auth.uid())
$$;
