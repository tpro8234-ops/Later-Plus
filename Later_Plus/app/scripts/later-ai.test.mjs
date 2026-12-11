import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runAssistant} from '../src/lib/assistant-core.mjs';
const messages=[{role:'user',content:'Привет'}];
test('no configuration',async()=>assert.rejects(runAssistant(messages,{}),/не настроен/));
test('Ollama request and answer',async()=>{const answer=await runAssistant(messages,{LATER_AI_MODEL:'qwen2.5:3b'},async(url,init)=>{assert.equal(url,'http://127.0.0.1:11434/v1/chat/completions');assert.equal(JSON.parse(init.body).messages[1].content,'Привет');return Response.json({choices:[{message:{content:' Ответ '}}]});});assert.equal(answer,'Ответ');});
test('OpenRouter key only sent to provider',async()=>{await runAssistant(messages,{LATER_AI_PROVIDER:'openrouter',LATER_AI_KEY:'test',LATER_AI_MODEL:'model'},async(url,init)=>{assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');assert.equal(init.headers.Authorization,'Bearer test');return Response.json({choices:[{message:{content:'ok'}}]});});});
test('provider error and empty text',async()=>{const env={LATER_AI_MODEL:'model'};await assert.rejects(runAssistant(messages,env,async()=>new Response('',{status:429})),/429/);await assert.rejects(runAssistant(messages,env,async()=>Response.json({choices:[]})),/не вернула/);});

test('OpenRouter defaults to free router and configured host', async()=>{
 const env={LATER_AI_PROVIDER:'openrouter',LATER_AI_KEY:'test',LATER_AI_BASE_URL:'https://openrouter.ai/api/v1/'};
 const result=await runAssistant(messages,env,async(url,init)=>{assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');assert.equal(JSON.parse(init.body).model,'openrouter/free');return Response.json({choices:[{message:{content:'ok'}}]});});assert.equal(result,'ok');
});
test('OpenRouter does not send credentials to other hosts',async()=>{await assert.rejects(runAssistant(messages,{LATER_AI_PROVIDER:'openrouter',LATER_AI_KEY:'test',LATER_AI_BASE_URL:'https://example.com'},async()=>{assert.fail('unexpected request');}),/Неверный адрес/);});
test('OpenRouter unauthorized and rate limit diagnostics',async()=>{const env={LATER_AI_PROVIDER:'openrouter',LATER_AI_KEY:'test'};await assert.rejects(runAssistant(messages,env,async()=>new Response('',{status:401})),/401/);await assert.rejects(runAssistant(messages,env,async()=>new Response('',{status:429})),/429/);});
