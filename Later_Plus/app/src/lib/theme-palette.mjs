// WCAG relative luminance and contrast, using the actual rounded sRGB colors.
export function normalizeHex(value, fallback = '#202333') {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
}
function rgb(hex) { return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); }
export function mix(a, b, amount) {
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * amount).toString(16).padStart(2, '0')).join('');
}
export function luminance(hex) {
  const [r,g,b] = rgb(hex).map(x => { const c=x/255; return c<=0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4; });
  return 0.2126*r+0.7152*g+0.0722*b;
}
export function contrast(a,b) {
  const x=luminance(a), y=luminance(b);
  return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
}
function readable(color, toward, backgrounds, target) {
  for(let i=0;i<=100;i++) {
    const candidate=mix(color,toward,i/100);
    if(backgrounds.every(bg=>contrast(candidate,bg)>=target)) return candidate;
  }
  return toward;
}
export function makePalette(background, accent, mode = "auto") {
  const chosen=normalizeHex(background), selected=normalizeHex(accent,'#8585ed');
  const dark=mode === "dark" || (mode !== "light" && luminance(chosen)<0.179);
  const fg=dark?'#ffffff':'#111827';
  // A restrained tint, not a full-screen paint bucket. Keep neutral surfaces distinct.
  const neutral=dark?'#10131b':'#f1f4f8';
  const bg=mix(neutral,chosen,dark?0.10:0.06);
  const surface=mix(dark?'#191e29':'#ffffff',chosen,dark?0.075:0.025);
  const raised=mix(dark?'#242b39':'#e7edf5',chosen,dark?0.09:0.04);
  const backgrounds=[bg,surface,raised];
  const muted=readable(mix(fg,bg,0.24),fg,backgrounds,4.5);
  const faint=readable(mix(fg,bg,0.33),fg,backgrounds,4.5);
  const border=readable(mix(bg,fg,0.32),fg,backgrounds,3);
  // An accent is used both as foreground and as a button/message fill.
  const active=readable(selected,fg,backgrounds,4.5);
  const accentFg=contrast('#000000',active)>contrast('#ffffff',active)?'#000000':'#ffffff';
  const status=(color)=>readable(color,fg,backgrounds,4.5);
  return {dark,bg,surface,raised,fg,muted,faint,border,accent:active,accentFg,ok:status(dark?'#92d9ae':'#17653a'),warn:status(dark?'#ffd18a':'#854900'),danger:status(dark?'#ffb2ad':'#a12626')};
}
