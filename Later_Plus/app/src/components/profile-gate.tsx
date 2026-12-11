import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveMyProfile } from "@/lib/later";
import { qk, useMyProfile } from "@/lib/hooks";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useQueryClient } from "@tanstack/react-query";
import { BootScreen } from "@/components/boot-screen";

function suggestUsername(name: string | null, email: string | null): string {
  const raw = (name || email?.split("@")[0] || "user")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 16);
  const base = /^[a-z]/.test(raw) ? raw : `u${raw}`;
  return (base.length >= 3 ? base : `${base}user`).slice(0, 20);
}

export function ProfileGate({ children }: { children: ReactNode }) {
  const profile = useMyProfile();
  const user = useCurrentUser();
  const qc = useQueryClient();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile.data || profile.isPending) return;
    setUsername(suggestUsername(user?.displayName ?? null, user?.primaryEmail ?? null));
    setDisplayName(user?.displayName ?? "");
  }, [profile.data, profile.isPending, user?.displayName, user?.primaryEmail]);

  if (profile.isPending) return <BootScreen />;
  if (profile.data) return <>{children}</>;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await saveMyProfile({
        data: { username, displayName: displayName || username },
      });
      await qc.invalidateQueries({ queryKey: qk.profile });
      await qc.invalidateQueries({ queryKey: qk.conversations });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось сохранить профиль");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-5 py-10">
      <form onSubmit={onSubmit} className="w-full max-w-md space-y-6">
        <div>
          <p className="text-xs font-medium tracking-[0.2em] text-muted uppercase">Later</p>
          <h1 className="mt-3 font-display text-4xl leading-tight">Как к вам обращаться</h1>
          <p className="mt-3 text-sm text-muted">
            Юзернейм нужен, чтобы вас нашли. Его можно скинуть другу — и он напишет вам с задержкой.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="displayName">Имя</Label>
          <Input
            id="displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={40}
            placeholder="Как вас показывать"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="username">Юзернейм</Label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">
              @
            </span>
            <Input
              id="username"
              className="pl-8"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              maxLength={20}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
        </div>
        <Button type="submit" className="w-full" size="lg" disabled={saving}>
          {saving ? "Сохраняем…" : "Продолжить"}
        </Button>
      </form>
    </div>
  );
}
