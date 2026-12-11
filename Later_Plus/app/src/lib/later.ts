import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";
import { newId, toIso } from "@/lib/serialize";
import { clampTimerMs } from "@/lib/time";
import type {
  ChatMessage,
  ConversationDetail,
  ConversationKind,
  ConversationSummary,
  DelayMode,
  Person,
  Profile,
} from "@/lib/types";

const USERNAME_RE = /^[a-z][a-z0-9_]{2,19}$/;
const MAX_FUTURE_MS = 50 * 365 * 24 * 60 * 60 * 1000;

type Sql = Awaited<ReturnType<(typeof import("@/lib/db"))["getSql"]>>;

async function sqlClient(): Promise<Sql> {
  const { getSql } = await import("@/lib/db");
  return getSql();
}

function asString(value: unknown): string {
  return value == null ? "" : String(value);
}

function rowProfile(row: {
  user_id: unknown;
  username: unknown;
  display_name: unknown;
}): Profile {
  return {
    userId: asString(row.user_id),
    username: asString(row.username),
    displayName: asString(row.display_name),
  };
}

function inClause(ids: string[], startAt: number): { sql: string; params: string[] } {
  const sql = ids.map((_, i) => `$${startAt + i}`).join(", ");
  return { sql, params: ids };
}

async function getProfileByUserId(sql: Sql, userId: string): Promise<Profile | null> {
  const rows = await sql<{ user_id: string; username: string; display_name: string }>`
    select user_id, username, display_name from profiles where user_id = ${userId}
  `;
  return rows[0] ? rowProfile(rows[0]) : null;
}

async function ensureSelfConversation(sql: Sql, userId: string): Promise<string> {
  const pairKey = `self:${userId}`;
  const existing = await sql<{ id: string }>`
    select id from conversations where pair_key = ${pairKey}
  `;
  if (existing[0]) return existing[0].id;
  const id = newId();
  await sql`
    insert into conversations (id, kind, pair_key) values (${id}, 'self', ${pairKey})
  `;
  await sql`
    insert into conversation_members (conversation_id, user_id) values (${id}, ${userId})
  `;
  return id;
}

async function ensureDirectConversation(
  sql: Sql,
  me: string,
  other: string,
): Promise<string> {
  if (me === other) return ensureSelfConversation(sql, me);
  const [a, b] = me < other ? [me, other] : [other, me];
  const pairKey = `dm:${a}:${b}`;
  const existing = await sql<{ id: string }>`
    select id from conversations where pair_key = ${pairKey}
  `;
  if (existing[0]) return existing[0].id;
  const id = newId();
  await sql`
    insert into conversations (id, kind, pair_key) values (${id}, 'direct', ${pairKey})
  `;
  await sql`
    insert into conversation_members (conversation_id, user_id) values (${id}, ${me})
  `;
  await sql`
    insert into conversation_members (conversation_id, user_id) values (${id}, ${other})
  `;
  return id;
}

function assertMember(members: string[], userId: string) {
  if (!members.includes(userId)) {
    throw new Error("Разговор не найден");
  }
}

export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Profile | null> => {
    const sql = await sqlClient();
    return getProfileByUserId(sql, context.userId);
  });

export const saveMyProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      username: z.string(),
      displayName: z.string(),
    }),
  )
  .handler(async ({ context, data }): Promise<Profile> => {
    const username = data.username.trim().toLowerCase();
    const displayName = data.displayName.trim();
    if (!USERNAME_RE.test(username)) {
      throw new Error(
        "Юзернейм: латиница, 3–20 символов, начинается с буквы. Можно цифры и _",
      );
    }
    if (displayName.length < 1 || displayName.length > 40) {
      throw new Error("Имя должно быть от 1 до 40 символов");
    }
    const sql = await sqlClient();
    const taken = await sql<{ user_id: string }>`
      select user_id from profiles where lower(username) = ${username} and user_id <> ${context.userId}
    `;
    if (taken[0]) throw new Error("Этот юзернейм уже занят");
    await sql`
      insert into profiles (user_id, username, display_name)
      values (${context.userId}, ${username}, ${displayName})
      on conflict (user_id) do update set
        username = excluded.username,
        display_name = excluded.display_name
    `;
    await ensureSelfConversation(sql, context.userId);
    return { userId: context.userId, username, displayName };
  });

