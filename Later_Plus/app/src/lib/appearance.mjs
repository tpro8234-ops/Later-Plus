import { normalizeHex } from './theme-palette.mjs';
export const defaults = {theme:'dark',accent:'#a7a0ff',background:'#202333',base:'auto',wallpaper:'none',image:'',imageFit:'contain',imageOpacity:35,font:'14'};
const oneOf=(v,options,fallback)=>options.includes(v)?v:fallback;
export function normalizePreferences(raw) {
 const p={...defaults,...(raw && typeof raw==='object'?raw:{})};
 const opacity=Number(p.imageOpacity), font=Number(p.font);
 return {theme:oneOf(p.theme,['dark','light','system','custom'],defaults.theme),accent:normalizeHex(p.accent,defaults.accent),background:normalizeHex(p.background,defaults.background),base:oneOf(p.base,['auto','light','dark'],'auto'),wallpaper:oneOf(p.wallpaper,['none','dots','gradient','image'],'none'),image:typeof p.image==='string' && /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(p.image) && p.image.length<3_000_000?p.image:'',imageFit:oneOf(p.imageFit,['contain','cover','repeat'],'contain'),imageOpacity:Number.isFinite(opacity)?Math.min(100,Math.max(0,opacity)):35,font:String(Number.isFinite(font)?Math.min(22,Math.max(12,font)):14)};
}
