import { Link } from "@tanstack/react-router";
import { CalendarClock, MessagesSquare, Mail, ArrowRight } from "lucide-react";
import { useConversations, usePending, useNow } from "@/lib/hooks";
import { formatWhen, formatCountdown } from "@/lib/time";
export function InboxOverview(){
  const conversations=useConversations(), pending=usePending(), now=useNow();
  const next=pending.data?.[0], unread=conversations.data?.reduce((n,c)=>n+c.unread,0);
  return <section className="mt-5 rounded-2xl border border-border bg-surface p-4 sm:p-5">
    <h2 className="font-display text-2xl">Ваш день</h2>
    <div className="mt-3 grid grid-cols-3 gap-2">{[{label:'Диалоги',n:conversations.data?.length,Icon:MessagesSquare},{label:'Ожидают',n:pending.data?.length,Icon:CalendarClock},{label:'Непрочитанные',n:unread,Icon:Mail}].map(({label,n,Icon})=><div key={label} className="rounded-xl border border-border bg-bg p-2 sm:p-3"><Icon className="size-4 text-muted"/><p className="mt-2 text-2xl font-semibold tabular-nums">{n??'—'}</p><p className="break-words text-xs text-muted">{label}</p></div>)}</div>
    <Link to="/pending" className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-raised p-3 text-sm hover:opacity-90"><div className="min-w-0"><span className="text-xs text-muted">Следующая отправка</span><span className="mt-1 block font-medium">{next?formatWhen(next.sendAt,new Date(now)):pending.isError?'Не удалось загрузить':pending.isPending?'Загрузка…':'Нет запланированных сообщений'}</span>{next&&<span className="block truncate text-xs text-muted">{next.kind==='self'?'Письмо себе':next.title??next.peer?.displayName??'Диалог'} · {next.body}</span>}</div><div className="shrink-0 text-right">{next&&<span className="block font-semibold tabular-nums text-warn">{formatCountdown(Date.parse(next.sendAt)-now)}</span>}<span className="inline-flex items-center gap-1 text-xs text-muted">Очередь <ArrowRight className="size-3"/></span></div></Link>
  </section>;
}