export const searchPeople = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ q: z.string() }))
  .handler(async ({ context, data }): Promise<Person[]> => {
    const q = data.q.trim().toLowerCase().replace(/^@/, "");
    if (q.length < 1) return [];
    const sql = await sqlClient();
    const like = `${q}%`;
    const rows = await sql<{ user_id: string; username: string; display_name: string }>`
      select user_id, username, display_name
      from profiles
      where user_id <> ${context.userId}
        and (lower(username) like ${like} or lower(display_name) like ${like})
      order by username
      limit 20
    `;
    return rows.map(rowProfile);
  });

export const getPerson = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ username: z.string() }))
  .handler(async ({ data }): Promise<Person | null> => {
    const username = data.username.trim().toLowerCase().replace(/^@/, "");
    const sql = await sqlClient();
    const rows = await sql<{ user_id: string; username: string; display_name: string }>`
      select user_id, username, display_name from profiles where lower(username) = ${username}
    `;
    return rows[0] ? rowProfile(rows[0]) : null;
  });

export const listConversations = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ConversationSummary[]> => {
    const sql = await sqlClient();
    const convos = await sql<{ id: string; kind: ConversationKind; title: string | null; created_at: unknown }>`
      select c.id, c.kind, c.title, c.created_at
      from conversations c
      join conversation_members m on m.conversation_id = c.id
      where m.user_id = ${context.userId}
    `;
    if (convos.length === 0) return [];
    const ids = convos.map((c) => c.id);
    const { sql: inSql, params: inParams } = inClause(ids, 2);

    const peers = await sql.query<{
      conversation_id: string;
      user_id: string;
      username: string;
      display_name: string;
    }>(
      `select cm.conversation_id, p.user_id, p.username, p.display_name
       from conversation_members cm
       join profiles p on p.user_id = cm.user_id
       where cm.user_id <> $1
         and cm.conversation_id in (${inSql})`,
      [context.userId, ...inParams],
    );

    const lasts = await sql.query<{
      conversation_id: string;
      body: string;
      send_at: unknown;
      is_pending: boolean;
    }>(
      `select distinct on (msg.conversation_id)
         msg.conversation_id,
         msg.body,
         msg.send_at,
         (msg.send_at > now()) as is_pending
       from messages msg
       where msg.cancelled_at is null
         and msg.conversation_id in (${inSql})
         and (msg.send_at <= now() or msg.sender_id = $1)
       order by msg.conversation_id, msg.send_at desc, msg.created_at desc`,
      [context.userId, ...inParams],
    );

    const unread = await sql.query<{ conversation_id: string; n: number }>(
      `select msg.conversation_id, count(*)::int as n
       from messages msg
       join conversations c on c.id = msg.conversation_id
       join conversation_members m
         on m.conversation_id = msg.conversation_id and m.user_id = $1
       where msg.cancelled_at is null
         and msg.send_at <= now()
         and msg.conversation_id in (${inSql})
         and (
           (c.kind in ('direct','group') and msg.sender_id <> $1)
           or c.kind = 'self'
         )
         and (m.last_read_at is null or msg.send_at > m.last_read_at)
       group by msg.conversation_id`,
      [context.userId, ...inParams],
    );

    const pending = await sql.query<{ conversation_id: string; n: number }>(
      `select conversation_id, count(*)::int as n
       from messages
       where sender_id = $1
         and cancelled_at is null
         and send_at > now()
         and conversation_id in (${inSql})
       group by conversation_id`,
      [context.userId, ...inParams],
    );

    const peerByConvo = new Map(peers.map((p) => [p.conversation_id, rowProfile(p)]));
    const lastByConvo = new Map(lasts.map((l) => [l.conversation_id, l]));
    const unreadByConvo = new Map(unread.map((u) => [u.conversation_id, Number(u.n)]));
    const pendingByConvo = new Map(pending.map((p) => [p.conversation_id, Number(p.n)]));

    const summaries: ConversationSummary[] = convos.map((c) => {
      const last = lastByConvo.get(c.id);
      return {
        id: c.id,
        kind: c.kind,
        title: c.title,
        peer: c.kind !== "direct" ? null : (peerByConvo.get(c.id) ?? null),
        lastBody: last?.body ?? null,
        lastAt: last ? toIso(last.send_at) : null,
        lastIsPending: Boolean(last?.is_pending),
        unread: unreadByConvo.get(c.id) ?? 0,
        pendingCount: pendingByConvo.get(c.id) ?? 0,
      };
    });

    summaries.sort((a, b) => {
      if (a.kind === "self" && b.kind !== "self") return -1;
      if (b.kind === "self" && a.kind !== "self") return 1;
      const at = a.lastAt ? Date.parse(a.lastAt) : 0;
      const bt = b.lastAt ? Date.parse(b.lastAt) : 0;
      return bt - at;
    });
    return summaries;
  });

