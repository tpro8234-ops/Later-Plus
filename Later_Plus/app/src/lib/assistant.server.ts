import { runAssistant } from './assistant-core.mjs';
const active = new Set<string>();
export async function requestAssistant(messages: {role:'user'|'assistant'; content:string}[], userId:string): Promise<string> {
  if(active.has(userId)) throw new Error('Предыдущий запрос ещё выполняется.');
  active.add(userId);
  try { return await runAssistant(messages, process.env); }
  finally { active.delete(userId); }
}
