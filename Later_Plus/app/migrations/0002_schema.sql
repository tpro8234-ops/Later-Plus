-- Later: delayed messages, profiles, conversations

create table if not exists profiles (
  user_id text primary key,
  username text not null unique,
  display_name text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_lower_idx on profiles (lower(username));

create table if not exists conversations (
  id text primary key,
  kind text not null check (kind in ('self', 'direct')),
  pair_key text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists conversation_members (
  conversation_id text not null references conversations(id) on delete cascade,
  user_id text not null,
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user_idx on conversation_members (user_id);

create table if not exists messages (
  id text primary key,
  conversation_id text not null references conversations(id) on delete cascade,
  sender_id text not null,
  body text not null,
  created_at timestamptz not null default now(),
  send_at timestamptz not null,
  delay_mode text not null check (delay_mode in ('now', 'timer', 'schedule')),
  cancelled_at timestamptz
);
create index if not exists messages_conversation_send_idx on messages (conversation_id, send_at);
create index if not exists messages_sender_pending_idx on messages (sender_id, send_at) where cancelled_at is null;
