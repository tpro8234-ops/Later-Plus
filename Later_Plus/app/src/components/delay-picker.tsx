import { CalendarClock, Timer } from "lucide-react";
import { useMemo } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { format, isBefore, startOfDay } from "date-fns";
import { ru } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/cn";
import {
  TIMER_PRESETS,
  clampTimerMs,
  formatDurationLong,
  formatWhen,
  joinDuration,
  splitDuration,
} from "@/lib/time";
import { quickSchedule } from "@/lib/scenarios";
import type { DelayDraft } from "@/lib/types";

type Props = {
  value: DelayDraft;
  onChange: (value: DelayDraft) => void;
};

function Stepper({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
}) {
  return (
    <div className="flex flex-1 flex-col items-center gap-2">
      <button
        type="button"
        className="flex size-11 items-center justify-center rounded-md bg-raised text-lg text-fg hover:bg-border"
        onClick={() => onChange(Math.min(max, value + 1))}
        aria-label={`Больше: ${label}`}
      >
        +
      </button>
      <input aria-label={label} type="number" min={min} max={max} value={value}
        onKeyDown={e=>{if(e.key==="Enter")e.preventDefault();}}
        onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n)) onChange(Math.max(min, Math.min(max, Math.trunc(n)))); }}
        className="w-16 rounded-md border border-border bg-surface p-1 text-center font-display text-2xl tabular-nums" />
      <div className="text-xs text-muted">{label}</div>
      <button
        type="button"
        className="flex size-11 items-center justify-center rounded-md bg-raised text-lg text-fg hover:bg-border"
        onClick={() => onChange(Math.max(min, value - 1))}
        aria-label={`Меньше: ${label}`}
      >
        −
      </button>
    </div>
  );
}

