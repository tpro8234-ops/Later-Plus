import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { Mail, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { BootScreen } from "@/components/boot-screen";
import { ComposeForm } from "@/components/compose-form";
import { ProfileGate } from "@/components/profile-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { searchPeople } from "@/lib/later";
import { useMyProfile } from "@/lib/hooks";
import { useQuery } from "@tanstack/react-query";
import type { Person } from "@/lib/types";
import { getScenario } from "@/lib/scenarios";
import { cn } from "@/lib/cn";
import { useAuthGate } from "@/lib/session";

export const Route = createFileRoute("/compose")({
  validateSearch: (search: Record<string,unknown>): {scenario?:string} => ({scenario: typeof search.scenario === "string" && getScenario(search.scenario) ? search.scenario : undefined}),
  beforeLoad: ({ context }) => {
    if (!context.sessionUser) throw redirect({ to: "/login" });
  },
  component: ComposePage,
});

function ComposePage() {
  const { signedIn, isPending } = useAuthGate();
  if (isPending) return <BootScreen />;
  if (!signedIn) return <RedirectToSignIn />;
  return (
    <ProfileGate>
      <ComposeScreen />
    </ProfileGate>
  );
}

function ComposeScreen() {
  const {scenario} = Route.useSearch();
  return <Compose key={scenario??"default"} scenarioId={scenario}/>;
}
function Compose({scenarioId}:{scenarioId?:string}) {
  const navigate = useNavigate();
  const me = useMyProfile();
  const [target, setTarget] = useState<"self" | "person">(getScenario(scenarioId)?.target ?? "self");
  const [query, setQuery] = useState("");
  const [peer, setPeer] = useState<Person | null>(null);
  const q = query.trim();

  const people = useQuery({
    queryKey: ["people", q],
    queryFn: () => searchPeople({ data: { q } }),
    enabled: target === "person" && q.length >= 1,
  });

  const self = target === "self";
  const ready = self || Boolean(peer);

  const hint = useMemo(() => {
    if (self) return "Письмо себе. Можно перечитать его до отправки; в выбранный момент оно станет доставленным.";
    if (peer) return `Сообщение для @${peer.username}. До времени отправки его не видно.`;
    return "Найдите человека по юзернейму или имени.";
  }, [self, peer]);

  return (
    <AppShell showList={false}>
      <div className="mx-auto w-full max-w-xl px-5 py-6">
        <h1 className="font-display text-4xl leading-tight">Новое сообщение</h1>
        <p className="mt-2 text-sm text-muted">{hint}</p>

        <div className="mt-6 grid grid-cols-2 gap-2 rounded-lg bg-raised p-1">
          <button
            type="button"
            onClick={() => {
              setTarget("self");
              setPeer(null);
            }}
            className={cn(
              "flex h-11 items-center justify-center gap-2 rounded-md text-sm font-medium",
              self ? "bg-surface text-fg shadow-sm" : "text-muted",
            )}
          >
            <Mail className="size-4" />
            Себе
          </button>
          <button
            type="button"
            onClick={() => setTarget("person")}
            className={cn(
              "flex h-11 items-center justify-center gap-2 rounded-md text-sm font-medium",
              !self ? "bg-surface text-fg shadow-sm" : "text-muted",
            )}
          >
            <Search className="size-4" />
            Кому-то
          </button>
        </div>

        {target === "person" && (
          <div className="mt-4 space-y-2">
            {peer ? (
              <div className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3">
                <div>
                  <div className="text-sm font-medium">{peer.displayName}</div>
                  <div className="text-xs text-muted">@{peer.username}</div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setPeer(null)}>
                  Сменить
                </Button>
              </div>
            ) : (
              <>
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Юзернейм или имя"
                  autoCapitalize="off"
                />
                <div className="space-y-1">
                  {(people.data ?? []).map((person) => (
                    <button
                      key={person.userId}
                      type="button"
                      onClick={() => setPeer(person)}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left hover:bg-raised"
                    >
                      <span>
                        <span className="block text-sm font-medium">{person.displayName}</span>
                        <span className="text-xs text-muted">@{person.username}</span>
                      </span>
                    </button>
                  ))}
                  {q.length >= 1 && people.data?.length === 0 && !people.isPending && (
                    <p className="px-1 py-3 text-sm text-muted">
                      Никого не нашли. Ваш юзернейм — @{me.data?.username}. Скиньте его другу.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {ready && (
          <div className="mt-6">
            <ComposeForm
              scenarioId={scenarioId}
              self={self}
              toUserId={self ? null : peer?.userId ?? null}
              peer={peer}
              onSent={(id) => {
                void navigate({ to: "/chat/$id", params: { id } });
              }}
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
