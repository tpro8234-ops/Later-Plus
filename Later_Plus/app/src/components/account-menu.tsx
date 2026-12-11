import { useState, useSyncExternalStore } from "react";
import { useCurrentUser, useCurrentUserState } from "@/lib/auth/use-current-user";
import { authEnabled, signOut } from "@/lib/auth/client";
import { hasGateSessionMarker } from "@/lib/auth/gate-session-marker";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useMyProfile } from "@/lib/hooks";
import { cn } from "@/lib/cn";

const subscribeToNothing = () => () => {};
const noGateSessionOnServer = () => false;

function initials(label: string) {
  const parts = label.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

export function AccountMenu({ compact = false }: { compact?: boolean }) {
  const { user, isPending } = useCurrentUserState();
  const current = useCurrentUser();
  const profile = useMyProfile();
  const [signingOut, setSigningOut] = useState(false);
  const gateSession = useSyncExternalStore(
    subscribeToNothing,
    hasGateSessionMarker,
    noGateSessionOnServer,
  );

  if (isPending) {
    return <Skeleton className={compact ? "size-10 rounded-full" : "h-10 w-40 rounded-full"} />;
  }
  if (!user || !current) return null;

  const name = profile.data?.displayName ?? current.displayName ?? current.primaryEmail ?? "Вы";
  const handle = profile.data?.username;

  return (
    <div className={cn("flex items-center gap-3", compact && "justify-center")}>
      {current.profileImageUrl ? (
        <img
          src={current.profileImageUrl}
          alt=""
          className="size-10 rounded-full object-cover"
        />
      ) : (
        <span className="grid size-10 place-items-center rounded-full bg-raised text-sm font-medium text-accent">
          {initials(name)}
        </span>
      )}
      {!compact && (
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{name}</div>
          {handle && <div className="truncate text-xs text-muted">@{handle}</div>}
        </div>
      )}
      {authEnabled && !gateSession && !compact && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={signingOut}
          onClick={() => {
            setSigningOut(true);
            void signOut().catch(() => setSigningOut(false));
          }}
        >
          {signingOut ? "Выходим…" : "Выйти"}
        </Button>
      )}
    </div>
  );
}
