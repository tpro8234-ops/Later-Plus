import test from 'node:test';
import assert from 'node:assert/strict';
import { makePalette, contrast } from '../src/lib/theme-palette.mjs';
const colors=['#0026ff','#000000','#ffffff','#777777','#ff0000','#00ff00','#ffff00','#ff00ff','#8585ed','#202333','#00ffff','#e9d5b5'];
test('custom themes maintain text contrast on base, cards and controls',()=>{
 for (const bg of colors) for(const accent of colors) {
  const p=makePalette(bg,accent);
  for(const surface of [p.bg,p.surface,p.raised]) {
   for(const text of [p.fg,p.muted,p.faint,p.accent,p.ok,p.warn,p.danger]) assert.ok(contrast(text,surface)>=4.5,`${bg} ${accent}: ${text} on ${surface}`);
   assert.ok(contrast(p.border,surface)>=3);
  }
  assert.ok(contrast(p.accent,p.accentFg)>=4.5);
 }
});
test('saturated blue is toned down, with distinct panels',()=>{
 const p=makePalette('#0026ff','#8585ed');
 assert.equal(p.dark,true);assert.notEqual(p.bg,'#0026ff');assert.notEqual(p.bg,p.surface);assert.notEqual(p.surface,p.raised);
});
test('invalid persisted colors use safe defaults',()=>{
 assert.deepEqual(makePalette('oops',null),makePalette('#202333','#8585ed'));
});
test('light and dark color scheme are selected from luminance',()=>{
 assert.equal(makePalette('#ffffff','#000000').dark,false);
 assert.equal(makePalette('#000000','#ffffff').dark,true);
});

import { normalizePreferences } from '../src/lib/appearance.mjs';
test('old preferences retain wallpaper but get safe sizing and brightness',()=>{
 const p=normalizePreferences({theme:'custom',background:'#DB0F0F',image:'data:image/png;base64,AAAA',wallpaper:'image',font:'18'});
 assert.equal(p.imageFit,'contain');assert.equal(p.imageOpacity,35);assert.equal(p.image,'data:image/png;base64,AAAA');assert.equal(p.background,'#db0f0f');assert.equal(p.font,'18');
});
test('appearance settings reject invalid stored values and unsafe image URLs',()=>{
 const p=normalizePreferences({image:'https://example.com/a.png',imageFit:'stretch',imageOpacity:900,font:0,base:'other'});
 assert.equal(p.image,'');assert.equal(p.imageFit,'contain');assert.equal(p.imageOpacity,100);assert.equal(p.font,'12');assert.equal(p.base,'auto');
});
test('explicit light and dark foundations override selected hue',()=>{
 assert.equal(makePalette('#ffffff','#ff0000','dark').dark,true);
 assert.equal(makePalette('#000000','#ff0000','light').dark,false);
});
test('bright red and blue only subtly tint neutral panels',()=>{
 for(const chosen of ['#ff0000','#0000ff','#00ff00']) for(const mode of ['dark','light']) {
  const p=makePalette(chosen,'#ffffff',mode);
  const channels=[1,3,5].map(i=>parseInt(p.bg.slice(i,i+2),16));
  assert.ok(Math.max(...channels)-Math.min(...channels)<45);
  assert.ok(contrast(p.fg,p.bg)>=7);assert.ok(contrast(p.accentFg,p.accent)>=4.5);
 }
});
