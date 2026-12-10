-- Migração 49: assinatura — vários documentos num só link (cada um com PDF e registro próprios),
-- fotos de identificação e código de confirmação por e-mail.
-- As colunas exige_* e signatario_email já podem existir; os "if not exists" deixam rodar de novo sem erro.
alter table assinaturas add column if not exists exige_selfie boolean not null default false;
alter table assinaturas add column if not exists exige_doc boolean not null default false;
alter table assinaturas add column if not exists exige_codigo boolean not null default false;
alter table assinaturas add column if not exists signatario_email text;
alter table assinaturas add column if not exists lote uuid;                 -- documentos enviados juntos no mesmo link
alter table assinaturas add column if not exists ordem int not null default 0;
alter table assinaturas add column if not exists codigo_email_hash text;    -- só o hash do código de 6 números
alter table assinaturas add column if not exists codigo_email_expira timestamptz;
alter table assinaturas add column if not exists codigo_email_enviado timestamptz;
create index if not exists assinaturas_lote_idx on assinaturas (lote);
