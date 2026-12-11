import { format, formatDistanceStrict, isSameDay, addDays } from "date-fns";
import { ru } from "date-fns/locale";

export const TIMER_MIN_MS = 5_000;
export const TIMER_MAX_MS = 24 * 60 * 60 * 1000;

export function plural(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(Math.trunc(n)) % 100;
  const d = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (d === 1) return one;
  if (d >= 2 && d <= 4) return few;
  return many;
}

export function clampTimerMs(ms: number): number {
  if (!Number.isFinite(ms)) return TIMER_MIN_MS;
  return Math.min(TIMER_MAX_MS, Math.max(TIMER_MIN_MS, Math.round(ms)));
}

export function splitDuration(ms: number): { h: number; m: number; s: number } {
  const total = Math.round(clampTimerMs(ms) / 1000);
  return {
    h: Math.floor(total / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
  };
}

export function joinDuration(h: number, m: number, s: number): number {
  return clampTimerMs(((h * 60 + m) * 60 + s) * 1000);
}

export function formatDurationShort(ms: number): string {
  const { h, m, s } = splitDuration(ms);
  const parts: string[] = [];
  if (h) parts.push(`${h} ч`);
  if (m) parts.push(`${m} мин`);
  if (s && !h) parts.push(`${s} сек`);
  if (parts.length === 0) return "5 сек";
  return parts.join(" ");
}

export function formatDurationLong(ms: number): string {
  const { h, m, s } = splitDuration(ms);
  const parts: string[] = [];
  if (h) parts.push(`${h} ${plural(h, "час", "часа", "часов")}`);
  if (m) parts.push(`${m} ${plural(m, "минута", "минуты", "минут")}`);
  if (s || parts.length === 0) {
    parts.push(`${s} ${plural(s, "секунда", "секунды", "секунд")}`);
  }
  return parts.join(" ");
}

export function isoToDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

export function formatWhen(value: string | Date, now = new Date()): string {
  const date = isoToDate(value);
  if (isSameDay(date, now)) return `сегодня в ${format(date, "HH:mm")}`;
  if (isSameDay(date, addDays(now,1))) return `завтра в ${format(date, "HH:mm")}`;
  if (isSameDay(date, addDays(now,-1))) return `вчера в ${format(date, "HH:mm")}`;
  return format(date, date.getFullYear() === now.getFullYear() ? "d MMMM, HH:mm" : "d MMMM yyyy, HH:mm", { locale: ru });
}

export function formatRelative(value: string | Date, now = new Date()): string {
  const date = isoToDate(value);
  return formatDistanceStrict(date, now, { locale: ru, addSuffix: true });
}

export function remainingMs(value: string | Date, now = new Date()): number {
  return isoToDate(value).getTime() - now.getTime();
}

export function formatCountdown(ms: number): string {
  const clamped = Math.max(0, ms);
  const total = Math.ceil(clamped / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

export { TIMER_PRESETS } from "./scenarios";
