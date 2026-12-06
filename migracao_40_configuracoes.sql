-- Migração 40: configurações do sistema, editáveis pelo administrador na aba Configurações
-- (tipos de compromisso da agenda, sistemas processuais, polos). Todos os usuários leem; só o administrador altera.
alter table escritorio add column if not exists config jsonb not null default '{}';
-- o administrador só pode alterar a coluna config (nunca o dono do escritório)
revoke update on escritorio from anon, authenticated;
grant update (config) on escritorio to authenticated;
drop policy if exists escritorio_editar on escritorio;
create policy escritorio_editar on escritorio for update using (public.eh_dono()) with check (public.eh_dono());

select id, config from escritorio;
