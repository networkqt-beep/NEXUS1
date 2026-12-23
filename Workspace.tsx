import { useEffect, useRef, useState, type CSSProperties } from 'react'
import chatgpt from './logos/chatgpt.png'
import claude from './logos/claude.png'
import gemini from './logos/gemini.png'
import { providers, open, type Id, type Img } from '../providers'
const logos = { chatgpt, claude, gemini }
export default function Workspace({ context, onPrompt }: { context: string; onPrompt: (t: string) => void }) {
  const [order, setOrder] = useState<Id[]>(['chatgpt', 'claude', 'gemini'])
  const [studio, setStudio] = useState(false), [prompt, setPrompt] = useState(''), [imgs, setImgs] = useState<Img[]>([]), [picked, setPicked] = useState<string[]>([]), [info, setInfo] = useState('')
  const touch = useRef(0)
  useEffect(() => {
    const focus = (e: Event) => { const id = (e as CustomEvent<Id>).detail; setOrder(o => { const n = [...o], i = n.indexOf(id);[n[i], n[1]] = [n[1], n[i]]; return n }); setNote('Prompt kopiert. Ins Eingabefeld mit Strg + V.') }
    addEventListener('nexus:focus', focus); return () => removeEventListener('nexus:focus', focus)
  }, [])
  // Seitenfenster elastisch ziehen; weit genug nach außen dockt es gerade an
  const [pin, setPin] = useState<Id | null>(null), drag = useRef({ x: 0, on: false, moved: false })
  const grab = (e: React.PointerEvent<HTMLElement>, slot: number) => { if (slot === 1 || pin) return; drag.current = { x: e.clientX, on: true, moved: false }; e.currentTarget.setPointerCapture(e.pointerId) }
  const pull = (e: React.PointerEvent<HTMLElement>) => { if (!drag.current.on) return; const d = e.clientX - drag.current.x; if (Math.abs(d) > 8) drag.current.moved = true; if (drag.current.moved) { e.currentTarget.style.transition = 'none'; e.currentTarget.style.translate = Math.sign(d) * 260 * (1 - Math.exp(-Math.abs(d) / 260)) + 'px 0' } }
  const drop = (e: React.PointerEvent<HTMLElement>, id: Id, slot: number) => { if (!drag.current.on) return; drag.current.on = false; const d = e.clientX - drag.current.x; e.currentTarget.style.transition = ''; e.currentTarget.style.translate = ''; if ((slot === 2 && d > 110) || (slot === 0 && d < -110)) setPin(id) }
  useEffect(() => setPin(null), [order])
  const add = (i: Img | null) => { if (i) { setImgs(l => [...l.filter(x => x.path !== i.path), i]); setPicked(l => [...l.filter(x => x !== i.path), i.path]) } }
  const [texts, setTexts] = useState<{ from: string; text: string }[]>([])
  const addText = (t: { from: string; text: string }) => setTexts(l => [...l.filter(x => x.text !== t.text), t].slice(-8))
  useEffect(() => window.nexus?.onImage(add), [])
  useEffect(() => window.nexus?.onText(addText), [])
  const [inside, setInside] = useState(false), [chat, setChat] = useState(false), [msg, setMsg] = useState(''), [sent, setSent] = useState<string[]>([])
  const [note, setNote] = useState('')
  useEffect(() => window.nexus?.onNote(setNote), [])
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 6000); return () => clearTimeout(t) }, [note])
  // ein Knopf, überall ein frischer Chat mit leerem Eingabefeld
  const newChats = () => {
    ring.current!.querySelectorAll('webview').forEach(v => { const view = v as HTMLElement & { loadURL(u: string): Promise<void> }; try { view.loadURL(v.getAttribute('src')!).catch(() => {}) } catch { /* Seite lädt noch */ } })
    setTexts([]); setPicked([]); setPrompt(''); setInfo(''); setSent([]); setChat(true); if (order[1] !== 'claude') pick('claude')
    setNote('Neue Chats sind bereit.')
  }
  const pick = (id: Id) => setOrder(o => { const n = [...o], i = n.indexOf(id);[n[i], n[1]] = [n[1], n[i]]; return n })
  const copy = async (t: string) => { try { await (window.nexus ? window.nexus.copy(t) : navigator.clipboard.writeText(t)); return true } catch { return false } }
  const paste = async () => { try { setPrompt(await (window.nexus ? window.nexus.read() : navigator.clipboard.readText())) } catch { setInfo('Bitte mit Strg + V einfügen.') } }
  const gemini = async () => { onPrompt(prompt); const ok = await copy(prompt); pick('gemini'); if (!window.nexus) open(providers[2].url); setInfo(ok ? 'Prompt kopiert. In Gemini Strg + V, senden und die Bilder herunterladen. Sie erscheinen hier.' : 'Bitte den Prompt selbst kopieren.') }
  const text = [prompt.trim() && 'Bild-Prompt:\n' + prompt.trim(), ...texts.map(x => `Aus ${x.from}:\n${x.text}`)].filter(Boolean).join('\n\n')
  // alle gewählten Bilder als ein Bild, damit ein einziges Strg + V reicht
  const copyImages = async (keep = false) => {
    try {
      const els = await Promise.all(imgs.filter(i => picked.includes(i.path)).map(i => new Promise<HTMLImageElement>((ok, no) => { const e = new Image(); e.onload = () => ok(e); e.onerror = no; e.src = i.src })))
      const cols = Math.ceil(Math.sqrt(els.length)), s = 1024, c = document.createElement('canvas'); c.width = cols * s; c.height = Math.ceil(els.length / cols) * s
      els.forEach((e, n) => { const k = Math.min(s / e.width, s / e.height); c.getContext('2d')!.drawImage(e, (n % cols) * s + (s - e.width * k) / 2, Math.floor(n / cols) * s + (s - e.height * k) / 2, e.width * k, e.height * k) })
      sheet.current = c.toDataURL('image/png'); if (!keep) await window.nexus?.copyImage(sheet.current); return true
    } catch { setInfo('Bilder konnten nicht kopiert werden. Ziehe sie aus der Leiste in Claude.'); return false }
  }
  const toClaude = async (fresh: boolean) => {
    const url = 'claude://claude.ai/new?q=' + encodeURIComponent(text.toWellFormed())
    const fits = fresh && url.length <= 2000 // längere Links schneidet Windows ab
    const pics = picked.length > 0
    if (text && !fits) await copy(text)
    else if (pics && !(await copyImages())) return
    open(fresh ? (fits && text ? url : 'claude://claude.ai/new') : 'claude://claude.ai/chat/')
    setInfo(text && !fits ? (fresh ? 'Drücke in Claude Strg + V für den Text.' : 'Wähle den Chat und drücke Strg + V.') + (pics ? ' Danach „Bilder kopieren“ und nochmal Strg + V.' : '')
      : pics ? 'Strg + V fügt die Bilder in Claude ein.' : text ? 'Alles steht im Chat. Nur noch Enter.' : '')
  }
  const turn = (d: number) => setOrder(o => d > 0 ? [o[1], o[2], o[0]] : [o[2], o[0], o[1]])
  const last = useRef(0)
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (/INPUT|TEXTAREA/.test((e.target as Element).tagName)) return; if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1) }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [])
  // echte Bewegungsunschärfe: Stärke folgt der Geschwindigkeit jedes Fensters
  const ring = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = ring.current!
    if (box.closest('.still') || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const cards = [...box.querySelectorAll<HTMLElement>('.card')], nodes = [...document.querySelectorAll('.mb feGaussianBlur')]
    let prev: number[] = [], id = 0, then = performance.now()
    const end = then + 1200
    const stop = () => { box.classList.remove('moving'); cards.forEach(c => c.style.filter = '') }
    const step = (now: number) => {
      const x = cards.map(c => { const r = c.getBoundingClientRect(); return r.left + r.width / 2 }), dt = Math.max(now - then, 8); then = now
      cards.forEach((c, i) => {
        const b = prev.length ? Math.min(30, Math.abs(x[i] - prev[i]) * 16.7 / dt * .55 * Math.max(1, 900 / box.clientWidth)) : 0
        const s = Math.round(b) + ' 0'; if (nodes[i].getAttribute('stdDeviation') !== s) nodes[i].setAttribute('stdDeviation', s); const f = b > .8 ? `url("#mb${i}")` : ''; if (c.style.filter !== f) c.style.filter = f
      })
      prev = x
      if (now < end) id = requestAnimationFrame(step); else stop()
    }
    box.classList.add('moving'); id = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(id); stop() }
  }, [order])
  const submit = async () => {
    if (!msg.trim() && !text) return
    const all = [context, msg.trim(), text].filter(Boolean).join('\n\n')
    setSent(l => [...l, msg.trim() || 'Paket übergeben']); setMsg('')
    if (!window.nexus) { await copy(all); setNote('Vorschau: Text kopiert. Abschicken geht in der Desktop-App.'); return }
    let picture: string | undefined
    if (picked.length && await copyImages(true)) picture = sheet.current
    setNote('Wird an Claude geschickt …')
    setNote(await window.nexus.send(all, picture) ? 'An Claude geschickt.' : 'Kopiert. In Claude Strg + V und Enter.')
    setTexts([]); setPicked([])
  }
  const sheet = useRef('')
  return <div className="work">
    <svg className="mb" width="0" height="0" aria-hidden="true">{[0, 1, 2].map(i => <filter key={i} id={'mb' + i} x="-30%" width="160%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation="0 0" /></filter>)}</svg>
    <div className="stage" onWheel={e => { const d = e.deltaX + e.deltaY; if (Math.abs(d) > 15 && Date.now() - last.current > 800) { last.current = Date.now(); turn(d > 0 ? 1 : -1) } }} onTouchStart={e => touch.current = (e.target as Element).closest('.left,.right,.pin') ? NaN : e.touches[0].clientX}
      onTouchEnd={e => { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 60) pick(order[d < 0 ? 2 : 0]) }}>
      <div className={'ring' + (pin ? order.indexOf(pin) === 2 ? ' split split-r' : ' split split-l' : '')} ref={ring}>{providers.map(p => {
        const slot = order.indexOf(p.id), on = slot === 1 || pin === p.id
        return <section key={p.id} className={'card ' + ['left', 'center', 'right'][slot] + (p.id === 'claude' && chat ? ' chat' : '') + (pin === p.id ? ' pin' : '')} style={{ '--c': p.color } as CSSProperties} onClick={() => !on && !drag.current.moved && pick(p.id)} onPointerDown={e => { drag.current.moved = false; grab(e, slot) }} onPointerUp={e => drop(e, p.id, slot)} onPointerCancel={e => drop(e, p.id, slot)} aria-label={p.name} onPointerMove={e => { pull(e); const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--mx', (e.clientX - r.left) / r.width * 100 + '%'); e.currentTarget.style.setProperty('--my', (e.clientY - r.top) / r.height * 100 + '%') }}>
          <header><img className="logo" src={logos[p.id]} alt="" /><b>{p.name}</b>{pin === p.id && <button className="unpin" aria-label="Lösen" onClick={e => { e.stopPropagation(); setPin(null) }}>×</button>}</header>
          <div className="body"><div className={'art ' + p.id} aria-hidden="true"><s /><s /></div><img className="mark" src={logos[p.id]} alt="" />{p.id !== 'claude' && window.nexus ? <webview src={p.url} partition="persist:ai" allowpopups={'true' as unknown as boolean} />
            : p.id === 'claude' && inside && window.nexus ? <webview src="https://claude.ai/new" partition="persist:ai" allowpopups={'true' as unknown as boolean} />
            : p.id === 'claude' && chat ? <div className="compose">
              <div className="log">{sent.map((m, i) => <p key={i}>{m}</p>)}</div>
              <textarea autoFocus rows={3} disabled={!on} value={msg} onChange={e => setMsg(e.target.value)} placeholder="Schreib an Claude, Enter schickt ab" onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }} />
              {texts.length + picked.length > 0 && <span>Hängt an: Texte {texts.length}, Bilder {picked.length}</span>}
              <button disabled={!on} onClick={() => setChat(false)}>Schließen</button></div>
            : <div className="hello"><b>{p.name}</b>
              {p.id === 'claude' ? <>
                <span>{texts.length + picked.length ? `Bereit: Texte ${texts.length + (prompt.trim() ? 1 : 0)}, Bilder ${picked.length}` : 'Deine Zentrale. Kopiertes aus ChatGPT und Bilder aus Gemini landen hier.'}</span>
                {texts.length > 0 && <ul className="pack">{texts.map((x, n) => <li key={n}><b>{x.from}</b><em>{x.text}</em><button aria-label="Entfernen" disabled={!on} onClick={() => setTexts(l => l.filter((_, k) => k !== n))}>×</button></li>)}</ul>}
                <button className="accent" disabled={!on} onClick={() => setChat(true)}>Neuer Chat</button>
                {window.nexus && <button disabled={!on} onClick={() => setInside(true)}>Hier im Fenster chatten</button>}
                <button disabled={!on} onClick={() => toClaude(false)}>Letzte Chats</button>
                {picked.length > 0 && <button disabled={!on} onClick={async () => { if (await copyImages()) setInfo('Bilder kopiert. Strg + V in Claude.') }}>Bilder kopieren</button>}
                <button disabled={!on} onClick={async () => { try { const t = await (window.nexus ? window.nexus.read() : navigator.clipboard.readText()); if (t) addText({ from: 'Zwischenablage', text: t.slice(0, 6000) }) } catch { setInfo('Zwischenablage nicht lesbar.') } }}>Einfügen</button>
                {(texts.length + picked.length > 0) && <button disabled={!on} onClick={() => { setTexts([]); setPicked([]); setPrompt(''); setInfo('') }}>Leeren</button>}
                {info && <span role="status">{info}</span>}
              </> : <><span>In der Desktop-App erscheint hier die Website.</span><button disabled={!on} onClick={() => open(p.url)}>Website öffnen</button></>}</div>}</div>
        </section>
      })}</div>
      {note && <div className="toast" role="status">{note}</div>}
      <div className="dock"><button className="accent" onClick={newChats}>Neuer Chat</button><button aria-label="Zurück" onClick={() => turn(-1)}>‹</button>
        {providers.map(p => <button key={p.id} className="dot" aria-label={p.name} aria-pressed={order[1] === p.id} onClick={() => order[1] !== p.id && pick(p.id)} />)}
        <button aria-label="Weiter" onClick={() => turn(1)}>›</button><button className="accent" aria-pressed={studio} onClick={() => setStudio(!studio)}>Bilder</button></div>
    </div>
    {studio && <div className="studio">
      <header><b>Bilder</b><button onClick={() => setStudio(false)}>Schließen</button></header>
      <textarea rows={5} value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Bild-Prompt, z. B. in ChatGPT kopiert" />
      <button onClick={paste}>Aus Zwischenablage einfügen</button>
      <button className="accent" disabled={!prompt.trim()} onClick={gemini}>Mit Gemini Bilder erstellen</button>
      <div className="thumbs">{imgs.map(i => <button key={i.path} aria-pressed={picked.includes(i.path)} draggable onDragStart={e => { if (window.nexus) { e.preventDefault(); window.nexus.drag(picked.includes(i.path) ? picked : [i.path]) } }} onClick={() => setPicked(l => l.includes(i.path) ? l.filter(x => x !== i.path) : [...l, i.path])}><img src={i.src} alt="Erstelltes Bild" /></button>)}</div>
      <label className="btn">Bilder von Hand hinzufügen<input type="file" hidden multiple accept="image/png,image/jpeg,image/webp" onChange={async e => { for (const f of [...(e.target.files || [])]) add(window.nexus ? await window.nexus.add(f) : { path: f.name + f.size, src: URL.createObjectURL(f) }) }} /></label>
      <button className="accent" onClick={() => { if (order[1] !== 'claude') pick('claude'); setStudio(false) }}>Weiter zu Claude</button>
      {info && <p role="status">{info}</p>}
    </div>}
  </div>
}
