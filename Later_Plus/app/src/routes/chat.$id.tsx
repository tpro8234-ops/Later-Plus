import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ChevronLeft, Mail, Users, MessageCircle } from "lucide-react";
import { useEffect } from "react";
import { AppShell } from "@/components/app-shell";
import { BootScreen } from "@/components/boot-screen";
import { ComposeForm } from "@/components/compose-form";
import { MessageThread } from "@/components/message-thread";
import { ProfileGate } from "@/components/profile-gate";
import { Skeleton } from "@/components/ui/skeleton";
import { RedirectToSignIn } from "@/lib/auth/gates";
import {
  useConversation,
  useInvalidateLater,
  useMessages,
  useSoonestPending,
} from "@/lib/hooks";
import { markRead } from "@/lib/later";
import { useAuthGate } from "@/lib/session";

export const Route = createFileRoute("/chat/$id")({
  beforeLoad: ({ context }) => {
    if (!context.sessionUser) throw redirect({ to: "/login" });
  },
  component: ChatPage,
});

function ChatPage() {
  const { signedIn, isPending } = useAuthGate();
  if (isPending) return <BootScreen />;
  if (!signedIn) return <RedirectToSignIn />;
  return (
    <ProfileGate>
      <Chat />
    </ProfileGate>
  );
}

function Chat() {
  const { id } = Route.useParams();
  const convo = useConversation(id);
  const messages = useMessages(id);
  const invalidate = useInvalidateLater();

  useSoonestPending((messages.data ?? []).filter((m) => m.status === "pending").map((m) => m.sendAt));

  useEffect(() => {
    if (!id) return;
    void markRead({ data: { conversationId: id } }).then(() => invalidate());
  }, [id, messages.data?.length, invalidate]);

  const title =
    convo.data?.kind === "self"
      ? "Письмо себе"
      : convo.data?.title ?? convo.data?.peer?.displayName ?? "Диалог";
  const subtitle =
    convo.data?.kind === "self"
      ? "Откроется в выбранный момент"
      : convo.data?.kind === "group" ? `Участников: ${convo.data.members.length}`
      : convo.data?.peer
        ? `@${convo.data.peer.username}`
        : "";

  return (
    <AppShell activeConversationId={id} fill>
      <header className="later-chat-header flex items-center gap-3 border-b border-border px-4 py-3">
        <Link
          to="/"
          className="flex size-11 items-center justify-center rounded-md text-muted hover:bg-raised hover:text-fg md:hidden"
        >
          <ChevronLeft className="size-5" />
          <span className="sr-only">Назад</span>
        </Link>
        <span className="later-brand-mark">{convo.data?.kind === "self" ? <Mail className="size-5"/> : convo.data?.kind === "group" ? <Users className="size-5"/> : <MessageCircle className="size-5"/>}</span>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold leading-tight">{title}</h1>
          <p className="truncate text-xs text-muted">{subtitle}</p>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="later-chat-wallpaper min-h-0 flex-1 overflow-y-auto">
          {convo.isPending || messages.isPending ? (
            <div className="space-y-3 p-4">
              <Skeleton className="h-24 w-full rounded-2xl" />
              <Skeleton className="h-16 w-2/3 rounded-2xl" />
            </div>
          ) : convo.isError ? (
            <p className="later-empty-card mx-auto mt-8 text-sm">
              {convo.error instanceof Error ? convo.error.message : "Разговор не найден"}
            </p>
          ) : (
            <MessageThread
              messages={messages.data ?? []}
              kind={convo.data?.kind ?? "direct"}
            />
          )}
        </div>
        {convo.data && (
          <div className="later-composer border-t border-border px-4 py-3">
            <ComposeForm
              compact
              defaultDelay={{ mode: "now" }}
              self={convo.data.kind === "self"}
              toUserId={convo.data.kind === "self" ? null : (convo.data.peer?.userId ?? null)}
              conversationId={convo.data.id}
              peer={convo.data.peer}
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
