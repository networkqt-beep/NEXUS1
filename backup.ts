const str = (x: unknown): x is string => typeof x === 'string'
// nur geprüfte Daten übernehmen, damit eine falsche Datei die App nicht kaputt macht
export function readBackup(raw: string) {
  const d = JSON.parse(raw)
  if (!d || !Array.isArray(d.thoughts) || !Array.isArray(d.projects)) throw new Error('keine NEXUS-Sicherung')
  const list = (x: unknown) => (Array.isArray(x) ? x : [])
  const mem = (x: unknown) => list(x).filter(m => m && str(m.title) && str(m.tag))
  return { animate: d.animate !== false, beat: d.beat !== false, thoughts: mem(d.thoughts), vault: mem(d.vault), projects: d.projects.filter(str),
    pairs: list(d.pairs).filter(p => Array.isArray(p) && p.every(str)), active: str(d.active) ? d.active : '',
    info: Object.fromEntries(Object.entries(d.info || {}).filter(([, v]) => str(v))),
    prompts: list(d.prompts).filter(p => p && str(p.title) && str(p.text)).map((p, i) => ({ id: +p.id || i + 1, title: p.title, tag: str(p.tag) ? p.tag : '', text: p.text, fav: !!p.fav, old: list(p.old).filter(str) })) }
}
export function saveFile(name: string, text: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
