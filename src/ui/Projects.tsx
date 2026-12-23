import { useState } from 'react'
type Props = { open: boolean; folders: string[]; own: string[]; info: Record<string, string>; active: string; count: (f: string) => number
  onOpen: (f: string) => void; onSave: (old: string, name: string, desc: string) => string; onDelete: (name: string) => void }
export default function Projects({ open, folders, own, info, active, count, onOpen, onSave, onDelete }: Props) {
  const [edit, setEdit] = useState<string | null>(null) // null: Liste, '': neu
  const [name, setName] = useState(''), [desc, setDesc] = useState(''), [error, setError] = useState(''), [sure, setSure] = useState(false)
  const start = (f: string) => { setEdit(f); setName(f); setDesc(info[f] || ''); setError(''); setSure(false) }
  return <aside className={'folders' + (open ? ' open' : '')}><h2>Projekte</h2>
    {edit === null ? <>
      {['', ...folders].map(f => <div className="row" key={f}>
        <button aria-pressed={active === f} onClick={() => onOpen(f)}><span>{f || 'Alles'}{info[f] && <em>{info[f]}</em>}</span><small>{count(f)}</small></button>
        {own.includes(f) && <button aria-label={`${f} bearbeiten`} onClick={() => start(f)}>✎</button>}</div>)}
      <button className="new" onClick={() => start('')}>Neues Projekt</button>
    </> : <form onSubmit={e => { e.preventDefault(); const err = onSave(edit, name.trim(), desc.trim()); if (err) setError(err); else setEdit(null) }}>
      <input autoFocus value={name} maxLength={40} onChange={e => setName(e.target.value)} placeholder="Projektname" />
      <textarea rows={4} value={desc} maxLength={500} onChange={e => setDesc(e.target.value)} placeholder="Beschreibung" />
      {error && <p role="alert">{error}</p>}
      <button>Speichern</button><button type="button" onClick={() => setEdit(null)}>Abbrechen</button>
      {edit && <button type="button" onClick={() => { if (sure) { onDelete(edit); setEdit(null) } else setSure(true) }}>{sure ? 'Wirklich löschen? Gedanken wandern zu „Notizen“' : 'Projekt löschen'}</button>}
    </form>}
  </aside>
}
