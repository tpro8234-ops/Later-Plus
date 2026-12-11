export function normalizeHex(value: unknown, fallback?: string): string;
export function mix(a: string,b: string,amount: number): string;
export function luminance(hex: string): number;
export function contrast(a: string,b: string): number;
export function makePalette(background: unknown,accent: unknown, mode?: string): {dark:boolean;bg:string;surface:string;raised:string;fg:string;muted:string;faint:string;border:string;accent:string;accentFg:string;ok:string;warn:string;danger:string};
