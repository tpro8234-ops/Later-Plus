export function runAssistant(messages: {role:'user'|'assistant';content:string}[], env: Record<string,string|undefined>, fetcher?: typeof fetch): Promise<string>;
