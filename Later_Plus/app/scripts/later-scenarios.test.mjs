import test from 'node:test';
import assert from 'node:assert/strict';
import { TIMER_PRESETS, SCENARIOS, getScenario, scenarioDelay, quickSchedule, queueBucket, pendingProgress, restoreDraft } from '../src/lib/scenarios.ts';
test('all timer presets have unique valid durations and explanations',()=>{
  assert.equal(new Set(TIMER_PRESETS.map(p=>p.ms)).size,TIMER_PRESETS.length);
  for(const p of TIMER_PRESETS){assert.ok(p.ms>=5000 && p.ms<=86400000); assert.ok(p.emoji && p.hint && p.description.length>15);}
});
test('scenario IDs and timer/schedule values are valid',()=>{
  const now=new Date(2026,11,7,12,0);
  assert.equal(new Set(SCENARIOS.map(s=>s.id)).size,SCENARIOS.length);
  for(const s of SCENARIOS){assert.equal(getScenario(s.id),s);const d=scenarioDelay(s,now);if(d.mode==='timer')assert.ok(d.durationMs>=5000&&d.durationMs<=86400000);else assert.ok(Date.parse(d.atIso)>+now);}
  assert.deepEqual(scenarioDelay(getScenario('focus'),now),{mode:'timer',durationMs:1500000});
  assert.equal(getScenario('invalid'),undefined);
});
test('morning, evening and weekly shortcuts use local calendar days',()=>{
  const early=new Date(2026,11,7,10,0),late=new Date(2026,11,7,21,0);
  assert.equal(+new Date(quickSchedule('evening',early)),+new Date(2026,11,7,20));
  assert.equal(+new Date(quickSchedule('evening',late)),+new Date(2026,11,8,20));
  assert.equal(+new Date(quickSchedule('morning',late)),+new Date(2026,11,8,9));
  assert.equal(+new Date(quickSchedule('week',late)),+new Date(2026,11,14,9));
});
test('queue buckets separate today, next six days and later',()=>{
  const now=+new Date(2026,11,7,13);
  for(const [date,bucket] of [[new Date(2026,11,7,23,59),'today'],[new Date(2026,11,8),'week'],[new Date(2026,11,13,23,59),'week'],[new Date(2026,11,14),'later']])assert.equal(queueBucket(date.toISOString(),now),bucket);
});
test('progress stays bounded including rescheduled and invalid dates',()=>{
  const start=new Date(0).toISOString(),end=new Date(10000).toISOString();
  assert.equal(pendingProgress(start,end,5000),50);assert.equal(pendingProgress(start,end,-1),0);assert.equal(pendingProgress(start,end,11000),100);assert.equal(pendingProgress('bad',end,0),0);
});

test('draft preserves text and timing, expired schedules remain explicit',()=>{
 const d={body:'Привет',delay:{mode:'schedule',atIso:new Date(10000).toISOString()}};
 assert.deepEqual(restoreDraft(JSON.stringify(d),5000),{...d,expired:false});
 assert.deepEqual(restoreDraft(JSON.stringify(d),15000),{...d,expired:true});
 assert.equal(restoreDraft('старый черновик').body,'старый черновик');
 assert.equal(restoreDraft(JSON.stringify({body:'x',delay:{mode:'timer',durationMs:-1}})).delay.mode,'timer');
});
