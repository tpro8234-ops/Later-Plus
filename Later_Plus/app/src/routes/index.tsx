import { toast } from "sonner";
import { InboxOverview } from "@/components/inbox-overview";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { Mail, PenLine, ArrowUpRight, CalendarClock } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { BootScreen } from "@/components/boot-screen";
import { ConversationList } from "@/components/conversation-list";
import { ProfileGate } from "@/components/profile-gate";
import { Button } from "@/components/ui/button";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { openSelfConversation } from "@/lib/later";
import { SCENARIOS } from "@/lib/scenarios";
import { useAuthGate } from "@/lib/session";

export const Route = createFileRoute("/")({
  beforeLoad: ({ context }) => {
    if (!context.sessionUser) throw redirect({ to: "/login" });
  },
  component: Home,
});

function Home() {
  const { signedIn, isPending } = useAuthGate();
  if (isPending) return <BootScreen />;
  if (!signedIn) return <RedirectToSignIn />;
  return (
    <ProfileGate>
      <Inbox />
    </ProfileGate>
  );
}

function Inbox() {
  const navigate = useNavigate();
  async function writeSelf() {
    const { id } = await openSelfConversation();
    void navigate({ to: "/chat/$id", params: { id } });
  }
  return <AppShell>
    <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-8 sm:py-8">
      <section className="later-hero relative overflow-hidden rounded-2xl border border-border p-5 sm:p-8">
        <div className="relative z-10 max-w-xl">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-muted"><CalendarClock className="size-4"/> Later Plus · Время имеет значение</p>
          <h1 className="font-display text-4xl leading-tight sm:text-5xl">Напиши сейчас.<br/>В нужный момент.</h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">Сообщения, напоминания и письма в будущее. Выбирайте не только что сказать, но и когда.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild><Link to="/compose" search={{scenario:undefined}}><PenLine className="size-4"/> Новое сообщение</Link></Button>
            <Button variant="secondary" onClick={()=>void writeSelf().catch(()=>toast.error('Не удалось открыть письмо себе'))}><Mail className="size-4"/> Письмо себе</Button>
          </div>
        </div>
      </section>
      <InboxOverview />
      <section className="mt-8">
        <div className="flex items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-widest text-muted">Быстрый старт</p><h2 className="mt-1 font-display text-3xl">Что вы хотите сделать?</h2></div></div>
        <p className="mt-1 text-sm text-muted">Выберите ситуацию, затем отредактируйте текст и время. Ничего не отправится без вашего подтверждения.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {SCENARIOS.map(s=><Link key={s.id} to="/compose" search={{scenario:s.id}} className="group rounded-xl border border-border bg-surface p-4 transition-colors hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <div className="flex items-center justify-between"><span className="grid size-11 place-items-center rounded-xl bg-raised text-2xl" aria-hidden="true">{s.emoji}</span><ArrowUpRight className="size-4 text-muted group-hover:text-fg"/></div>
            <h3 className="mt-3 font-semibold text-fg">{s.title}</h3><p className="mt-1 text-sm text-muted">{s.description}</p>
            <p className="mt-3 text-xs font-medium text-muted">{s.target==='self'?'Для себя':'Для другого человека'}</p>
          </Link>)}
        </div>
      </section>
      <section className="mt-8 md:hidden"><h2 className="font-display text-2xl">Диалоги</h2><ConversationList/></section>
    </main>
  </AppShell>;
}
