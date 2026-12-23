export type Id = 'chatgpt' | 'claude' | 'gemini'
export const providers = [
  { id: 'chatgpt', name: 'ChatGPT', color: '#ffffff', url: 'https://chatgpt.com/', note: 'Website direkt im Fenster' },
  { id: 'claude', name: 'Claude', color: '#ffffff', url: 'claude://claude.ai/new', note: 'Öffnet Claude Desktop' },
  { id: 'gemini', name: 'Gemini', color: '#ffffff', url: 'https://gemini.google.com/app', note: 'Website direkt im Fenster' },
] as const
export type Img = { path: string; src: string }
declare global { interface Window { nexus?: { open(u: string): void; backup(d: string): Promise<void>; backups(): Promise<string>; win(a: string): void; folder(from: string, to: string): Promise<void>; vault(pick: boolean): Promise<{ title: string; tag: string; links?: string[] }[] | null>; note(t: string, g: string): Promise<boolean>; unnote(t: string, g: string): Promise<void>; send(t: string, i?: string): Promise<boolean>; onNote(cb: (t: string) => void): () => void; copyImage(u: string): Promise<void>; onText(cb: (t: { from: string; text: string }) => void): () => void; read(): Promise<string>; copy(t: string): Promise<void>; drag(p: string[]): void; add(f: File): Promise<Img | null>; onImage(cb: (i: Img) => void): () => void } } }
export const open = (u: string) => window.nexus ? window.nexus.open(u) : void window.open(u, '_blank', 'noopener')
