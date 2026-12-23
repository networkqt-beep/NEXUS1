import { useRef, useState } from 'react'
const engines: Record<string, string> = { Brave: 'https://search.brave.com/search?q=', Google: 'https://www.google.com/search?q=', DuckDuckGo: 'https://duckduckgo.com/?q=', Bing: 'https://www.bing.com/search?q=' }
export default function Browser({ open, onWidth }: { open: boolean; onWidth: (w: number) => void }) {
  const [engine, setEngine] = useState(() => localStorage.getItem('nexus-engine') || 'Brave'), [url, setUrl] = useState(''), [q, setQ] = useState('')
  const view = useRef<HTMLElement & { goBack(): void }>(null)
  return <aside className={'browser' + (open ? ' open' : '')} aria-hidden={!open}>
    <div className="grip" role="separator" aria-label="Breite ändern" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); document.body.classList.add('resizing') }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) onWidth(Math.max(300, Math.min(innerWidth * .55, innerWidth - e.clientX - 10))) }}
      onLostPointerCapture={() => document.body.classList.remove('resizing')} />
    <form onSubmit={e => { e.preventDefault(); const t = q.trim(); if (t) setUrl(t.startsWith('https://') ? t : engines[engine] + encodeURIComponent(t)) }}>
      <button type="button" aria-label="Zurück" onClick={() => view.current?.goBack()}>‹</button>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Suchen" />
      <select value={engine} onChange={e => { setEngine(e.target.value); localStorage.setItem('nexus-engine', e.target.value) }}>{Object.keys(engines).map(n => <option key={n}>{n}</option>)}</select>
    </form>
    {!window.nexus ? <p>Der Browser läuft in der Desktop-App.</p> : url ? <webview ref={view as never} src={url} partition="persist:web" /> : <p>Tippe oben etwas ein und drücke Enter. Rechtsklick auf ein Bild gibt es an Claude.</p>}
  </aside>
}
