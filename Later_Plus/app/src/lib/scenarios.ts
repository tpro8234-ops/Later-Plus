/** Human-readable suggestions; presets never send anything by themselves. */
export const TIMER_PRESETS = [
  { ms: 5_000, label: "5 сек", emoji: "⚡", hint: "Последняя проверка", description: "Несколько секунд, чтобы заметить опечатку и отменить отправку." },
  { ms: 30_000, label: "30 сек", emoji: "🫧", hint: "Передумать", description: "Небольшая пауза перед эмоциональным сообщением." },
  { ms: 60_000, label: "1 мин", emoji: "📝", hint: "Перечитать", description: "Успеть проверить важный текст перед отправкой." },
  { ms: 5 * 60_000, label: "5 мин", emoji: "☕", hint: "Перерыв", description: "Напомнить себе вернуться к работе после короткого отдыха." },
  { ms: 15 * 60_000, label: "15 мин", emoji: "✈️", hint: "Вылет", description: "Написать близким перед отключением телефона или посадкой." },
  { ms: 30 * 60_000, label: "30 мин", emoji: "🍳", hint: "Бытовые дела", description: "Напомнить о стирке, готовке или завершении небольшого дела." },
  { ms: 60 * 60_000, label: "1 час", emoji: "💼", hint: "Встреча", description: "Отправить сообщение после занятия, совещания или тренировки." },
  { ms: 3 * 60 * 60_000, label: "3 часа", emoji: "🚆", hint: "В дороге", description: "Напомнить о связи после долгой поездки." },
  { ms: 8 * 60 * 60_000, label: "8 часов", emoji: "🌙", hint: "После сна", description: "Оставить себе мысль на утро, не отвлекаясь ночью." },
  { ms: 12 * 60 * 60_000, label: "12 часов", emoji: "🌅", hint: "Полдня", description: "Перенести сообщение на другую половину суток." },
  { ms: 24 * 60 * 60_000, label: "24 часа", emoji: "📆", hint: "Завтра", description: "Проверить решение на следующий день или напомнить о деле." },
] as const;

export const SCENARIOS = [
  { id: "focus", emoji: "🎯", title: "Фокус на 25 минут", description: "Напоминание себе после учебы или работы.", target: "self", body: "Время сделать перерыв! Что удалось закончить?", minutes: 25 },
  { id: "flight", emoji: "✈️", title: "Я в самолёте", description: "Сообщение близким через 15 минут.", target: "person", body: "Я уже в самолёте. Напишу, когда приземлюсь!", minutes: 15 },
  { id: "morning", emoji: "🌤️", title: "Доброе утро", description: "Пожелание на завтра в 08:00.", target: "person", body: "Доброе утро! Пусть сегодняшний день будет замечательным ☀️", days: 1, hour: 8 },
  { id: "cooldown", emoji: "🫧", title: "Время подумать", description: "Полчаса, чтобы обдумать сложный разговор.", target: "self", body: "Проверь, что ты действительно хочешь сказать. Не торопись.", minutes: 30 },
  { id: "future", emoji: "💌", title: "Письмо в будущее", description: "Записать мысли и вернуться к ним через год.", target: "self", body: "Привет, я из прошлого! Сегодня я хочу рассказать о…", years: 1 },
  { id: "birthday", emoji: "🎂", title: "Не забыть поздравить", description: "Выбрать дату и подготовить поздравление заранее.", target: "person", body: "С днём рождения! Пусть сбудется то, о чём ты мечтаешь 🎉", days: 1, hour: 9 },
] as const;

export function getScenario(id: string | undefined) {
  return SCENARIOS.find((s) => s.id === id);
}

export function scenarioDelay(s: (typeof SCENARIOS)[number], now = new Date()): import('./types.ts').DelayDraft {
  if ('minutes' in s) return { mode: 'timer', durationMs: s.minutes * 60_000 };
  const date = new Date(now);
  if ('years' in s) date.setFullYear(date.getFullYear() + s.years);
  else { date.setDate(date.getDate() + s.days); date.setHours(s.hour, 0, 0, 0); }
  return { mode: 'schedule', atIso: date.toISOString() };
}

export function quickSchedule(kind: 'evening' | 'morning' | 'week', now = new Date()): string {
  const date = new Date(now);
  if (kind === 'evening') {
    date.setHours(20, 0, 0, 0);
    if (date <= now) date.setDate(date.getDate() + 1);
  } else {
    date.setDate(date.getDate() + (kind === 'week' ? 7 : 1));
    date.setHours(9, 0, 0, 0);
  }
  return date.toISOString();
}

export function pendingProgress(createdAt: string, sendAt: string, now: number): number {
  const start = Date.parse(createdAt), end = Date.parse(sendAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(now)) return 0;
  if (end <= start) return now >= end ? 100 : 0;
  return Math.max(0, Math.min(100, (now - start) / (end - start) * 100));
}

export function queueBucket(sendAt: string, now: number): 'today' | 'week' | 'later' {
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  const t = Date.parse(sendAt);
  if (t < end.getTime()) return 'today';
  end.setDate(end.getDate() + 6);
  return t < end.getTime() ? 'week' : 'later';
}

/** A stale scheduled draft must not silently turn into an immediate message. */
export function restoreDraft(raw: string, now = Date.now()): {body:string; delay:import('./types.ts').DelayDraft;expired:boolean} {
  const fallback: import('./types.ts').DelayDraft = {mode:'timer',durationMs:15*60_000};
  let data: unknown;
  try {data=JSON.parse(raw);} catch {data=null;}
  if (!data || typeof data !== 'object' || !('body' in data) || typeof data.body !== 'string') return {body:raw.slice(0,4000),delay:fallback,expired:false};
  const body=data.body.slice(0,4000), d='delay' in data?data.delay:null;
  if(d && typeof d==='object' && 'mode' in d){
    if(d.mode==='now')return {body,delay:{mode:'now'},expired:false};
    if(d.mode==='timer' && 'durationMs' in d && typeof d.durationMs==='number' && Number.isFinite(d.durationMs) && d.durationMs>=5000 && d.durationMs<=86400000)return {body,delay:{mode:'timer',durationMs:d.durationMs},expired:false};
    if(d.mode==='schedule' && 'atIso' in d && typeof d.atIso==='string' && Number.isFinite(Date.parse(d.atIso))) {
      return {body,delay:{mode:'schedule',atIso:d.atIso},expired:Date.parse(d.atIso)<=now};
    }
  }
  return {body,delay:fallback,expired:false};
}
