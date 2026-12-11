import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Settings, Star, Users, Copy } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { createGroup, listFavorites, setFavorite } from "@/lib/later";
import { useInvalidateLater } from "@/lib/hooks";
import { useAuthGate } from "@/lib/session";
import { makePalette } from "@/lib/theme-palette.mjs";

import { defaults, normalizePreferences, type Preferences } from "@/lib/appearance.mjs";
import { AppearanceSettings } from "@/components/appearance-settings";

const field = "w-full rounded-xl border border-border bg-bg px-3 py-2 text-fg";
const btn = "rounded-xl border border-border bg-raised px-3 py-2 text-sm hover:bg-accent/20";
function apply(p: Preferences) {
  const root = document.documentElement;
  root.dataset.laterTheme = p.theme === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : p.theme;
  const palette=makePalette(p.background,p.accent,p.base);
  root.dataset.laterContrast=palette.dark?"dark":"light";
  for(const [name,value] of Object.entries(palette)) {
    if(typeof value==="string") root.style.setProperty(`--later-palette-${name}`,value);
  }
  const font=Math.min(22,Math.max(12,Number(p.font)||14));
  root.style.setProperty("--later-message-font",`${font}px`);
  root.style.setProperty("--later-wallpaper-image",p.image ? `url("${p.image}")` : "none");
  root.style.setProperty("--later-image-strength",`${p.imageOpacity}%`);
  root.dataset.laterWallpaper = p.wallpaper === "image" && !p.image ? "none" : p.wallpaper;
  root.dataset.laterImageFit = p.imageFit;

}
export function Extras({compact=false}:{compact?:boolean}) {
  const {sessionUser,user} = useAuthGate();
  const key = `later-preferences-${sessionUser?.id ?? user?.id ?? "local"}`;
  const [prefs,setPrefs] = useState(defaults);
  const [panel,setPanel] = useState<"settings"|"favorites"|"groups"|null>(null);
  const [title,setTitle]=useState(""); const [names,setNames]=useState(""); const [busy,setBusy]=useState(false); const [search,setSearch]=useState("");
  const navigate=useNavigate(); const invalidate=useInvalidateLater(); const qc=useQueryClient();
  const favorites=useQuery({queryKey:["favorites",key],queryFn:()=>listFavorites(),enabled:panel==="favorites"});
  useEffect(()=>{let p=defaults;try{p=normalizePreferences(JSON.parse(localStorage.getItem(key)??"{}"));}catch{} setPrefs(p);apply(p);},[key]);
  useEffect(()=>{const media=matchMedia("(prefers-color-scheme: dark)");const listener=()=>apply(prefs);media.addEventListener("change",listener);return()=>media.removeEventListener("change",listener);},[prefs]);
  function update(p:Preferences){p=normalizePreferences(p);try{localStorage.setItem(key,JSON.stringify(p));setPrefs(p);apply(p);}catch{toast.error("Недостаточно места для сохранения оформления");}}
  async function group(){setBusy(true);try{const {id}=await createGroup({data:{title,usernames:names.split(/[,;\s]+/).filter(Boolean)}});await invalidate();setPanel(null);setTitle("");setNames("");void navigate({to:"/chat/$id",params:{id}});toast.success("Группа создана");}catch(e){toast.error(e instanceof Error?e.message:"Не удалось создать группу");}finally{setBusy(false);}}
  return <><div className={compact?"later-toolbar flex flex-wrap justify-end gap-1":"grid grid-cols-3 gap-1"}>{([{id:"settings",label:"Настройки",Icon:Settings},{id:"favorites",label:"Избранное",Icon:Star},{id:"groups",label:"Группа",Icon:Users}] as const).map(({id,label,Icon})=><button key={id} onClick={()=>setPanel(id)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-muted hover:bg-raised hover:text-fg"><Icon className="size-4"/>{label}</button>)}</div>
  <Dialog open={panel!==null} onOpenChange={v=>{if(!v)setPanel(null);}}><DialogContent className={panel==="settings"?"later-settings-dialog max-w-3xl":"max-h-[85dvh] overflow-y-auto max-w-lg"}><DialogTitle>{panel==="settings"?"Настройки оформления":panel==="favorites"?"Избранные сообщения":"Создать группу"}</DialogTitle><DialogDescription>{panel==="settings"?"Оформление сохраняется в этом браузере.":panel==="favorites"?"Личная коллекция сохранённых сообщений.":"Добавьте зарегистрированных пользователей по их @имени."}</DialogDescription>
  {panel==="settings"&&<AppearanceSettings prefs={prefs} update={update} close={()=>setPanel(null)}/>}
  {panel==="groups"&&<form className="mt-4 space-y-3" onSubmit={e=>{e.preventDefault();void group();}}><input className={field} placeholder="Название группы" required maxLength={80} value={title} onChange={e=>setTitle(e.target.value)}/><textarea className={field} placeholder="@alice, @bob" required value={names} onChange={e=>setNames(e.target.value)}/><button className={btn} disabled={busy}>{busy?"Создаём…":"Создать группу"}</button></form>}
  {panel==="favorites"&&<div className="mt-4 space-y-3"><input className={field} placeholder="Поиск по избранному" value={search} onChange={e=>setSearch(e.target.value)}/>{favorites.isPending?<p>Загрузка…</p>:favorites.isError?<p>Не удалось загрузить избранное</p>:!favorites.data?.length?<p className="text-muted">Нажмите звёздочку под доставленным сообщением.</p>:favorites.data.filter(m=>`${m.body} ${m.sender} ${m.title}`.toLowerCase().includes(search.toLowerCase())).map(m=><article className="rounded-xl border border-border p-3" key={m.id}><p className="text-xs text-muted">{m.title} · {m.sender}</p><p className="my-2 whitespace-pre-wrap break-words">{m.body}</p><div className="flex flex-wrap gap-2"><Link className={btn} to="/chat/$id" params={{id:m.conversationId}} onClick={()=>setPanel(null)}>Открыть чат</Link><button className={btn} onClick={()=>void navigator.clipboard.writeText(m.body).then(()=>toast.success("Скопировано"),()=>toast.error("Не удалось скопировать"))}><Copy className="size-4"/></button><button className={btn} onClick={async()=>{try{await setFavorite({data:{id:m.id,saved:false}});await qc.invalidateQueries({queryKey:["favorites"]});}catch{toast.error("Не удалось удалить");}}}>Удалить</button></div></article>)}</div>}
  </DialogContent></Dialog></>;
}
export function FavoriteButton({id}:{id:string}) {
 const {sessionUser,user}=useAuthGate();const key=`later-preferences-${sessionUser?.id??user?.id??"local"}`;
 const qc=useQueryClient();const [busy,setBusy]=useState(false);const q=useQuery({queryKey:["favorites",key],queryFn:()=>listFavorites()});const saved=q.data?.some(m=>m.id===id)??false;
 return <button type="button" disabled={busy||q.isPending||q.isError} title={saved?"Убрать из избранного":"В избранное"} aria-label={saved?"Убрать из избранного":"В избранное"} aria-pressed={saved} className="rounded p-1 hover:bg-black/10" onClick={async()=>{setBusy(true);try{await setFavorite({data:{id,saved:!saved}});await qc.invalidateQueries({queryKey:["favorites"]});}catch{toast.error("Не удалось изменить избранное");}finally{setBusy(false);}}}><Star className={`size-4 ${saved?"fill-amber-400 text-amber-400":""}`}/></button>;
}
