export type Preferences = {theme:string;accent:string;background:string;base:string;wallpaper:string;image:string;imageFit:string;imageOpacity:number;font:string};
export const defaults: Preferences;
export function normalizePreferences(raw:unknown): Preferences;