export const getConversation = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ context, data }): Promise<ConversationDetail> => {
    const sql = await sqlClient();
    const rows = await sql<{ id: string; kind: ConversationKind; title: string | null }>`
      select id, kind, title from conversations where id = ${data.id}
    `;
    if (!rows[0]) throw new Error("Разговор не найден");
    const members = await sql<{ user_id: string }>`
      select user_id from conversation_members where conversation_id = ${data.id}
    `;
    const memberIds = members.map((m) => m.user_id);
    assertMember(memberIds, context.userId);
    let peer: Person | null = null;
    if (rows[0].kind === "direct") {
      const otherId = memberIds.find((id) => id !== context.userId);
      if (otherId) peer = await getProfileByUserId(sql, otherId);
    }
    return { id: rows[0].id, kind: rows[0].kind, title: rows[0].title, peer, members: memberIds };
  });

export const listMessages = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ conversationId: z.string() }))
  .handler(async ({ context, data }): Promise<ChatMessage[]> => {
    const sql = await sqlClient();
    const members = await sql<{ user_id: string }>`
      select user_id from conversation_members where conversation_id = ${data.conversationId}
    `;
    assertMember(
      members.map((m) => m.user_id),
      context.userId,
    );
    const rows = await sql<{
      id: string;
      conversation_id: string;
      sender_id: string;
      body: string;
      created_at: unknown;
      send_at: unknown;
      delay_mode: DelayMode;
      cancelled_at: unknown;
      sender_name: string;
    }>`
      select id, conversation_id, sender_id, body, created_at, send_at, delay_mode, cancelled_at,
        (select display_name from profiles where user_id = messages.sender_id) as sender_name
      from messages
      where conversation_id = ${data.conversationId}
        and cancelled_at is null
        and (send_at <= now() or sender_id = ${context.userId})
      order by send_at asc, created_at asc
    `;
    const now = Date.now();
    return rows.map((row) => {
      const sendAt = toIso(row.send_at);
      const pending = Date.parse(sendAt) > now;
      return {
        id: row.id,
        conversationId: row.conversation_id,
        senderId: row.sender_id,
        senderName: row.sender_name,
        body: row.body,
        createdAt: toIso(row.created_at),
        sendAt,
        delayMode: row.delay_mode,
        status: pending ? "pending" : "delivered",
        mine: row.sender_id === context.userId,
      };
    });
  });

export const listPending = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<(ChatMessage & { peer: Person | null; kind: ConversationKind; title?: string | null })[]> => {
    const sql = await sqlClient();
    const rows = await sql<{
      id: string;
      conversation_id: string;
      sender_id: string;
      body: string;
      created_at: unknown;
      send_at: unknown;
      delay_mode: DelayMode;
      kind: ConversationKind;
      title: string | null;
    }>`
      select msg.id, msg.conversation_id, msg.sender_id, msg.body, msg.created_at,
             msg.send_at, msg.delay_mode, c.kind, c.title
      from messages msg
      join conversations c on c.id = msg.conversation_id
      where msg.sender_id = ${context.userId}
        and msg.cancelled_at is null
        and msg.send_at > now()
      order by msg.send_at asc
    `;
    if (rows.length === 0) return [];
    const convoIds = [...new Set(rows.map((r) => r.conversation_id))];
    const { sql: inSql, params: inParams } = inClause(convoIds, 2);
    const peers = await sql.query<{
      conversation_id: string;
      user_id: string;
      username: string;
      display_name: string;
    }>(
      `select cm.conversation_id, p.user_id, p.username, p.display_name
       from conversation_members cm
       join profiles p on p.user_id = cm.user_id
       where cm.user_id <> $1
         and cm.conversation_id in (${inSql})`,
      [context.userId, ...inParams],
    );
    const peerByConvo = new Map(peers.map((p) => [p.conversation_id, rowProfile(p)]));
    return rows.map((row) => ({
      id: row.id,
      conversationId: row.conversation_id,
      senderId: row.sender_id,
      body: row.body,
      createdAt: toIso(row.created_at),
      sendAt: toIso(row.send_at),
      delayMode: row.delay_mode,
      status: "pending" as const,
      mine: true,
      kind: row.kind,
      title: row.title,
      peer: row.kind !== "direct" ? null : (peerByConvo.get(row.conversation_id) ?? null),
    }));
  });

