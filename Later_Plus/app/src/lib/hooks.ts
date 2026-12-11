import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import {
  getConversation,
  getMyProfile,
  listConversations,
  listMessages,
  listPending,
} from "@/lib/later";

export const qk = {
  profile: ["profile"] as const,
  conversations: ["conversations"] as const,
  pending: ["pending"] as const,
  conversation: (id: string) => ["conversation", id] as const,
  messages: (id: string) => ["messages", id] as const,
};

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function useMyProfile() {
  return useQuery({
    queryKey: qk.profile,
    queryFn: () => getMyProfile(),
    staleTime: 10_000,
  });
}

export function useConversations() {
  return useQuery({
    queryKey: qk.conversations,
    queryFn: () => listConversations(),
    refetchInterval: 4000,
  });
}

export function usePending() {
  return useQuery({
    queryKey: qk.pending,
    queryFn: () => listPending(),
    refetchInterval: 3000,
  });
}

export function useConversation(id: string | undefined) {
  return useQuery({
    queryKey: qk.conversation(id ?? ""),
    queryFn: () => getConversation({ data: { id: id! } }),
    enabled: Boolean(id),
  });
}

export function useMessages(id: string | undefined) {
  return useQuery({
    queryKey: qk.messages(id ?? ""),
    queryFn: () => listMessages({ data: { conversationId: id! } }),
    enabled: Boolean(id),
    refetchInterval: 3000,
  });
}

export function useInvalidateLater() {
  const qc = useQueryClient();
  return useCallback(
    () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: qk.conversations }),
        qc.invalidateQueries({ queryKey: qk.pending }),
        qc.invalidateQueries({ queryKey: ["messages"] }),
        qc.invalidateQueries({ queryKey: ["conversation"] }),
      ]),
    [qc],
  );
}

export function useSoonestPending(sendAts: string[]) {
  const qc = useQueryClient();
  const times = sendAts.map((s) => Date.parse(s)).filter((n) => n > Date.now());
  const soonest = times.length ? Math.min(...times) : null;

  useEffect(() => {
    if (soonest == null) return;
    const wait = Math.min(2_147_000_000, Math.max(0, soonest - Date.now() + 150));
    const id = window.setTimeout(() => {
      void qc.invalidateQueries({ queryKey: qk.conversations });
      void qc.invalidateQueries({ queryKey: qk.pending });
      void qc.invalidateQueries({ queryKey: ["messages"] });
    }, wait);
    return () => window.clearTimeout(id);
  }, [soonest, qc]);
}
