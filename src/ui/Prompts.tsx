import { useState } from 'react'
import { providers, type Id } from '../providers'
export type Prompt = { id: number; title: string; tag: string; text: string; fav: boolean; old: string[] }
const ask = { Verbessern: 'Verbessere diesen Prompt', Kürzen: 'Kürze diesen Prompt', Ausführlicher: 'Mache diesen Prompt ausführlicher' }
export default function Prompts({ list, onChange, onUse }: { list: Prompt[]; onChange: (l: Prompt[]) => void; onUse: (to: Id, text: string) => Promise<string> }) {
  const [cur, setCur] = useState<Prompt | null>(null), [q, setQ] = useState(''), [sure, setSure] = useState(false), [info, setInfo] = useState('')
  const edit = (p: Prompt | null) => { setCur(p); setSure(false); setInfo('') }
  const save = (p: Prompt) => {
    if (!p.text.trim()) return setInfo('Der Prompt ist noch leer.')
    const prev = list.find(x => x.id === p.id)
    const next = { ...p, title: p.title.trim() || p.text.trim().slice(0, 30), old: prev && prev.text !== p.text ? [prev.text, ...p.old].slice(0, 5) : p.old }
    onChange([next, ...list.filter(x => x.id !== p.id)]); setCur(next); setInfo('Gespeichert.')
  }
  const use = async (to: Id, text: string) => { if (text.trim()) setInfo(await onUse(to, text)) }
  if (!cur) return <div className="page">
    <h1>Prompts</h1>
    <div className="row"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Suchen" /><button className="btn" onClick={() => edit({ id: Date.now(), title: '', tag: '', text: '', fav: false, old: [] })}>Neu</button></div>
    {!list.length && <p>Noch keine Prompts gespeichert.</p>}
    <div className="grid">{list.filter(p => (p.title + p.tag + p.text).toLowerCase().includes(q.toLowerCase())).sort((a, b) => +b.fav - +a.fav).map(p =>
      <article key={p.id} tabIndex={0} onClick={() => edit(p)} onKeyDown={e => { if (e.key === 'Enter') edit(p) }}><b>{p.fav ? '★ ' : ''}{p.title}</b><span>{p.tag || p.text.slice(0, 60)}</span></article>)}</div></div>
  const set = (v: Partial<Prompt>) => setCur({ ...cur, ...v })
  return <div className="page">
    <input value={cur.title} onChange={e => set({ title: e.target.value })} placeholder="Titel" />
    <input value={cur.tag} onChange={e => set({ tag: e.target.value })} placeholder="Kategorie" />
    <textarea rows={8} value={cur.text} onChange={e => set({ text: e.target.value })} placeholder="Dein Prompt" />
    <div className="pick"><button className="btn" onClick={() => save(cur)}>Speichern</button><button className="btn" aria-pressed={cur.fav} onClick={() => set({ fav: !cur.fav })}>★ Favorit</button>
      <button className="btn" onClick={() => { if (!sure) return setSure(true); onChange(list.filter(x => x.id !== cur.id)); edit(null) }}>{sure ? 'Wirklich löschen?' : 'Löschen'}</button><button className="btn" onClick={() => edit(null)}>Zurück</button></div>
    <h2>Benutzen mit</h2><div className="pick">{providers.map(p => <button className="btn" key={p.id} onClick={() => use(p.id, cur.text)}>{p.name}</button>)}</div>
    <h2>Claude überarbeiten lassen</h2><div className="pick">{Object.entries(ask).map(([k, v]) => <button className="btn" key={k} onClick={() => use('claude', `${v}. Antworte nur mit der neuen Fassung:\n\n${cur.text}`)}>{k}</button>)}</div>
    {info && <p role="status">{info}</p>}
    {cur.old.map((o, i) => <button className="btn" key={i} onClick={() => set({ text: o })}>Frühere Fassung: {o.slice(0, 40)}</button>)}</div>
}
