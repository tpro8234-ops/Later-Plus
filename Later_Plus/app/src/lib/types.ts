export type DelayMode = "now" | "timer" | "schedule";
export type ConversationKind = "self" | "direct" | "group";
export type MessageStatus = "pending" | "delivered" | "cancelled";

export type Profile = {
  userId: string;
  username: string;
  displayName: string;
};

export type Person = Profile;

export type ConversationSummary = {
  id: string;
  kind: ConversationKind;
  title?: string | null;
  peer: Person | null;
  lastBody: string | null;
  lastAt: string | null;
  lastIsPending: boolean;
  unread: number;
  pendingCount: number;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  senderName?: string;
  body: string;
  createdAt: string;
  sendAt: string;
  delayMode: DelayMode;
  status: MessageStatus;
  mine: boolean;
};

export type ConversationDetail = {
  id: string;
  kind: ConversationKind;
  title?: string | null;
  peer: Person | null;
  members: string[];
};

export type DelayDraft =
  | { mode: "now" }
  | { mode: "timer"; durationMs: number }
  | { mode: "schedule"; atIso: string };
