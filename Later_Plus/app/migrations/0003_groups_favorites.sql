alter table conversations drop constraint if exists conversations_kind_check;
alter table conversations add constraint conversations_kind_check check (kind in ('self','direct','group'));
alter table conversations add column if not exists title text;
create table if not exists favorite_messages (
 user_id text not null, message_id text not null references messages(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(user_id,message_id)
);