const sendSchema = z.object({
  toUserId: z.string().nullable(),
  conversationId: z.string().nullable(),
  body: z.string(),
  mode: z.enum(["now", "timer", "schedule"]),
  durationMs: z.number().optional(),
  sendAt: z.string().optional(),
});

export const sendMessage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(sendSchema)
  .handler(async ({ context, data }): Promise<{ conversationId: string; messageId: string; sendAt: string }> => {
    const body = data.body.trim();
    if (body.length < 1) throw new Error("Напишите сообщение");
    if (body.length > 4000) throw new Error("Сообщение слишком длинное");

    const now = Date.now();
    let sendAtMs = now;
    if (data.mode === "timer") {
      if (data.durationMs == null) throw new Error("Укажите задержку");
      sendAtMs = now + clampTimerMs(data.durationMs);
    } else if (data.mode === "schedule") {
      if (!data.sendAt) throw new Error("Укажите дату и время");
      sendAtMs = Date.parse(data.sendAt);
      if (!Number.isFinite(sendAtMs)) throw new Error("Некорректная дата");
      if (sendAtMs < now - 2000) throw new Error("Нельзя отправить в прошлое");
      if (sendAtMs > now + MAX_FUTURE_MS) throw new Error("Слишком далёкая дата");
    }

    const sql = await sqlClient();
    let conversationId = data.conversationId;
    if (!conversationId) {
      if (data.toUserId == null || data.toUserId === context.userId) {
        conversationId = await ensureSelfConversation(sql, context.userId);
      } else {
        const other = await getProfileByUserId(sql, data.toUserId);
        if (!other) throw new Error("Пользователь не найден");
        conversationId = await ensureDirectConversation(sql, context.userId, data.toUserId);
      }
    } else {
      const members = await sql<{ user_id: string }>`
        select user_id from conversation_members where conversation_id = ${conversationId}
      `;
      assertMember(
        members.map((m) => m.user_id),
        context.userId,
      );
    }

    const id = newId();
    const sendAt = new Date(sendAtMs).toISOString();
    await sql`
      insert into messages (id, conversation_id, sender_id, body, send_at, delay_mode)
      values (${id}, ${conversationId}, ${context.userId}, ${body}, ${sendAt}::timestamptz, ${data.mode})
    `;
    return { conversationId, messageId: id, sendAt };
  });

export const cancelMessage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await sqlClient();
    const rows = await sql<{ id: string }>`
      update messages
      set cancelled_at = now()
      where id = ${data.id}
        and sender_id = ${context.userId}
        and cancelled_at is null
        and send_at > now()
      returning id
    `;
    if (!rows[0]) throw new Error("Сообщение уже ушло или его нельзя отменить");
    return { ok: true };
  });

export const markRead = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ conversationId: z.string() }))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const sql = await sqlClient();
    await sql`
      update conversation_members
      set last_read_at = now()
      where conversation_id = ${data.conversationId} and user_id = ${context.userId}
    `;
    return { ok: true };
  });

export const openSelfConversation = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ id: string }> => {
    const sql = await sqlClient();
    const id = await ensureSelfConversation(sql, context.userId);
    return { id };
  });

export const openDirectConversation = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ userId: z.string() }))
  .handler(async ({ context, data }): Promise<{ id: string }> => {
    if (data.userId === context.userId) {
      const sql = await sqlClient();
      return { id: await ensureSelfConversation(sql, context.userId) };
    }
    const sql = await sqlClient();
    const other = await getProfileByUserId(sql, data.userId);
    if (!other) throw new Error("Пользователь не найден");
    return { id: await ensureDirectConversation(sql, context.userId, data.userId) };
  });

