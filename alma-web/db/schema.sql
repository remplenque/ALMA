-- Cuentas de Alma. Se puede correr más de una vez.
create table if not exists accounts (
  id text primary key,
  email text not null unique,
  store_name text not null,
  owner text not null,
  kind text not null check (kind in ('admin', 'local', 'demo')),
  password_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

-- Se guarda solo el resumen (SHA-256) de la llave que tiene el navegador.
create table if not exists sessions (
  token_hash text primary key,
  account_id text not null references accounts(id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists sessions_account on sessions (account_id);

-- Intentos fallidos de entrar, compartidos entre instancias del servidor.
create table if not exists login_failures (
  key text primary key,
  count integer not null,
  reset_at timestamptz not null
);
