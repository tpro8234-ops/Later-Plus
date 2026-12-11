export async function runAssistant(messages, env, fetcher = fetch) {
  const remote = env.LATER_AI_PROVIDER === 'openrouter';
  const model = env.LATER_AI_MODEL?.trim() || (remote ? 'openrouter/free' : '');
  if (!model) throw new Error('ИИ не настроен. Укажите LATER_AI_MODEL перед запуском сервера.');
  const key = env.LATER_AI_KEY?.trim();
  if(remote && !key) throw new Error('Для OpenRouter требуется LATER_AI_KEY.');
  const base = (env.LATER_AI_BASE_URL?.trim() || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');
  // Never send an OpenRouter credential to an arbitrary host.
  if (remote && base !== 'https://openrouter.ai/api/v1') throw new Error('Неверный адрес OpenRouter. Используйте https://openrouter.ai/api/v1.');
  const url = remote ? `${base}/chat/completions` : 'http://127.0.0.1:11434/v1/chat/completions';
  let response;
  try {
    response = await fetcher(url,{method:'POST',headers:{'Content-Type':'application/json', ...(remote ? {Authorization:`Bearer ${key}`} : {})},body:JSON.stringify({model,messages:[{role:'system',content:'Ты помощник Later, отвечай по-русски, если пользователь не просит другой язык. Помогай составлять сообщения, поздравления, письма себе и планы. Не утверждай, что отправил сообщение или установил таймер: ты только предлагаешь текст. Когда просят готовый текст, возвращай только его без пояснений.'},...messages],stream:false,max_tokens:1200}),signal:AbortSignal.timeout(120000)});
  } catch { throw new Error('Не удалось связаться с ИИ. Проверьте подключение или запуск Ollama.'); }
  if (remote && response.status === 401) throw new Error('OpenRouter: ключ недействителен (HTTP 401). Замените его через Configure AI.cmd и перезапустите Later.');
  if (remote && response.status === 429) throw new Error('OpenRouter: лимит запросов (HTTP 429). Попробуйте позже.');
  if(!response.ok) throw new Error(`Провайдер ИИ вернул ошибку HTTP ${response.status}. Проверьте модель, ключ и лимиты.`);
  const result = await response.json();
  const text = result?.choices?.[0]?.message?.content;
  if(typeof text !== 'string' || !text.trim()) throw new Error('Модель не вернула текст. Попробуйте другой запрос или модель.');
  return text.trim().slice(0,8000);
}
