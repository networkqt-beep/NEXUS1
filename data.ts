export type Mem = { title: string; tag: string; links?: string[] }
export const colors: Record<string, string> = { NEXUS: '#ffffff', NOVA: '#d9d9d9', Wissen: '#bdbdbd', Idee: '#a3a3a3', Chat: '#8a8a8a' }
// wie Obsidian: [[Titel]] verlinkt direkt, sonst verbinden sich Gedanken desselben Themas
export function links(m: Mem[], pairs: string[][] = []) {
  const out: [number, number][] = []
  m.forEach((a, i) => {
    m.slice(0, i).map((b, j) => [b, j] as const).filter(([b]) => b.tag === a.tag).slice(-2).forEach(([, j]) => out.push([j, i]))
    m.forEach((b, j) => { if (i !== j && (a.title.includes(`[[${b.title}]]`) || a.links?.includes(b.title))) out.push([j, i]) })
    if (i && i % 4 === 0) out.push([(i * 7) % i, i])
  })
  for (const [x, y] of pairs) { const a = m.findIndex(n => n.title === x), b = m.findIndex(n => n.title === y); if (a >= 0 && b >= 0) out.unshift([a, b]) }
  return out.slice(0, 800)
}
