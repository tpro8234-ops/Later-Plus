import { Extras } from "@/components/later-extras";
import { AssistantPanel } from "@/components/assistant-panel";
import { Link, useRouterState } from "@tanstack/react-router";
import { Clock, Mail, PenLine, Search, MessagesSquare, Sparkles } from "lucide-react";
import { useState, type ReactNode } from "react";
import { AccountMenu } from "@/components/account-menu";
import { ConversationList } from "@/components/conversation-list";
import { cn } from "@/lib/cn";
import { usePending } from "@/lib/hooks";

const NAV = [
  { to: "/", label: "Чаты", icon: MessagesSquare, exact: true },
  { to: "/compose", label: "Написать", icon: PenLine, exact: false },
  { to: "/pending", label: "Ожидают", icon: Clock, exact: false },
  { to: "/people", label: "Люди", icon: Search, exact: false },
] as const;

function NavLinks({ compact }: { compact?: boolean }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const pending = usePending();
  const waiting = pending.data?.length ?? 0;

  return (
    <>
      {NAV.map((item) => {
        const Icon = item.icon;
        const active = item.exact ? (pathname === item.to || pathname.startsWith("/chat/")) : pathname.startsWith(item.to);
        return (
          <Link
            key={item.to}
            to={item.to}
            className={cn(
              "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150",
              compact && "flex-col gap-1 px-2 py-2 text-xs",
              active ? "bg-raised text-fg" : "text-muted hover:bg-raised/60 hover:text-fg",
            )}
          >
            <Icon className="size-5" />
            {item.label}
            {item.to === "/pending" && waiting > 0 && (
              <span
                className={cn(
                  "min-w-4 rounded-full bg-accent px-1 text-center text-xs leading-4 text-accent-fg",
                  compact ? "absolute top-1 right-3" : "ml-auto",
                )}
              >
                {waiting}
              </span>
            )}
          </Link>
        );
      })}
    </>
  );
}

export function AppShell({
  children,
  activeConversationId,
  showList,
  fill,
}: {
  children: ReactNode;
  activeConversationId?: string;
  showList?: boolean;
  fill?: boolean;
}) {
  const listVisible = showList ?? true;
  const [assistantOpen,setAssistantOpen] = useState(false);

  return (
    <div className={cn("later-shell text-fg", fill ? "h-dvh overflow-hidden" : "min-h-dvh")}>
      <div className={cn("later-workspace mx-auto flex", fill ? "h-full" : "min-h-dvh")}>
        <aside className="later-sidebar hidden w-72 shrink-0 flex-col border-r md:flex lg:w-80">
          <div className="flex items-center gap-2 px-5 py-5">
            <span className="later-brand-mark"><Mail className="size-5" /></span>
            <span className="text-xl font-semibold tracking-tight leading-none">Later <span className="text-sm font-sans text-muted">Plus</span></span>
          </div>
          <nav className="grid grid-cols-2 gap-1 px-3">
            <NavLinks />
            <button type="button" onClick={()=>setAssistantOpen(true)} className="col-span-2 flex items-center gap-3 rounded-lg border border-border bg-raised px-3 py-3 text-sm text-fg"><Sparkles className="size-5"/> Later AI</button>
          </nav>
          {listVisible && (
            <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
              <ConversationList activeId={activeConversationId} />
            </div>
          )}
          <div className="mt-auto border-t border-border px-3 py-3">
            <AccountMenu />
          </div>
        </aside>

        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col pb-20 md:pb-0",
            fill && "min-h-0 overflow-hidden",
          )}
        >
          <div className="later-topbar shrink-0 border-b border-border px-4 py-1"><div className="border-b border-border py-2 md:hidden"><AccountMenu/></div><Extras compact /></div>
          {children}
        </div>
      </div>

      <nav className="bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/95 px-2 pt-1 md:hidden">
        <div className="grid grid-cols-5">
          <NavLinks compact />
          <button type="button" onClick={()=>setAssistantOpen(true)} className="flex flex-col items-center gap-1 py-2 text-xs text-accent"><Sparkles className="size-5"/> ИИ</button>
        </div>
      </nav>
      <AssistantPanel open={assistantOpen} onOpenChange={setAssistantOpen}/>
    </div>
  );
}
