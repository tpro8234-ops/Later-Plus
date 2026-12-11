import { AssistantPanel } from "@/components/assistant-panel";
import { Send, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { DelayChip, DelayPicker } from "@/components/delay-picker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { sendMessage } from "@/lib/later";
import { useInvalidateLater } from "@/lib/hooks";
import { formatDurationLong, formatWhen } from "@/lib/time";
import type { DelayDraft, Person } from "@/lib/types";
import { useAuthGate } from "@/lib/session";
import { getScenario, scenarioDelay, restoreDraft } from "@/lib/scenarios";
import { cn } from "@/lib/cn";

type Props = {
  toUserId: string | null;
  conversationId?: string | null;
  peer?: Person | null;
  self?: boolean;
  compact?: boolean;
  defaultDelay?: DelayDraft;
  scenarioId?: string;
  onSent?: (conversationId: string) => void;
};

export function ComposeForm(props: Props) {
  const {user,sessionUser} = useAuthGate();
  const owner = sessionUser?.id ?? user?.id;
  const draftKey = owner ? `later-draft-v1:${encodeURIComponent(owner)}:${encodeURIComponent(props.conversationId && !props.peer && !props.self ? `group:${props.conversationId}` : props.self ? "self" : `person:${props.toUserId}`)}` : null;
  return <ComposeEditor key={`${draftKey}:${props.scenarioId??""}`} {...props} draftKey={draftKey}/>;
}

function ComposeEditor({
  toUserId,
  conversationId = null,
  peer,
  self,
  compact,
  defaultDelay,
  onSent,
  scenarioId,
  draftKey,
}: Props & {draftKey:string|null}) {
  const [body, setBodyState] = useState("");
  const [draftStatus,setDraftStatus] = useState("");
  const scenario = getScenario(scenarioId);
  const [aiOpen,setAiOpen] = useState(false);
  const [delay, setDelayState] = useState<DelayDraft>(
    defaultDelay ?? { mode: "timer", durationMs: 15 * 60_000 },
  );
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const invalidate = useInvalidateLater();

  function persistDraft(text:string, timing:DelayDraft) {
    if (!draftKey) return;
    try { if(text) localStorage.setItem(draftKey,JSON.stringify({body:text,delay:timing})); else localStorage.removeItem(draftKey); setDraftStatus(text?'Черновик сохранён на устройстве':''); }
    catch { setDraftStatus('Не удалось сохранить черновик'); }
  }
  function setBody(next: string | ((old:string)=>string)) {
    const text=(typeof next==='function'?next(body):next).slice(0,4000);
    setBodyState(text); persistDraft(text,delay);
  }
  function setDelay(next:DelayDraft) { setDelayState(next); persistDraft(body,next); }
  useEffect(()=>{
    if (!draftKey) return;
    try {const raw=localStorage.getItem(draftKey); if(raw){const saved=restoreDraft(raw);setBodyState(saved.body);setDelayState(saved.delay);setDraftStatus(saved.expired?'Черновик восстановлен: старая дата прошла, выберите новое время':'Черновик восстановлен');}}
    catch {setDraftStatus('Хранилище черновиков недоступно');}
  },[draftKey]);
  function applyScenario() {
    if(!scenario) return;
    if(body.trim() && !window.confirm('Заменить текущий текст шаблоном?')) return;
    const timing=scenarioDelay(scenario); setBodyState(scenario.body); setDelayState(timing); persistDraft(scenario.body,timing);
  }

  const targetLabel = self ? "себе" : peer ? `@${peer.username}` : "получателю";

  const cta = useMemo(() => {
    if (delay.mode === "now") return "Отправить сейчас";
    if (delay.mode === "timer") return `Отложить на ${formatDurationLong(delay.durationMs)}`;
    return `Запланировать на ${formatWhen(delay.atIso)}`;
  }, [delay]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    if (delay.mode === "schedule" && (!Number.isFinite(Date.parse(delay.atIso)) || Date.parse(delay.atIso) <= Date.now())) {
      toast.error("Нельзя отправить в прошлое");
      return;
    }
    setSending(true);
    try {
      const result = await sendMessage({
        data: {
          toUserId,
          conversationId,
          body: text,
          mode: delay.mode,
          durationMs: delay.mode === "timer" ? delay.durationMs : undefined,
          sendAt: delay.mode === "schedule" ? delay.atIso : undefined,
        },
      });
      setBody("");
      await invalidate();
      if (delay.mode === "now") toast.success("Отправлено");
      else if (delay.mode === "timer") {
        toast.success(`Уйдёт через ${formatDurationLong(delay.durationMs)}`);
      } else {
        toast.success(`Запланировано на ${formatWhen(delay.atIso)}`);
      }
      onSent?.(result.conversationId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось отправить");
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className={cn("space-y-4", compact && "space-y-3")}>
      {scenario && <div className="rounded-xl border border-border bg-raised/50 p-3 text-sm"><p className="font-semibold">{scenario.emoji} {scenario.title}</p><p className="text-muted mt-1">{scenario.description}</p><Button type="button" variant="secondary" size="sm" className="mt-2" onClick={applyScenario} disabled={sending}>Применить текст и время</Button></div>}
      <Textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={4000}
        disabled={sending}
        placeholder={
          self
            ? "Письмо себе. Напоминание, мысль, весточка из прошлого…"
            : `Сообщение для ${targetLabel}`
        }
        className={cn(
          self && !compact && "min-h-40 font-display text-xl leading-relaxed",
          compact && "min-h-16",
        )}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" size="sm" disabled={sending} onClick={()=>setAiOpen(true)}><Sparkles className="size-4 text-accent"/> Помочь с текстом</Button>
        <select disabled={sending} aria-label="Шаблоны сообщений" className="h-9 max-w-full rounded-md border border-border bg-surface px-2 text-sm" value="" onChange={e=>{if(e.target.value)setBody(old=>old ? (old+'\n'+e.target.value).slice(0,4000):e.target.value);}}>
          <option value="">Шаблоны…</option>
          <option value="Не забудь: ">Напоминание</option><option value="С днём рождения! Желаю тебе радости, здоровья и исполнения желаний!">Поздравление</option><option value="Привет! Хотел уточнить, всё ли в силе?">Уточнить планы</option><option value="Дорогой я из будущего, сегодня хочу рассказать тебе о…">Письмо в будущее</option>
        </select><span className="ml-auto text-xs text-muted">{body.length}/4000</span>
      </div>
      {draftStatus && <div className="flex items-center justify-between gap-2 text-xs text-muted"><span role="status">{draftStatus}</span>{body && <button type="button" disabled={sending} className="hover:underline" onClick={()=>{if(window.confirm('Удалить черновик?'))setBody('');}}>Очистить</button>}</div>}
      <AssistantPanel open={aiOpen} onOpenChange={setAiOpen} initialDraft={body} onInsert={text=>{setBody(text);setAiOpen(false);}}/>
      {compact ? (
        <>
          <div className="flex items-center gap-2">
            <DelayChip value={delay} onClick={() => setOpen(true)} />
            <Button type="submit" className="min-w-0 flex-1" disabled={sending || !body.trim()}>
              <Send className="size-4 shrink-0" />
              <span className="truncate">{sending ? "Отправляем…" : cta}</span>
            </Button>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
              <DialogTitle>Когда отправить</DialogTitle>
              <div className="mt-4">
                <DelayPicker value={delay} onChange={setDelay} />
              </div>
              <Button type="button" className="mt-4 w-full" onClick={() => setOpen(false)}>
                Готово
              </Button>
            </DialogContent>
          </Dialog>
        </>
      ) : (
        <>
          <DelayPicker value={delay} onChange={setDelay} />
          <Button type="submit" className="w-full" disabled={sending || !body.trim()} size="lg">
            <Send className="size-4" />
            {sending ? "Отправляем…" : cta}
          </Button>
        </>
      )}
    </form>
  );
}
