-- Migração 42: limite de tentativas de login
-- Conta as senhas erradas por e-mail. Na 5ª seguida, a função "login" bloqueia a senha
-- e envia o link para criar uma nova. Só o servidor acessa esta tabela.
-- Pode rodar mais de uma vez sem problema.
create table if not exists login_tentativas (
  email text primary key,
  falhas int not null default 0,
  bloqueado boolean not null default false,
  bloqueado_em timestamptz,
  atualizado timestamptz not null default now()
);
alter table login_tentativas enable row level security;
revoke all on login_tentativas from anon, authenticated;

create or replace function public.login_falha(e text) returns int
language sql security definer set search_path = '' as $$
  insert into public.login_tentativas as t (email, falhas, atualizado) values (lower(e), 1, now())
  on conflict (email) do update set falhas = t.falhas + 1, atualizado = now()
  returning falhas;
$$;
create or replace function public.login_zerar(e text) returns void
language sql security definer set search_path = '' as $$
  delete from public.login_tentativas where email = lower(e);
$$;
create or replace function public.uid_por_email(e text) returns uuid
language sql security definer set search_path = '' as $$
  select id from auth.users where lower(email) = lower(e) limit 1;
$$;
revoke all on function public.login_falha(text), public.login_zerar(text), public.uid_por_email(text) from public, anon, authenticated;
grant execute on function public.login_falha(text), public.login_zerar(text), public.uid_por_email(text) to service_role;

select (select count(*) from information_schema.tables where table_name = 'login_tentativas') as tabela,
       (select count(*) from pg_proc where proname in ('login_falha','login_zerar','uid_por_email')) as funcoes;
