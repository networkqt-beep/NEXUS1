import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { pulse } from './pulse'
import { colors, links, type Mem } from './data'
export const shapes = ['Gehirn', 'Galaxie', 'Netzwerk', 'Kristall'] as const
const N = 2400, R = Math.random, AUTO_MS = 8000
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
function cloud(kind: number) {
  const a = new Float32Array(N * 3)
  const hubs = Array.from({ length: 14 }, () => [(R() - .5) * 4, (R() - .5) * 2.4, (R() - .5) * 2.4])
  for (let i = 0; i < N; i++) {
    let p: number[]
    if (kind === 0) {
      let u = 0, v = 0 // Punkte entlang der Windungen
      do { u = R() * Math.PI * 2; v = Math.acos(2 * R() - 1) } while (Math.abs(Math.sin(6 * u + 3 * Math.sin(5 * v))) > .45 && R() < .85)
      const side = i % 2 ? 1 : -1
      const f = 1 + .09 * Math.sin(9 * u) * Math.sin(8 * v)
      const x = Math.abs(Math.sin(v) * Math.cos(u)) * .95 * f, y = Math.cos(v) * 1.15 * f
      p = [Math.sin(v) * Math.sin(u) * 1.7 * f, y < -.6 ? -.6 + (y + .6) * .4 : y, side * (x + .07)]
    } else if (kind === 1) {
      const r = Math.pow(R(), .7) * 2.4, t = r * 2.2 + (i % 3) * 2.09 + (R() - .5) * .6
      p = [Math.cos(t) * r, (R() - .5) * .25 + Math.sin(t) * r * .3, Math.sin(t) * r]
    } else if (kind === 2) {
      const h = hubs[i % 14], n = hubs[(i + 1) % 14], k = R()
      p = i % 3 ? h.map(c => c + (R() - .5) * .25) : h.map((c, j) => c + (n[j] - c) * k)
    } else {
      const w = [R(), R(), R()]
      if (i % 3 === 0) w[i % 9 / 3] = 0 // Punkte auf den Kanten
      const sum = w[0] + w[1] + w[2]
      p = w.map((v, j) => (R() < .5 ? -1 : 1) * v / sum * (j === 1 ? 1.75 : 1.4))
    }
    a.set(p, i * 3)
  }
  return a
}
const MAX = 600
type Props = { shape: number; animate: boolean; onNext: () => void; mems: Mem[]; onSelect: (m: Mem) => void; pairs: string[][]; onConnect: (a: string, b: string) => void; base: number; focus: { t: string; n: number } | null }
export default function Brain(props: Props) {
  const host = useRef<HTMLDivElement>(null), s = useRef(props)
  s.current = props
  useEffect(() => {
    const el = host.current!
    let gl: THREE.WebGLRenderer
    try { gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }) } catch { el.textContent = '3D ist auf diesem Gerät nicht verfügbar.'; return }
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 50), world = new THREE.Group()
    cam.position.z = 5.2; scene.add(world)
    // Bewegungsunschärfe: das letzte Bild wird nur teilweise gelöscht, so ziehen Punkte Spuren
    const fade = new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
    const veil = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.PlaneGeometry(2, 2)
    veil.add(new THREE.Mesh(quad, fade)); gl.autoClear = false
    const all = shapes.map((_, i) => cloud(i)), pos = all[s.current.shape].map(n => n * (s.current.animate ? 1.6 : 1)), vel = new Float32Array(N * 3)
    const buf = (n: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); return g }
    const mat = (o: THREE.PointsMaterialParameters) => new THREE.PointsMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o })
    const dot = document.createElement('canvas'); dot.width = dot.height = 64
    const c = dot.getContext('2d')!, grad = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, '#fff'); grad.addColorStop(.35, '#fffc'); grad.addColorStop(1, '#fff0'); c.fillStyle = grad; c.fillRect(0, 0, 64, 64)
    const map = new THREE.CanvasTexture(dot)
    const cloudGeo = buf(N), nodeGeo = buf(MAX), lineGeo = buf(1600), pulseGeo = buf(800)
    nodeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3))
    const tint = new Float32Array(N * 3), col = new THREE.Color()
    for (let i = 0; i < N; i++) { col.setScalar(.35 + .65 * R()).toArray(tint, i * 3) }
    cloudGeo.setAttribute('color', new THREE.BufferAttribute(tint, 3))
    const mats = [mat({ map, vertexColors: true, size: .065, opacity: .85 }), mat({ map, vertexColors: true, size: .17 }), mat({ map, color: '#fff', size: .07 })]
    const lineMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false })
    const parts = [new THREE.Points(cloudGeo, mats[0]), new THREE.Points(nodeGeo, mats[1]), new THREE.LineSegments(lineGeo, lineMat), new THREE.Points(pulseGeo, mats[2])]
    parts.forEach(p => { p.frustumCulled = false; world.add(p) })
    const layer = document.createElement('div'); layer.className = 'labels'
    el.append(gl.domElement, layer); gl.setPixelRatio(Math.min(devicePixelRatio, 2))
    let w = 1, h = 1
    const size = () => { if (!el.clientWidth || !el.clientHeight) return; w = el.clientWidth; h = el.clientHeight; gl.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); gl.render(scene, cam) }
    const ro = new ResizeObserver(size); ro.observe(el); size()

    const fingers = new Map<number, { x: number; y: number }>()
    let hover: { x: number; y: number } | null = null
    let spinX = 0, spinY = 0, zoom = 1, goalZoom = 1, pinch = 0, moved = 0, since = 0, held = 0, shown = s.current.shape, last = performance.now()
    const moved_: Record<string, number[]> = (() => { try { return JSON.parse(localStorage.getItem('nexus-moved') || '{}') } catch { return {} } })()
    let grab = -1, pairs: string[][] = []
    const off: THREE.Vector3[] = [], goalOff: THREE.Vector3[] = [], tmp = new THREE.Vector3()
    let mems: Mem[] = [], edges: [number, number][] = []
    const born: number[] = [], screen: { x: number; y: number; z: number }[] = []
    const at = (i: number) => ((i * 97) % N) * 3 // Gedanke reitet auf einem Partikel
    const rel = (e: { clientX: number; clientY: number }) => { const r = el.getBoundingClientRect(); return { x: (e.clientX - r.left) * w / r.width, y: (e.clientY - r.top) * h / r.height } }
    const down = (e: PointerEvent) => { el.setPointerCapture(e.pointerId); if (!fingers.size) { moved = 0; held = performance.now() } fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); hover = rel(e); const p = hover; grab = fingers.size === 1 ? screen.findIndex(n => n.z > -.3 && Math.hypot(n.x - p.x, n.y - p.y) < 26) : -1 }
    const move = (e: PointerEvent) => {
      hover = rel(e); since = 0
      const f = fingers.get(e.pointerId); if (!f) return
      const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy)
      if (grab >= 0 && fingers.size === 1) { const k = 3.8 / h / zoom; goalOff[grab].add(tmp.set(dx * k, -dy * k, 0).applyQuaternion(world.quaternion.clone().invert())); return }
      if (fingers.size === 1) { spinY = dx * .0035 / zoom; spinX = dy * .0035 / zoom; return }
      const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinch) goalZoom = clamp(goalZoom * d / pinch, .7, 8)
      pinch = d; moved += 20
    }
    const up = (e: PointerEvent) => {
      if (!fingers.delete(e.pointerId)) return
      pinch = 0
      if (grab >= 0 && moved >= 8) { const p = rel(e), to = screen.findIndex((n, i) => i !== grab && Math.hypot(n.x - p.x, n.y - p.y) < 28); if (to >= 0) s.current.onConnect(mems[grab].title, mems[to].title) }
      if (grab >= 0 && moved >= 8) { moved_[mems[grab].title] = goalOff[grab].toArray(); try { localStorage.setItem('nexus-moved', JSON.stringify(moved_)) } catch { /* Speicher voll */ } }
      grab = -1
      if (e.type === 'pointerup' && !fingers.size && moved < 8) {
        const p = rel(e), hit = screen.findIndex(n => n.z > -.3 && Math.hypot(n.x - p.x, n.y - p.y) < 20)
        if (hit >= 0) s.current.onSelect(mems[hit])
        else for (let i = 0; i < vel.length; i++) vel[i] += pos[i] * R() * (performance.now() - held > 500 ? .05 : .02) // Schockwelle
      }
      if (e.pointerType !== 'mouse') hover = null
    }
    const leave = () => { if (!fingers.size) hover = null }
    const wheel = (e: WheelEvent) => { e.preventDefault(); goalZoom = clamp(goalZoom * Math.exp(-e.deltaY * .0015), .7, 8); since = 0 }
    const reset = () => { goalZoom = 1 }
    const events = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, pointerleave: leave, dblclick: reset } as unknown as Record<string, EventListener>
    for (const k in events) el.addEventListener(k, events[k])
    el.addEventListener('wheel', wheel, { passive: false })

    const v = new THREE.Vector3(), push = new THREE.Vector3(), inv = new THREE.Quaternion()
    let calmBass = 0, kick = 0
    let id = 0, frame = 0, near = s.current.base, seen = 0, aim: { x: number; y: number } | null = null
    const tick = (now: number) => {
      id = requestAnimationFrame(tick)
      if (++frame % 2 && document.querySelector('.ring.moving')) return // während der Drehung halbe Rate
      const { shape, animate, onNext } = s.current, dt = Math.min(now - last, 100); last = now
      if (s.current.mems !== mems || s.current.pairs !== pairs) {
        pairs = s.current.pairs
        mems = s.current.mems.slice(-MAX); edges = links(mems, pairs); layer.textContent = ''
        const col = nodeGeo.attributes.color, k = new THREE.Color()
        mems.forEach((m, i) => { k.set(colors[m.tag] || '#fff'); col.setXYZ(i, k.r, k.g, k.b); born[i] ??= now + i * 15; const d = document.createElement('span'); d.textContent = m.title; layer.append(d) })
        born.length = mems.length; off.length = goalOff.length = 0; col.needsUpdate = true
      }
      if (shape !== shown) { shown = shape; since = 0 }
      calmBass += (pulse.v - calmBass) * .04; kick += (Math.max(0, pulse.v - calmBass) - kick) * .25
      world.scale.setScalar(animate ? 1 + Math.sin(now * .0009) * .006 + Math.min(kick, .3) * .05 : 1)
      zoom += (goalZoom - zoom) * .08; near += (s.current.base - near) * .06; cam.zoom = zoom * near; cam.updateProjectionMatrix(); el.classList.toggle('deep', zoom > 3); mats[0].size = .065 * Math.sqrt(near)
      // angeklickter Gedanke: nach vorne drehen und heranfahren
      const f = s.current.focus
      if (f && f.n !== seen && mems.length) {
        seen = f.n; const i = mems.findIndex(m => m.title === f.t)
        if (i >= 0) { const [x, y, z] = [0, 1, 2].map(j => pos[at(i) + j] + (off[i]?.getComponent(j) || 0)); aim = { y: -Math.atan2(x, z), x: clamp(Math.atan2(y, Math.hypot(x, z)), -1.2, 1.2) }; goalZoom = 2.4 }
      }
      if (fingers.size) aim = null
      if (aim) { const d = aim.y - world.rotation.y; world.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * .09; world.rotation.x += (aim.x - world.rotation.x) * .09; spinX = spinY = 0 }
      mats[1].size = .17 * Math.min(zoom, 2.6); mats[2].size = .07 * Math.sqrt(zoom); 
      const calm = zoom > 1.4
      if (animate && !calm && !fingers.size && (since += dt) > AUTO_MS) { since = 0; onNext() }
      world.rotation.y += spinY + (animate && !calm ? .0007 : 0); world.rotation.x = clamp(world.rotation.x + spinX, -1.2, 1.2)
      spinX *= .9; spinY *= .9
      world.updateMatrixWorld(); inv.copy(world.quaternion).invert()
      const goal = all[shape], magnet = fingers.size === 1 && moved < 30 && now - held > 500
      const hx = hover ? hover.x / w * 2 - 1 : 0, hy = hover ? 1 - hover.y / h * 2 : 0
      for (let i = 0; i < pos.length; i += 3) {
        for (let j = i; j < i + 3; j++) { vel[j] = (vel[j] + (goal[j] - pos[j]) * .02) * .7; pos[j] += vel[j] }
      }
      ;(cloudGeo.attributes.position.array as Float32Array).set(pos)
      const np = nodeGeo.attributes.position, lp = lineGeo.attributes.position, pp = pulseGeo.attributes.position
      const star = zoom > 1.6 ? mems.findIndex(m => m.title === s.current.focus?.t) : -1 // gesuchter Gedanke hat Vorrang
      const used: { x: number; y: number }[] = star >= 0 && screen[star] ? [screen[star]] : []
      screen.length = mems.length
      mems.forEach((_, i) => { const m = mems[i].title; off[i] ??= new THREE.Vector3(); goalOff[i] ??= new THREE.Vector3().fromArray(moved_[m] || [0, 0, 0]) })
      off.forEach((o, i) => o.lerp(goalOff[i], .22))
      mems.forEach((_, i) => {
        const grow = clamp((now - born[i]) / 900, 0, 1), e = 1 - (1 - grow) ** 3, a = at(i)
        np.setXYZ(i, pos[a] * e + off[i].x, pos[a + 1] * e + off[i].y, pos[a + 2] * e + off[i].z) // neue Gedanken fliegen aus der Mitte ein
        v.fromBufferAttribute(np, i).applyMatrix4(world.matrixWorld); const z = v.z; v.project(cam)
        const p = screen[i] = { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, z }
        const label = layer.children[i] as HTMLElement
        label.style.fontWeight = i === star ? '700' : ''
        const show = i === star || zoom > 1.6 && z > .2 && p.x > 0 && p.x < w - 40 && p.y > 8 && p.y < h - 8 && !used.some(u => Math.abs(u.x - p.x) < 110 && Math.abs(u.y - p.y) < 22)
        if (show) used.push(p)
        label.style.opacity = show ? '1' : '0'; label.style.transform = `translate(${p.x + 9}px,${p.y - 9}px)`
      })
      edges.forEach(([a, b], i) => {
        lp.setXYZ(i * 2, np.getX(a), np.getY(a), np.getZ(a)); lp.setXYZ(i * 2 + 1, np.getX(b), np.getY(b), np.getZ(b))
        const t = animate ? (now * .00035 + i * .137) % 1 : .5
        pp.setXYZ(i, np.getX(a) + (np.getX(b) - np.getX(a)) * t, np.getY(a) + (np.getY(b) - np.getY(a)) * t, np.getZ(a) + (np.getZ(b) - np.getZ(a)) * t)
      })
      nodeGeo.setDrawRange(0, mems.length); lineGeo.setDrawRange(0, edges.length * 2); pulseGeo.setDrawRange(0, edges.length)
      for (const g of [cloudGeo, nodeGeo, lineGeo, pulseGeo]) g.attributes.position.needsUpdate = true
      let flow = 0
      for (let i = 0; i < vel.length; i += 90) flow += Math.abs(vel[i])
      const moving = animate && (Math.abs(spinX) + Math.abs(spinY) > .006 || Math.abs(goalZoom - zoom) > .02 || flow / (vel.length / 90) > .004)
      fade.opacity = moving ? .45 : 1
      const dim = fade.opacity * Math.min(1, zoom) ** 2
      mats[0].opacity = .55 * dim; mats[1].opacity = .9 * dim; mats[2].opacity = .8 * dim; lineMat.opacity = .2 * dim / Math.max(1, zoom)
      gl.clearDepth(); gl.render(veil, flat); gl.render(scene, cam)
    }
    id = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(id); ro.disconnect()
      for (const k in events) el.removeEventListener(k, events[k])
      el.removeEventListener('wheel', wheel)
      ;[cloudGeo, nodeGeo, lineGeo, pulseGeo, ...mats, lineMat, map, fade, quad].forEach(x => x.dispose()); gl.dispose(); gl.forceContextLoss(); gl.domElement.remove(); layer.remove()
    }
  }, [])
  return <div className="brain" ref={host} role="img" aria-label={`3D-Gedächtnis als ${shapes[props.shape]}, ${props.mems.length} Gedanken`} />
}
