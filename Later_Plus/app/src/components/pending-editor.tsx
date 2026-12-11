import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DelayPicker } from "@/components/delay-picker";
import { editPendingMessage } from "@/lib/later";
import { useInvalidateLater } from "@/lib/hooks";
import { formatWhen } from "@/lib/time";
import type { ChatMessage, DelayDraft } from "@/lib/types";

export function PendingEditor({ message, onClose }: {message: ChatMessage; onClose: () => void}) {
  const [body, setBody] = useState(message.body);
  const [changeTime, setChangeTime] = useState(false);
  const [delay, setDelay] = useState<DelayDraft>({mode:"schedule",atIso:message.sendAt});
  const [busy, setBusy] = useState(false);
  const invalidate = useInvalidateLater();
  async function save() {
    if (busy || !body.trim()) return;
    if (changeTime && delay.mode === 'now' && !window.confirm('Отправить сообщение прямо сейчас? Отменить после отправки нельзя.')) return;
    if (changeTime && delay.mode === 'schedule' && Date.parse(delay.atIso) <= Date.now()) { toast.error('Выберите время в будущем'); return; }
    setBusy(true);
    try {
      await editPendingMessage({data:{id:message.id,body,mode:changeTime ? delay.mode : 'keep',durationMs:changeTime && delay.mode==='timer' ? delay.durationMs : undefined,sendAt:changeTime && delay.mode==='schedule' ? delay.atIso : undefined}});
      await invalidate(); toast.success('Сообщение обновлено'); onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Не удалось сохранить'); }
    finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={v=>{if(!v && !busy) onClose();}}><DialogContent className="max-w-xl">
    <DialogTitle>Редактирование отправки</DialogTitle>
    <DialogDescription>До отправки: {formatWhen(message.sendAt)}. Получатель ещё не видит сообщение.</DialogDescription>
    <div className="mt-4 space-y-4">
      <Textarea aria-label="Текст сообщения" value={body} onChange={e=>setBody(e.target.value)} maxLength={4000} className="min-h-28" disabled={busy}/>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={changeTime} onChange={e=>setChangeTime(e.target.checked)} disabled={busy}/> Изменить время отправки</label>
      {changeTime && <DelayPicker value={delay} onChange={setDelay}/>}
      <Button className="w-full" disabled={busy || !body.trim()} onClick={()=>void save()}>{busy?'Сохранение…':changeTime && delay.mode==='now'?'Отправить сейчас':'Сохранить изменения'}</Button>
    </div>
  </DialogContent></Dialog>;
}
