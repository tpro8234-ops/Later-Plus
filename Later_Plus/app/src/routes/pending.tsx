import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { PendingEditor } from "@/components/pending-editor";
import { pendingProgress, queueBucket } from "@/lib/scenarios";
import type { ChatMessage } from "@/lib/types";
import { Hourglass, Search, Pencil, Send } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { BootScreen } from "@/components/boot-screen";
import { ProfileGate } from "@/components/profile-gate";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { cancelMessage, editPendingMessage } from "@/lib/later";
import { useInvalidateLater, useNow, usePending, useSoonestPending } from "@/lib/hooks";
import { formatCountdown, formatWhen, remainingMs } from "@/lib/time";
import { useAuthGate } from "@/lib/session";

export const Route = createFileRoute("/pending")({
  beforeLoad: ({ context }) => {
    if (!context.sessionUser) throw redirect({ to: "/login" });
  },
  component: PendingPage,
});

function PendingPage() {
  const { signedIn, isPending } = useAuthGate();
  if (isPending) return <BootScreen />;
  if (!signedIn) return <RedirectToSignIn />;
  return (
    <ProfileGate>
      <Pending />
    </ProfileGate>
  );
}

function Pending() {
  const { data, isPending, isError, refetch } = usePending();
  const [search,setSearch] = useState("");
  const [filter,setFilter] = useState<"all"|"today"|"week"|"later">("all");
  const [editing,setEditing] = useState<ChatMessage|null>(null);
  const [busy,setBusy] = useState<string|null>(null);
  const now = useNow(1000);
  const invalidate = useInvalidateLater();
  useSoonestPending((data ?? []).map((m) => m.sendAt));

  async function onCancel(id: string) {
    if (busy || !window.confirm("Отменить это сообщение?")) return;
    setBusy(id);
    try {
      await cancelMessage({ data: { id } });
      await invalidate();
      toast.success("Отправка отменена");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не получилось отменить");
    } finally {setBusy(null);}
  }

  async function sendNow(item: ChatMessage) {
    if (busy || !window.confirm("Отправить это сообщение сейчас?")) return;
    setBusy(item.id);
    try { await editPendingMessage({data:{id:item.id,mode:"now"}}); await invalidate(); toast.success("Отправлено"); }
    catch (e) {toast.error(e instanceof Error?e.message:"Не удалось отправить");} finally {setBusy(null);}
  }
  const items = (data ?? []).filter(item => (filter === 'all' || queueBucket(item.sendAt,now) === filter) && `${item.body} ${item.title??''} ${item.peer?.displayName??''} ${item.peer?.username??''} ${item.kind==='self'?'письмо себе':''}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <AppShell showList={false}>
      <div className="mx-auto w-full max-w-4xl px-5 py-6">
        <h1 className="font-display text-4xl leading-tight">Ожидают отправки</h1>
        <p className="mt-2 text-sm text-muted">
          Эти сообщения ещё не видны получателю. Изменяйте текст и время, отправляйте раньше или отменяйте.
        </p>

        <div className="mt-5 rounded-2xl border border-border bg-surface p-4 space-y-3">
          <div className="flex items-center gap-2"><Search className="size-4 text-muted"/><input aria-label="Поиск в очереди" placeholder="Поиск по тексту или получателю" value={search} onChange={e=>setSearch(e.target.value)} className="min-w-0 flex-1 bg-transparent outline-none text-sm"/></div>
          <div className="flex flex-wrap gap-2">{([['all','Все'],['today','Сегодня'],['week','Следующие 6 дней'],['later','Позже']] as const).map(([key,label])=><Button key={key} variant={filter===key?'default':'secondary'} size="sm" onClick={()=>setFilter(key)}>{label} · {key==='all'?(data?.length??0):(data??[]).filter(m=>queueBucket(m.sendAt,now)===key).length}</Button>)}</div>
        </div>
        <div className="mt-6 space-y-3">
          {isError && <div className="rounded-xl border border-border p-4 text-sm text-danger">Не удалось загрузить очередь. <Button variant="secondary" size="sm" onClick={()=>void refetch()}>Повторить</Button></div>}
          {!isPending && !isError && !!data?.length && !items.length && <p className="p-6 text-center text-muted">Нет сообщений по выбранным условиям.</p>}
          {isPending &&
            Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          {!isPending && !isError && (data?.length ?? 0) === 0 && (
            <div className="rounded-2xl border border-border bg-surface px-5 py-10 text-center">
              <Hourglass className="mx-auto size-6 text-muted" />
              <p className="mt-3 text-sm text-muted">Сейчас ничего не ждёт своей очереди.</p>
              <Button className="mt-4" asChild>
                <Link to="/compose">Написать с задержкой</Link>
              </Button>
            </div>
          )}
          {items.map((item) => {
            const remain = remainingMs(item.sendAt, new Date(now));
            const title =
              item.kind === "self" ? "Письмо себе" : item.title ?? item.peer?.displayName ?? "Диалог";
            return (
              <article key={item.id} className="rounded-2xl border border-border bg-surface p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      to="/chat/$id"
                      params={{ id: item.conversationId }}
                      className="text-sm font-medium hover:underline"
                    >
                      {title}
                    </Link>
                    <p className="mt-1 text-xs text-muted">
                      {item.delayMode === "timer" ? "Таймер" : "По расписанию"} ·{" "}
                      {formatWhen(item.sendAt, new Date(now))}
                    </p>
                  </div>
                  <span className="tabular-nums text-sm text-warn">
                    {formatCountdown(remain)}
                  </span>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm text-fg">{item.body}</p>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-raised" role="progressbar" aria-label="Время ожидания" aria-valuenow={Math.floor(pendingProgress(item.createdAt,item.sendAt,now))}><div className="h-full rounded-full bg-warn transition-[width]" style={{width:`${pendingProgress(item.createdAt,item.sendAt,now)}%`}}/></div>
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <Button variant="secondary" size="sm" disabled={!!busy || remain<=0} onClick={()=>setEditing(item)}><Pencil className="size-4"/> Изменить</Button>
                  <Button variant="secondary" size="sm" disabled={!!busy || remain<=0} onClick={()=>void sendNow(item)}><Send className="size-4"/> Сейчас</Button>
                  <Button variant="ghost" size="sm" disabled={!!busy || remain<=0} onClick={() => onCancel(item.id)}>
                    Отменить
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
      {editing && <PendingEditor key={editing.id} message={editing} onClose={()=>setEditing(null)}/>}
    </AppShell>
  );
}
