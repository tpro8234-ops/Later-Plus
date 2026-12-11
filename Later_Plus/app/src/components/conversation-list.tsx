import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Hourglass, Mail } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { useConversations, useNow } from "@/lib/hooks";
import { formatCountdown, formatRelative, remainingMs } from "@/lib/time";
import type { ConversationSummary } from "@/lib/types";

function preview(text: string | null) {
  if (!text) return "Пока пусто";
  return text.length > 72 ? `${text.slice(0, 72)}…` : text;
}

function ConversationRow({
  item,
  active,
  now,
}: {
  item: ConversationSummary;
  active?: boolean;
  now: number;
}) {
  const title = item.kind === "self" ? "Письмо себе" : item.title ?? item.peer?.displayName ?? "Диалог";
  const handle = item.kind === "self" ? "напоминания и будущее" : item.kind === "group" ? "Группа" : item.peer ? `@${item.peer.username}` : "";
  const remain = item.lastIsPending && item.lastAt ? remainingMs(item.lastAt, new Date(now)) : 0;

  return (
    <Link
      to="/chat/$id"
      params={{ id: item.id }}
      className={cn(
        "flex gap-3 rounded-xl px-3 py-3 transition-colors duration-150",
        active ? "later-active-chat" : "hover:bg-raised/70",
      )}
    >
      <span
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-full",
          item.kind === "self" ? "bg-accent/10 text-accent" : "bg-raised text-fg",
        )}
      >
        {item.kind === "self" ? (
          <Mail className="size-5" />
        ) : (
          <span className="text-sm font-medium">
            {(item.title ?? item.peer?.displayName ?? "?")[0]?.toUpperCase()}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">{title}</span>
          {item.unread > 0 && (
            <Badge tone="accent" className="ml-auto">
              {item.unread}
            </Badge>
          )}
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted">{handle}</span>
        <span className="mt-1 flex items-center gap-2 text-sm text-muted">
          {item.lastIsPending ? (
            <>
              <Hourglass className="size-3.5 shrink-0 text-warn" />
              <span className="truncate">
                {preview(item.lastBody)} · {formatCountdown(remain)}
              </span>
            </>
          ) : (
            <span className="truncate">
              {preview(item.lastBody)}
              {item.lastAt ? ` · ${formatRelative(item.lastAt, new Date(now))}` : ""}
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}

export function ConversationList({ activeId }: { activeId?: string }) {
  const { data, isPending } = useConversations();
  const now = useNow(1000);
  const [search,setSearch]=useState("");

  if (isPending) {
    return (
      <div className="space-y-2 p-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-16 rounded-xl" />
        ))}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="px-6 py-10 text-sm text-muted">
        Пока нет диалогов. Напишите письмо себе или найдите человека по юзернейму.
      </div>
    );
  }

  return (
    <div className="flex flex-col p-2">
      <input aria-label="Поиск чатов" placeholder="Поиск чатов…" value={search} onChange={e=>setSearch(e.target.value)} className="mx-2 mb-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm"/>
      {data.filter(item=>`${item.title??""} ${item.peer?.displayName??""} ${item.peer?.username??""} ${item.kind==="self"?"Письмо себе":""}`.toLowerCase().includes(search.toLowerCase())).map((item) => (
        <ConversationRow key={item.id} item={item} active={item.id === activeId} now={now} />
      ))}
    </div>
  );
}
