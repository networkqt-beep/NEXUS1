import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import Workspace from './ui/Workspace'
import Brain, { shapes } from './memory/Brain'
import { colors, type Mem } from './memory/data'
import { providers, open } from './providers'
import Prompts, { type Prompt } from './ui/Prompts'
import { readBackup, saveFile } from './backup'
import Player from './ui/Player'
import Projects from './ui/Projects'
import Browser from './ui/Browser'
import './ui/styles.css'
const pages = ['Start', 'Gedächtnis', 'Prompts', 'Mehr']
const tint = (c?: string) => ({ '--c': c || '#9fb7d9' }) as CSSProperties
type Cfg = { prompts: Prompt[]; beat: boolean; animate: boolean; thoughts: Mem[]; vault: Mem[]; pairs: string[][]; projects: string[]; active: string; info: Record<string, string> }
// neuer Speicher-Schlüssel: die App startet mit leerem Gehirn
function load(): Cfg {
  const base: Cfg = { prompts: [], beat: true, animate: true, thoughts: [], vault: [], pairs: [], projects: [], active: '', info: {} }
  try { return { ...base, ...JSON.parse(localStorage.getItem('nexus5') || '{}') } } catch { return base }
}
// Lichtbrechung am Glas kann nur Chromium (also auch die Desktop-App)
if (/Chrome\//.test(navigator.userAgent)) document.documentElement.classList.add('refract')
function App() {
  const [cfg, setCfg] = useState(load), [page, setPage] = useState(pages[0]), [shape, setShape] = useState(0)
  const [sel, setSel] = useState<Mem | null>(null)
  const [q, setQ] = useState(''), [idea, setIdea] = useState(''), [name, setName] = useState(''), [sure, setSure] = useState(false), [info, setInfo] = useState('')
  useEffect(() => { try { localStorage.setItem('nexus5', JSON.stringify(cfg)) } catch { setInfo('Speicher voll: Änderungen bleiben nur bis zum Schließen.') } }, [cfg])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); document.getElementById('search')?.focus() } }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [])
  // die Glaslinse im Menü dehnt sich beim Gleiten wie ein Tropfen
  const [web, setWeb] = useState(false), [bw, setBw] = useState(420), [lens, setLens] = useState<number | null>(null)
  // Linse mit dem Finger ziehen, wie bei Apple
  const at = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); return Math.max(0, Math.min(pages.length - 1, (e.clientX - r.left) / r.width * pages.length - .5)) }
  const [focus, setFocus] = useState<{ t: string; n: number } | null>(null), [tall, setTall] = useState(false)
  const mems = useMemo(() => [...new Map([...cfg.vault, ...cfg.thoughts].map(x => [x.tag + '/' + x.title, x])).values()], [cfg.vault, cfg.thoughts])
  const [drawer, setDrawer] = useState(false)
  const connect = async (pick: boolean) => { const n = await window.nexus?.vault(pick); if (n) { setCfg(c => ({ ...c, vault: n })); setInfo(`Obsidian verbunden: ${n.length} Notizen.`) } }
  useEffect(() => { connect(false) }, [])
  const folders = [...new Set([...cfg.projects, ...mems.map(x => x.tag)])]
  // umbenennen oder löschen: Gedanken werden verschoben, nie gelöscht
  const move = (from: string, to: string) => {
    window.nexus?.folder(from, to)
    const retag = (l: Mem[]) => l.map(x => x.tag === from ? { ...x, tag: to } : x)
    setCfg(c => { const info = { ...c.info }; delete info[from]; return { ...c, info, thoughts: retag(c.thoughts), vault: retag(c.vault), projects: c.projects.filter(p => p !== from), active: c.active === from ? '' : c.active } })
  }
  const saveProject = (old: string, name: string, desc: string) => {
    if (!name) return 'Bitte gib einen Namen ein.'
    if (name !== old && [...folders, 'Alles', 'Notizen'].some(f => f.toLowerCase() === name.toLowerCase())) return 'Diesen Namen gibt es schon.'
    if (old && name !== old) move(old, name)
    setCfg(c => ({ ...c, projects: [...new Set([...c.projects, name])], info: { ...c.info, [name]: desc }, active: name }))
    return ''
  }
  // einmal pro Tag den Stand vom App-Start sichern
  useEffect(() => { const d = localStorage.getItem('nexus5'); if (d) window.nexus?.backup(d) }, [])
  const restore = async (f?: File) => {
    if (!f) return
    try { const d = readBackup(await f.text()); localStorage.setItem('nexus5', JSON.stringify(d)); location.reload() }
    catch { setInfo('Das ist keine gültige NEXUS-Sicherung.') }
  }
  const usePrompt = async (to: 'chatgpt' | 'claude' | 'gemini', text: string) => {
    try { await (window.nexus ? window.nexus.copy(text) : navigator.clipboard.writeText(text)) } catch { return 'Kopieren nicht möglich.' }
    if (to === 'claude') {
      const url = 'claude://claude.ai/new?q=' + encodeURIComponent(text.toWellFormed()), fits = url.length <= 2000
      open(fits ? url : 'claude://claude.ai/new'); return fits ? 'In Claude geöffnet.' : 'Kopiert. Drücke in Claude Strg + V.'
    }
    setPage('Start'); window.dispatchEvent(new CustomEvent('nexus:focus', { detail: to })); return ''
  }
  const openFolder = (f: string) => { setCfg(c => ({ ...c, active: f })); setDrawer(false); setPage('Gedächtnis') }
  const tags = [...new Set(mems.map(m => m.tag))]
  const think = (title: string, t = cfg.active || 'Notizen') => {
    const m = { title: title.slice(0, 60), tag: t }
    window.nexus?.note(m.title, m.tag)
    setCfg(c => ({ ...c, thoughts: [...c.thoughts, m].slice(-500) }))
  }
  const importVault = async (list: FileList | null) => {
    const files = [...(list || [])].filter(f => f.name.toLowerCase().endsWith('.md') && !f.webkitRelativePath.includes('/.'))
    try {
      const notes = await Promise.all(files.slice(0, 300).map(async f => {
        const path = f.webkitRelativePath.split('/'), text = await f.text()
        return { title: f.name.slice(0, -3), tag: path.length > 2 ? path[1] : 'Notizen', links: [...text.matchAll(/\[\[([^\]|#]+)/g)].slice(0, 20).map(m => m[1].trim().split('/').pop()!) }
      }))
      if (notes.length) setCfg(c => ({ ...c, vault: notes }))
      setInfo(notes.length ? `${notes.length} von ${files.length} Notizen geladen.` : 'Keine Markdown-Dateien gefunden.')
    } catch { setInfo('Die Notizen konnten nicht gelesen werden.') }
  }
  const picker = <div className="pick">
    {window.nexus && <button className="btn" onClick={() => connect(true)}>Obsidian verbinden</button>}
    <label className="btn">Vault-Ordner laden<input type="file" hidden ref={el => el?.setAttribute('webkitdirectory', '')} onChange={e => importVault(e.target.files)} /></label>
    <label className="btn">Einzelne Notizen<input type="file" hidden multiple accept=".md" onChange={e => importVault(e.target.files)} /></label>
    {info && <p role="status">{info}</p>}</div>
  const switcher = <div className="seg shapes">{shapes.map((s, i) => <button key={s} aria-pressed={shape === i} onClick={() => setShape(i)}>{s}</button>)}</div>
  const brain = <div className="core">
    <Brain shape={shape} animate={cfg.animate} onNext={() => setShape(n => (n + 1) % shapes.length)} mems={mems} onSelect={setSel} base={page === 'Start' ? 2.5 : .8} focus={focus} pairs={cfg.pairs} onConnect={(a, b) => setCfg(c => ({ ...c, pairs: [...c.pairs, [a, b]].slice(-200) }))} />
    <div className="title"><b>Obsidian Memory</b><span>{mems.length} Gedanken</span></div>
    {sel && <div className="inspect" style={tint(colors[sel.tag])}><b>{sel.title}</b><span>{sel.tag}</span>{sel.links?.map((l, i) => <small key={i}>[[{l}]]</small>)}{cfg.thoughts.includes(sel) && <button onClick={() => { window.nexus?.unnote(sel.title, sel.tag); setCfg(c => ({ ...c, thoughts: c.thoughts.filter(t => t !== sel), vault: c.vault.filter(v => v.title !== sel.title || v.tag !== sel.tag) })); setSel(null) }}>Löschen</button>}<button onClick={() => setSel(null)}>Schließen</button></div>}
  </div>
  return <div className={'app' + (cfg.animate ? '' : ' still') + (web ? ' walled' : '')} style={{ '--bw': bw + 'px' } as CSSProperties}>
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}><filter id="lg" colorInterpolationFilters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".008 .014" numOctaves="1" seed="4" result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale="36" xChannelSelector="R" yChannelSelector="G" /></filter></svg>
    <header className="bar">
      <nav className={lens === null ? '' : 'drag'} style={{ '--i': lens ?? pages.indexOf(page) } as CSSProperties} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setLens(at(e)) }} onPointerMove={e => { if (lens !== null) setLens(at(e)) }} onPointerUp={e => { if (lens !== null) setPage(pages[Math.round(at(e))]); setLens(null) }} onPointerCancel={() => setLens(null)}>{pages.map(p => <button key={p} aria-current={page === p} onClick={() => setPage(p)}>{p}</button>)}</nav>
      <div className="lead"><button aria-label="Projektordner" aria-pressed={drawer} onClick={() => setDrawer(!drawer)}>☰</button><input id="search" value={q} placeholder="Suchen  Strg K" onChange={e => { setQ(e.target.value); setPage('Gedächtnis') }} /></div>
      <div className="tail"><button className="side" aria-pressed={web} aria-label="Browser" onClick={() => setWeb(!web)}>◨</button>
        {window.nexus && <span className="win"><button aria-label="Minimieren" onClick={() => window.nexus!.win('min')}>–</button><button aria-label="Maximieren" onClick={() => window.nexus!.win('max')}>□</button><button className="close" aria-label="Schließen" onClick={() => window.nexus!.win('close')}>×</button></span>}</div></header>
    <main>
      {page === 'Gedächtnis' && <div className="guard">{switcher}</div>}
      <Player beat={cfg.beat && cfg.animate && page === 'Gedächtnis'} />
      <Projects open={drawer} folders={folders} own={cfg.projects} info={cfg.info} active={cfg.active} count={f => f ? mems.filter(x => x.tag === f).length : mems.length} onOpen={openFolder} onSave={saveProject} onDelete={name => move(name, 'Notizen')} />
      <div className={'hero ' + (page === 'Start' ? 'start' : page === 'Gedächtnis' ? 'memory' : 'gone')}>{brain}</div>
      <div className={'dash' + (page === 'Start' ? '' : ' off')}><div className="top" /><Workspace context={cfg.active ? `Projekt: ${cfg.active}\n${cfg.info[cfg.active] || ''}\nBekannt: ${mems.filter(x => x.tag === cfg.active).slice(-30).map(x => x.title).join(', ')}` : ''} onPrompt={p => think(p)} /></div>
      {page === 'Gedächtnis' && <div className={'page sheet' + ''}><div className="big" /><div className="pick"><button className="btn" onClick={() => { const md = mems.map(x => `- [[${x.title}]] #${x.tag}`).concat(cfg.pairs.map(([a, b]) => `- [[${a}]] → [[${b}]]`)).join('\n'); const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob(['# NEXUS Gedächtnis\n\n' + md], { type: 'text/markdown' })); l.download = 'NEXUS-Gedaechtnis.md'; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 1000) }}>Als Markdown sichern</button></div>{picker}
        <form onSubmit={e => { e.preventDefault(); if (idea.trim()) { think(idea.trim()); setIdea('') } }}><input value={idea} onChange={e => setIdea(e.target.value)} placeholder="Neuer Gedanke, [[Titel]] verlinkt" /><button className="btn">Hinzufügen</button></form>
        <div className="seg chips">{['', ...folders].map(t => <button key={t} aria-pressed={cfg.active === t} onClick={() => openFolder(t)}>{t || 'Alle'}</button>)}</div>
        {!mems.length && <p>Dein Gehirn ist noch leer. Füge einen Gedanken hinzu oder verbinde Obsidian.</p>}
        <div className="grid">{mems.filter(m => (!cfg.active || m.tag === cfg.active) && m.title.toLowerCase().includes(q.toLowerCase())).map((m, i) => <article key={i} style={tint(colors[m.tag])} tabIndex={0} onClick={e => { setSel(m); e.currentTarget.closest('.page')?.scrollTo({ top: 0, behavior: 'smooth' }); setFocus({ t: m.title, n: Date.now() }) }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.click() }}><b>{m.title}</b><span>{m.tag}</span></article>)}</div></div>}
      {page === 'Prompts' && <Prompts list={cfg.prompts} onChange={prompts => setCfg(c => ({ ...c, prompts }))} onUse={usePrompt} />}
      {page === 'Mehr' && <div className="page"><h2>Sicherung</h2><p>Enthält Gedanken, Projekte und Prompts.</p>
        <div className="pick"><button className="btn" onClick={() => saveFile('NEXUS-Sicherung.json', JSON.stringify(cfg))}>Sicherung speichern</button>
          <label className="btn">Sicherung laden (ersetzt alles)<input type="file" hidden accept=".json" onChange={e => restore(e.target.files?.[0])} /></label>
          {window.nexus && <button className="btn" onClick={() => window.nexus!.backups()}>Tägliche Sicherungen öffnen</button>}</div><h2>Obsidian</h2>{picker}
        <h2>Einstellungen</h2>
        <label className="row"><input type="checkbox" checked={cfg.animate} onChange={e => setCfg({ ...cfg, animate: e.target.checked })} />Animationen</label>
        <label className="row"><input type="checkbox" checked={cfg.beat} onChange={e => setCfg({ ...cfg, beat: e.target.checked })} />Gehirn reagiert leicht auf Musik</label>
        <div className="pick">{providers.filter(p => p.id !== 'claude').map(p => <button className="btn" key={p.id} onClick={() => open(p.url)}>{p.name} im Browser</button>)}
          <button className="btn" onClick={() => { if (sure) { setCfg(c => ({ ...c, thoughts: [], vault: [], pairs: [], projects: [], active: '', info: {}, prompts: [] })); setInfo('') } setSure(!sure) }}>{sure ? 'Wirklich löschen?' : 'Gedächtnis in der App leeren'}</button></div></div>}
      <Browser open={web} onWidth={setBw} />
    </main>
  </div>
}
createRoot(document.getElementById('root')!).render(<App />)
