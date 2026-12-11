import { useRouteContext } from "@tanstack/react-router";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

export function useAuthGate() {
  const { sessionUser } = useRouteContext({ from: "__root__" });
  const { user, isPending } = useCurrentUserState();
  const signedIn = Boolean(user || sessionUser);
  return {
    user,
    sessionUser,
    signedIn,
    isPending: isPending && !signedIn,
  };
}