export function DelayPicker({ value, onChange }: Props) {
  const mode = value.mode;
  const parts = splitDuration(value.mode === "timer" ? value.durationMs : 15 * 60_000);
  const scheduleDate = value.mode === "schedule" ? new Date(value.atIso) : null;
  const timeValue = scheduleDate ? format(scheduleDate, "HH:mm") : "09:00";

  const summary = useMemo(() => {
    if (value.mode === "now") return "Отправится сразу";
    if (value.mode === "timer") return `Отправится через ${formatDurationLong(value.durationMs)}`;
    return `Отправится ${formatWhen(value.atIso)}`;
  }, [value]);

  function setTimer(ms: number) {
    onChange({ mode: "timer", durationMs: clampTimerMs(ms) });
  }

  function setSchedule(date: Date, time: string) {
    if (!/^\d{2}:\d{2}$/.test(time)) return;
    const [h, m] = time.split(":").map(Number);
    const next = new Date(date);
    next.setHours(h || 0, m || 0, 0, 0);
    onChange({ mode: "schedule", atIso: next.toISOString() });
  }

  function defaultScheduleIso(): string {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return d.toISOString();
  }

  return (
    <div className="space-y-4">
      <Tabs
        value={mode}
        onValueChange={(next) => {
          if (next === "now") onChange({ mode: "now" });
          else if (next === "timer") {
            setTimer(value.mode === "timer" ? value.durationMs : 15 * 60_000);
          } else {
            onChange({
              mode: "schedule",
              atIso: value.mode === "schedule" ? value.atIso : defaultScheduleIso(),
            });
          }
        }}
      >
        <TabsList>
          <TabsTrigger value="now">Сейчас</TabsTrigger>
          <TabsTrigger value="timer">
            <Timer className="size-3.5" />
            Таймер
          </TabsTrigger>
          <TabsTrigger value="schedule">
            <CalendarClock className="size-3.5" />
            План
          </TabsTrigger>
        </TabsList>

        <TabsContent value="now">
          <p className="text-sm text-muted">Сообщение уйдёт сразу, как только вы нажмёте отправку.</p>
        </TabsContent>

        <TabsContent value="timer" className="space-y-5">
          <p className="text-center font-display text-3xl leading-tight text-fg">
            {formatDurationLong(value.mode === "timer" ? value.durationMs : 15 * 60_000)}
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {TIMER_PRESETS.map((preset) => {
              const active = value.mode === "timer" && value.durationMs === preset.ms;
              return (
                <button key={preset.ms} type="button" aria-pressed={active} title={preset.description}
                  onClick={() => setTimer(preset.ms)}
                  className={cn("rounded-xl border p-2.5 text-left transition-colors", active ? "border-accent bg-accent/10" : "border-border bg-surface hover:bg-raised")}>
                  <span className="block text-lg" aria-hidden="true">{preset.emoji}</span>
                  <span className="block text-sm font-semibold text-fg">{preset.label}</span>
                  <span className="block text-xs text-muted">{preset.hint}</span>
                </button>
              );
            })}
          </div>
          {value.mode === "timer" && (() => {
            const duration = value.mode === "timer" ? value.durationMs : 0;
            const preset = TIMER_PRESETS.find(p => p.ms === duration);
            return <div className="rounded-xl border border-border bg-raised/50 p-3 text-sm text-muted">
              <p className="mb-1 font-medium text-fg">{preset ? `${preset.emoji} ${preset.hint}` : "⏱️ Свой интервал"}</p>
              {preset?.description ?? "Выберите точное количество часов, минут и секунд для своей ситуации."}
            </div>;
          })()}
          <div className="rounded-xl bg-raised px-2 py-4">
            <div className="flex items-start justify-between gap-2">
              <Stepper
                label="часов"
                value={parts.h}
                min={0}
                max={24}
                onChange={(h) => setTimer(joinDuration(h, parts.m, parts.s))}
              />
              <Stepper
                label="минут"
                value={parts.m}
                min={0}
                max={59}
                onChange={(m) => setTimer(joinDuration(parts.h, m, parts.s))}
              />
              <Stepper
                label="секунд"
                value={parts.s}
                min={0}
                max={59}
                onChange={(s) => setTimer(joinDuration(parts.h, parts.m, s))}
              />
            </div>
            <p className="mt-3 text-center text-xs text-faint">От 5 секунд до 24 часов</p>
          </div>
        </TabsContent>

        <TabsContent value="schedule" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {([['evening', '🌆 Ближайшие 20:00'], ['morning', '🌅 Завтра 09:00'], ['week', '📅 Через неделю']] as const).map(([kind, label]) => <Button key={kind} type="button" variant="secondary" size="sm" onClick={() => onChange({mode:'schedule', atIso:quickSchedule(kind)})}>{label}</Button>)}
          </div>
          <div className="flex justify-center">
            <DayPicker
              key={scheduleDate ? `${scheduleDate.getFullYear()}-${scheduleDate.getMonth()}` : 'calendar'}
              defaultMonth={scheduleDate ?? new Date()}
              startMonth={startOfDay(new Date())}
              endMonth={new Date(new Date().getFullYear()+50,11,31)}
              captionLayout="dropdown"
              mode="single"
              locale={ru}
              weekStartsOn={1}
              selected={scheduleDate ?? undefined}
              onSelect={(date) => {
                if (!date) return;
                setSchedule(date, timeValue);
              }}
              disabled={{ before: startOfDay(new Date()) }}
              className="text-sm"
            />
          </div>
          <div className="flex items-center gap-3">
            <label className="text-sm text-muted" htmlFor="send-time">
              Время
            </label>
            <input
              id="send-time"
              type="time"
              value={timeValue}
              onChange={(e) => {
                const base = scheduleDate ?? new Date();
                setSchedule(base, e.target.value);
              }}
              className="h-11 flex-1 rounded-md border border-border bg-raised px-3 text-sm text-fg outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
            />
          </div>
          {scheduleDate && isBefore(scheduleDate, new Date()) && (
            <p className="text-sm text-danger">Нельзя выбрать момент в прошлом.</p>
          )}
        </TabsContent>
      </Tabs>

      <div className="rounded-lg border border-border bg-raised/60 px-4 py-3 text-sm text-muted">
        {summary}
      </div>
    </div>
  );
}

export function DelayChip({
  value,
  onClick,
}: {
  value: DelayDraft;
  onClick?: () => void;
}) {
  const label =
    value.mode === "now"
      ? "Сейчас"
      : value.mode === "timer"
        ? formatDurationLong(value.durationMs)
        : formatWhen(value.atIso);
  return (
    <Button type="button" variant="secondary" size="sm" onClick={onClick}>
      <Timer className="size-3.5" />
      {label}
    </Button>
  );
}