export const createGroup = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ title: z.string().trim().min(1).max(80), usernames: z.array(z.string().trim().min(1).max(21)).min(1).max(50) }))
  .handler(async ({ context, data }) => {
    const sql = await sqlClient();
    const ids = new Set<string>([context.userId]);
    for (const name of new Set(data.usernames.map(n => n.toLowerCase().replace(/^@/, "")))) {
      const rows = await sql<{user_id: string}>`select user_id from profiles where lower(username) = ${name}`;
      if (!rows[0]) throw new Error(`Пользователь @${name} не найден`);
      ids.add(rows[0].user_id);
    }
    if (ids.size < 2) throw new Error("Добавьте другого участника");
    const id = newId();
    await sql`with created as (insert into conversations (id, kind, pair_key, title) values (${id}, 'group', ${'group:'+id}, ${data.title}) returning id)
      insert into conversation_members (conversation_id, user_id) select created.id, unnest(${Array.from(ids)}::text[]) from created`;
    return {id};
  });

export const listFavorites = createServerFn({method:"GET"}).middleware([authMiddleware]).handler(async ({context}) => {
  const sql = await sqlClient();
  return sql<{id:string; conversationId:string; body:string; title:string; sender:string}>`
    select m.id, m.conversation_id as "conversationId", m.body, coalesce(c.title, case when c.kind='self' then 'Письмо себе' else 'Диалог' end) as title,
    coalesce(p.display_name,'Пользователь') as sender
    from favorite_messages f join messages m on m.id=f.message_id
    join conversations c on c.id=m.conversation_id join conversation_members cm on cm.conversation_id=c.id and cm.user_id=${context.userId}
    left join profiles p on p.user_id=m.sender_id
    where f.user_id=${context.userId} and m.cancelled_at is null and m.send_at<=now() order by f.created_at desc`;
});
export const setFavorite = createServerFn({method:"POST"}).middleware([authMiddleware])
  .validator(z.object({id:z.string(), saved:z.boolean()})).handler(async ({context,data}) => {
    const sql = await sqlClient();
    if (data.saved) {
      const rows = await sql`insert into favorite_messages(user_id,message_id)
        select ${context.userId},m.id from messages m join conversation_members cm on cm.conversation_id=m.conversation_id
        where m.id=${data.id} and cm.user_id=${context.userId} and m.cancelled_at is null and m.send_at<=now()
        on conflict do nothing returning message_id`;
      return {ok:rows.length>0};
    }
    await sql`delete from favorite_messages where user_id=${context.userId} and message_id=${data.id}`;
    return {ok:true};
  });

/** Edit only the sender's still-pending message; check and update atomically. */
export const editPendingMessage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.string(), body: z.string().trim().min(1).max(4000).optional(),
    mode: z.enum(["keep", "now", "timer", "schedule"]), durationMs: z.number().optional(), sendAt: z.string().optional() }))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    let sendAt: string | null = null;
    const now = Date.now();
    if (data.mode === "now") sendAt = new Date(now).toISOString();
    if (data.mode === "timer") {
      if (data.durationMs == null) throw new Error("Укажите задержку");
      sendAt = new Date(now + clampTimerMs(data.durationMs)).toISOString();
    }
    if (data.mode === "schedule") {
      const ms = Date.parse(data.sendAt ?? "");
      if (!Number.isFinite(ms) || ms <= now || ms > now + MAX_FUTURE_MS) throw new Error("Выберите допустимую дату в будущем");
      sendAt = new Date(ms).toISOString();
    }
    const sql = await sqlClient();
    const rows = await sql<{id: string}>`
      update messages set body = coalesce(${data.body ?? null}::text, body),
        send_at = coalesce(${sendAt}::timestamptz, send_at),
        delay_mode = coalesce(${data.mode === "keep" ? null : data.mode}::text, delay_mode)
      where id = ${data.id} and sender_id = ${context.userId}
        and cancelled_at is null and send_at > now()
      returning id
    `;
    if (!rows[0]) throw new Error("Сообщение уже отправлено, отменено или недоступно");
    return { ok: true };
  });
