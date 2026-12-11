import { FavoriteButton } from "@/components/later-extras";
import { Hourglass, Lock, MailOpen, Mail, MessageCircle } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cancelMessage } from "@/lib/later";
import { useInvalidateLater, useNow } from "@/lib/hooks";
import { formatCountdown, formatWhen, remainingMs } from "@/lib/time";
import type { ChatMessage, ConversationKind } from "@/lib/types";
import { cn } from "@/lib/cn";

function Bubble({
  message,
  now,
  onCancel,
}: {
  message: ChatMessage;
  now: number;
  onCancel: (id: string) => void;
}) {
  const pending = message.status === "pending";
  const remain = pending ? remainingMs(message.sendAt, new Date(now)) : 0;
  return (
    <div className={cn("flex", message.mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[min(100%,32rem)] rounded-xl px-4 py-3 shadow-sm",
          message.mine
            ? pending
              ? "rounded-br-md border border-dashed border-warn/50 bg-raised"
              : "rounded-br-md bg-accent text-accent-fg"
            : "rounded-bl-md bg-raised text-fg",
        )}
      >
        {!message.mine && message.senderName && <p className="mb-1 text-xs font-semibold text-muted">{message.senderName}</p>}
        <p className="later-message-body whitespace-pre-wrap break-words text-sm leading-relaxed">{message.body}</p>
        <div
          className={cn(
            "mt-2 flex items-center gap-2 text-xs tabular-nums",
            message.mine && !pending ? "text-accent-fg" : "text-muted",
          )}
        >
          {pending ? (
            <>
              <Hourglass className="size-3" />
              <span>уйдёт через {formatCountdown(remain)}</span><Link to="/pending" className="hover:underline">Изменить</Link>
              <button
                type="button"
                className="ml-auto text-danger hover:underline"
                onClick={() => onCancel(message.id)}
              >
                Отменить
              </button>
            </>
          ) : (
            <><span>{formatWhen(message.sendAt, new Date(now))}</span><FavoriteButton id={message.id}/></>
          )}
        </div>
      </div>
    </div>
  );
}

function Letter({
  message,
  now,
  onCancel,
}: {
  message: ChatMessage;
  now: number;
  onCancel: (id: string) => void;
}) {
  const pending = message.status === "pending";
  const remain = pending ? remainingMs(message.sendAt, new Date(now)) : 0;
  const total = Date.parse(message.sendAt) - Date.parse(message.createdAt);
  const progress = pending && total > 0 ? Math.min(1, Math.max(0, 1 - remain / total)) : 1;

  return (
    <article
      className={cn(
        "rounded-xl border border-border bg-surface p-5 shadow-sm",
        pending && "border-dashed",
      )}
    >
      <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted">
        {pending ? (
          <>
            <Lock className="size-3.5 text-warn" />
            Запечатано · откроется {formatWhen(message.sendAt, new Date(now))}
          </>
        ) : (
          <>
            <MailOpen className="size-3.5 text-ok" />
            Открыто {formatWhen(message.sendAt, new Date(now))}
          </>
        )}
      </div>
      <p
        className={cn(
          "later-message-body whitespace-pre-wrap break-words leading-relaxed",
          pending && "text-muted",
        )}
      >
        {message.body}
      </p>
      {!pending && <FavoriteButton id={message.id}/>}
      {pending && (
        <div className="mt-5 space-y-3">
          <div className="h-1 overflow-hidden rounded-full bg-raised">
            <div
              className="h-full bg-warn transition-[width] duration-500"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-sm text-muted">
            <span className="tabular-nums">Через {formatCountdown(remain)}</span>
            <Link to="/pending" className="text-sm hover:underline">Изменить</Link>
            <Button variant="ghost" size="sm" onClick={() => onCancel(message.id)}>
              Отменить
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}

export function MessageThread({
  messages,
  kind,
}: {
  messages: ChatMessage[];
  kind: ConversationKind;
}) {
  const now = useNow(1000);
  const bottom = useRef<HTMLDivElement>(null);
  const invalidate = useInvalidateLater();

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, messages.at(-1)?.status]);

  async function onCancel(id: string) {
    if (!window.confirm("Отменить это сообщение?")) return;
    try {
      await cancelMessage({ data: { id } });
      await invalidate();
      toast.success("Отправка отменена");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не получилось отменить");
    }
  }

  if (messages.length === 0) {
    return (
      <div className="later-chat-empty">
        <div className="later-empty-card">
          <span className="later-empty-icon">{kind === "self" ? <Mail className="size-6"/> : <MessageCircle className="size-6"/>}</span>
          <h2 className="text-base font-semibold">{kind === "self" ? "Весточка в будущее" : "Начните разговор"}</h2>
          <p className="mt-2 text-sm text-muted">{kind === "self" ? "Оставьте себе мысль, напоминание или письмо, которое придёт в нужный момент." : "Напишите сообщение сейчас или выберите удобное время отправки."}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-5">
      {messages.map((message) =>
        kind === "self" ? (
          <Letter key={message.id} message={message} now={now} onCancel={onCancel} />
        ) : (
          <Bubble key={message.id} message={message} now={now} onCancel={onCancel} />
        ),
      )}
      <div ref={bottom} />
    </div>
  );
}
