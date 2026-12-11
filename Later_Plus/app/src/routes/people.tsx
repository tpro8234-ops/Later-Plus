import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { Check, Copy, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { BootScreen } from "@/components/boot-screen";
import { ProfileGate } from "@/components/profile-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { openDirectConversation, searchPeople } from "@/lib/later";
import { useMyProfile } from "@/lib/hooks";
import { useQuery } from "@tanstack/react-query";
import { useAuthGate } from "@/lib/session";

export const Route = createFileRoute("/people")({
  beforeLoad: ({ context }) => {
    if (!context.sessionUser) throw redirect({ to: "/login" });
  },
  component: PeoplePage,
});

function PeoplePage() {
  const { signedIn, isPending } = useAuthGate();
  if (isPending) return <BootScreen />;
  if (!signedIn) return <RedirectToSignIn />;
  return (
    <ProfileGate>
      <People />
    </ProfileGate>
  );
}

function People() {
  const me = useMyProfile();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const q = query.trim();
  const people = useQuery({
    queryKey: ["people", q],
    queryFn: () => searchPeople({ data: { q } }),
    enabled: q.length >= 1,
  });

  async function copyHandle() {
    const handle = me.data?.username;
    if (!handle) return;
    try {
      await navigator.clipboard.writeText(`@${handle}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
      toast.success("Юзернейм скопирован");
    } catch {
      toast.error("Не удалось скопировать");
    }
  }

  async function openChat(userId: string) {
    try {
      const { id } = await openDirectConversation({ data: { userId } });
      void navigate({ to: "/chat/$id", params: { id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось открыть диалог");
    }
  }

  return (
    <AppShell showList={false}>
      <div className="mx-auto w-full max-w-xl px-5 py-6">
        <h1 className="font-display text-4xl leading-tight">Люди</h1>
        <p className="mt-2 text-sm text-muted">
          Найдите собеседника по юзернейму. Чтобы вам написали — поделитесь своим.
        </p>

        <div className="mt-6 rounded-2xl border border-border bg-surface p-5">
          <p className="text-xs font-medium tracking-wide text-muted uppercase">Ваш адрес</p>
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="font-display text-3xl">@{me.data?.username}</p>
            <Button variant="secondary" size="icon" onClick={() => void copyHandle()} aria-label="Скопировать">
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </Button>
          </div>
        </div>

        <div className="relative mt-6">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <Input
            className="pl-10"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по юзернейму"
            autoCapitalize="off"
          />
        </div>

        <div className="mt-3 divide-y divide-border rounded-xl border border-border bg-surface">
          {q.length < 1 && (
            <p className="px-4 py-8 text-center text-sm text-muted">Начните вводить юзернейм.</p>
          )}
          {q.length >= 1 && people.isPending && (
            <p className="px-4 py-8 text-center text-sm text-muted">Ищем…</p>
          )}
          {q.length >= 1 && !people.isPending && (people.data?.length ?? 0) === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted">Никого не нашли.</p>
          )}
          {(people.data ?? []).map((person) => (
            <button
              key={person.userId}
              type="button"
              onClick={() => void openChat(person.userId)}
              className="flex w-full items-center justify-between px-4 py-4 text-left hover:bg-raised"
            >
              <span>
                <span className="block text-sm font-medium">{person.displayName}</span>
                <span className="text-xs text-muted">@{person.username}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
