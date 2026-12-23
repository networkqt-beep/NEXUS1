import { useEffect, useRef, useState } from 'react'
import { pulse } from '../memory/pulse'
type Track = { title: string; artist: string; cover: string; playing: boolean; pos: number; dur: number }
type View = HTMLElement & { executeJavaScript(code: string, gesture?: boolean): Promise<unknown> }
// liest, was YouTube Music selbst an Windows meldet (Media Session) und das Video-Element
const READ = `(()=>{const v=document.querySelector('video'),m=navigator.mediaSession&&navigator.mediaSession.metadata;if(!v||!m)return null;const a=m.artwork||[];return{title:m.title,artist:m.artist,cover:a.length?a[a.length-1].src:'',playing:!v.paused,pos:v.currentTime,dur:v.duration||0}})()`
const BEAT = `(()=>{try{const v=document.querySelector('video');if(!v||v.paused)return 0;let n=window.__nexus;if(!n||n.v!==v){n&&n.c.close();const c=new AudioContext(),a=c.createAnalyser();a.fftSize=256;a.smoothingTimeConstant=.5;c.createMediaStreamSource(v.captureStream()).connect(a);n=window.__nexus={v,c,a,d:new Uint8Array(a.frequencyBinCount)}}n.c.resume();n.a.getByteFrequencyData(n.d);return(n.d[1]+n.d[2]+n.d[3]+n.d[4])/1020}catch(e){return 0}})()`
const VIDEO = "const v=document.querySelector('video');"
const time = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
export default function Player({ beat }: { beat: boolean }) {
  const view = useRef<View>(null)
  const [show, setShow] = useState(false), [used, setUsed] = useState(false), [t, setT] = useState<Track | null>(null), [seek, setSeek] = useState<number | null>(null)
  const run = async (code: string) => { try { return await view.current?.executeJavaScript(code, true) } catch { return null } }
  useEffect(() => { if (!used) return; const i = setInterval(async () => setT((await run(READ)) as Track | null), 800); return () => clearInterval(i) }, [used])
  useEffect(() => {
    if (!beat || !t?.playing) return
    const i = setInterval(async () => { pulse.v = Number(await run(BEAT)) || 0 }, 66)
    return () => { clearInterval(i); pulse.v = 0 }
  }, [beat, t?.playing])
  const openMusic = () => { setUsed(true); setShow(!show) }
  const commit = () => { if (seek !== null) { run(`{${VIDEO}if(v)v.currentTime=${seek}}`); setSeek(null) } }
  const off = !t
  return <>
    <div className="player">
      <button className={'disc' + (t?.playing ? ' on' : '')} aria-label="YouTube Music öffnen" onClick={openMusic}>{t?.cover ? <img src={t.cover} alt="" /> : <span>♪</span>}</button>
      <div className="info">
        <b>{t?.title || 'Keine Musik'}</b>
        <small>{t?.artist || (window.nexus ? 'Platte antippen: YouTube Music' : 'Nur in der Desktop-App')}</small>
        {t && <><div className="keys">
          <button aria-label="Vorheriger Song" disabled={off} onClick={() => run("document.querySelector('ytmusic-player-bar .previous-button')?.click()")}>⏮</button>
          <button aria-label={t.playing ? 'Pause' : 'Play'} onClick={() => run(`{${VIDEO}if(v)v.paused?v.play():v.pause()}`)}>{t.playing ? '❚❚' : '▶'}</button>
          <button aria-label="Nächster Song" onClick={() => run("document.querySelector('ytmusic-player-bar .next-button')?.click()")}>⏭</button></div>
          <div className="line"><span>{time(seek ?? t.pos)}</span><input type="range" aria-label="Position" min="0" max={t.dur || 1} step="1" value={seek ?? t.pos} onChange={e => setSeek(+e.target.value)} onPointerUp={commit} onKeyUp={commit} /><span>{time(t.dur)}</span></div></>}
      </div>
    </div>
    <aside className={'ytm' + (show ? ' open' : '')} aria-hidden={!show}>
      <button onClick={() => setShow(false)}>Schließen, Musik läuft weiter</button>
      {!window.nexus ? <p>YouTube Music läuft in der Desktop-App.</p> : used && <webview ref={view as never} src="https://music.youtube.com/" partition="persist:ai" allowpopups={'true' as unknown as boolean} />}
    </aside>
  </>
}
