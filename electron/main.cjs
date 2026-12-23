const { app, BrowserWindow, shell, ipcMain, clipboard, nativeImage, session, webContents, Menu, globalShortcut, dialog } = require('electron')
const path = require('path'), fs = require('fs'), { execFile } = require('child_process')
const wait = ms => new Promise(r => setTimeout(r, ms))
// Windows: Claude nach vorne holen und Strg + V drücken (nie Enter)
const paste = enter => new Promise(done => execFile('powershell', ['-NoProfile', '-Command', "$s=New-Object -ComObject WScript.Shell; if($s.AppActivate('Claude')){Start-Sleep -Milliseconds 400; $s.SendKeys('^v'); " + (enter ? "Start-Sleep -Milliseconds 700; $s.SendKeys('{ENTER}'); " : '') + "exit 0}; exit 1"], err => done(!err)))
async function insert() {
  if (process.platform !== 'win32') return false
  if (await paste()) return true
  await shell.openExternal('claude://claude.ai/new'); await wait(4500); return paste()
}
const SITES = ['https://chatgpt.com', 'https://gemini.google.com', 'https://claude.ai', 'https://music.youtube.com']
const known = new Set() // nur diese Bilddateien dürfen gezogen werden
const image = p => {
  const ext = path.extname(p).slice(1).toLowerCase()
  if (!['png', 'jpg', 'jpeg', 'webp'].includes(ext)) return null
  known.add(p)
  return { path: p, src: `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${fs.readFileSync(p).toString('base64')}` }
}
app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 1440, height: 900, minWidth: 1000, minHeight: 660, frame: false, backgroundColor: '#0d121b', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: true } })
  const ai = session.fromPartition('persist:ai'), web = session.fromPartition('persist:web')
  web.setPermissionRequestHandler((_wc, _p, done) => done(false))
  app.on('will-quit', () => globalShortcut.unregisterAll())
  globalShortcut.register('Control+Shift+Space', () => { if (w.isFocused()) w.minimize(); else { w.restore(); w.focus() } })
  ai.setPermissionRequestHandler((_wc, p, done) => done(p === 'clipboard-sanitized-write'))
  for (const s of [ai, web]) s.on('will-download', (_e, item) => {
    const name = item.getFilename()
    if (!/\.(png|jpe?g|webp)$/i.test(name)) return // andere Downloads laufen normal mit Speichern-Dialog
    const dir = path.join(app.getPath('userData'), 'images'); fs.mkdirSync(dir, { recursive: true })
    const file = path.join(dir, `${Date.now()}-${path.basename(name)}`)
    item.setSavePath(file)
    item.once('done', (_ev, state) => { if (state === 'completed' && !w.isDestroyed()) w.webContents.send('image', image(file)) })
  })
  w.webContents.on('will-attach-webview', (e, prefs, params) => {
    prefs.preload = path.join(__dirname, 'site.cjs'); prefs.nodeIntegration = false; prefs.contextIsolation = true; prefs.sandbox = true
    const ok = params.partition === 'persist:web' ? params.src.startsWith('https://') : SITES.some(s => params.src.startsWith(s + '/'))
    if (!ok) e.preventDefault()
  })
  // Nur was du IN ChatGPT/Gemini kopierst, wandert automatisch ins Claude-Paket
  const readClipboardText = () => {
    try {
      const value = clipboard.readText()
      return typeof value === 'string' ? value : (value == null ? '' : String(value))
    } catch { return '' }
  }
  let lastClip = readClipboardText()
  const watch = setInterval(() => {
    const f = webContents.getFocusedWebContents()
    const t = readClipboardText()
    if (w.isFocused() && f && f.getType() === 'webview' && !f.getURL().includes('youtube.com') && t && t !== lastClip)
      w.webContents.send('text', { from: f.getURL().includes('gemini') ? 'Gemini' : 'ChatGPT', text: t.slice(0, 6000) })
    lastClip = t
  }, 700)
  w.on('closed', () => clearInterval(watch))
  ipcMain.handle('copyImage', (_e, url) => clipboard.writeImage(nativeImage.createFromDataURL(url)))
  // Enter im Claude-Fenster: neuer Chat, Bilder und Text einfügen, abschicken
  ipcMain.handle('send', async (_e, text, picture) => {
    await shell.openExternal('claude://claude.ai/new'); await wait(2500)
    let ok = process.platform === 'win32'
    if (ok && picture) { clipboard.writeImage(nativeImage.createFromDataURL(picture)); ok = await paste(false); await wait(900) }
    lastClip = text; clipboard.writeText(text)
    return ok && paste(true)
  })
  // Obsidian: alle Notizen lesen, neue nur unter <Vault>/NEXUS anlegen, nie überschreiben
  const memo = path.join(app.getPath('userData'), 'vault.txt')
  const root = () => { try { const p = fs.readFileSync(memo, 'utf8'); return fs.statSync(p).isDirectory() ? p : '' } catch { return '' } }
  const safe = s => String(s).replace(/[\\/:*?"<>|#^\[\]]/g, ' ').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 60) || 'Gedanke'
  const fileOf = (title, tag) => path.join(root(), 'NEXUS', safe(tag), safe(title) + '.md')
  ipcMain.handle('vault', async (_e, pick) => {
    if (pick) { const r = await dialog.showOpenDialog(w, { properties: ['openDirectory'] }); if (r.canceled) return null; fs.writeFileSync(memo, r.filePaths[0]) }
    const dir = root(), out = []
    if (!dir) return null
    const walk = d => {
      try {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
          if (out.length >= 2000 || e.name.startsWith('.')) continue
          const f = path.join(d, e.name)
          if (e.isDirectory()) walk(f)
          else if (/\.md$/i.test(e.name)) {
            const rel = path.relative(dir, f).split(path.sep), text = fs.readFileSync(f, 'utf8').slice(0, 20000)
            out.push({ title: e.name.slice(0, -3), tag: rel[0] === 'NEXUS' && rel.length > 2 ? rel[1] : rel.length > 1 ? rel[0] : 'Notizen', links: [...text.matchAll(/\[\[([^\]|#]+)/g)].slice(0, 20).map(m => m[1].trim().split('/').pop()) })
          }
        }
      } catch { /* Ordner nicht lesbar */ }
    }
    walk(dir); return out
  })
  ipcMain.handle('note', (_e, title, tag) => { if (!root()) return false; try { const f = fileOf(title, tag); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, title + '\n', { flag: 'wx' }); return true } catch { return false } })
  // nur Dateien, die NEXUS selbst so angelegt hat, wandern in den Papierkorb
  ipcMain.handle('unnote', async (_e, title, tag) => { try { const f = fileOf(title, tag); if (root() && fs.readFileSync(f, 'utf8') === title + '\n') await shell.trashItem(f) } catch { /* nichts zu löschen */ } })
  ipcMain.handle('win', (_e, a) => { if (a === 'min') w.minimize(); else if (a === 'max') { if (w.isMaximized()) w.unmaximize(); else w.maximize() } else if (a === 'close') w.close() })
  ipcMain.handle('folder', (_e, from, to) => {
    if (!root()) return
    const a = path.join(root(), 'NEXUS', safe(from)), b = path.join(root(), 'NEXUS', safe(to))
    try {
      fs.mkdirSync(b, { recursive: true })
      for (const n of fs.readdirSync(a)) if (!fs.existsSync(path.join(b, n))) fs.renameSync(path.join(a, n), path.join(b, n))
      fs.rmdirSync(a)
    } catch { /* Ordner fehlt oder ist nicht leer */ }
  })
  const backupDir = path.join(app.getPath('userData'), 'backups')
  ipcMain.handle('backup', (_e, data) => {
    try {
      fs.mkdirSync(backupDir, { recursive: true })
      const f = path.join(backupDir, `nexus-${new Date().toISOString().slice(0, 10)}.json`)
      fs.writeFileSync(f, String(data), { flag: 'wx' })
      for (const old of fs.readdirSync(backupDir).filter(n => /^nexus-\d{4}-\d\d-\d\d\.json$/.test(n)).sort().slice(0, -7)) fs.unlinkSync(path.join(backupDir, old))
    } catch { /* heute schon gesichert */ }
  })
  ipcMain.handle('backups', () => { fs.mkdirSync(backupDir, { recursive: true }); return shell.openPath(backupDir) })
  ipcMain.handle('clip', async (e, data) => {
    if (e.sender.getType() !== 'webview') return
    const note = text => w.webContents.send('note', text)
    if (typeof data.text === 'string') {
      lastClip = data.text; clipboard.writeText(data.text)
      w.webContents.send('text', { from: e.sender.getURL().includes('gemini') ? 'Gemini' : 'ChatGPT', text: data.text.slice(0, 6000) })
    } else {
      let img = nativeImage.createEmpty()
      try {
        const src = String(data.image)
        if (src.startsWith('data:image/')) img = nativeImage.createFromDataURL(src)
        else if (/^https:\/\/([\w-]+\.)*(googleusercontent\.com|oaiusercontent\.com|google\.com|chatgpt\.com)\//.test(src)) img = nativeImage.createFromBuffer(Buffer.from(await (await ai.fetch(src)).arrayBuffer()))
      } catch { }
      if (img.isEmpty()) return note('Bild nicht lesbar. Bitte herunterladen.')
      const dir = path.join(app.getPath('userData'), 'images'); fs.mkdirSync(dir, { recursive: true })
      const file = path.join(dir, `${Date.now()}.png`); fs.writeFileSync(file, img.toPNG())
      w.webContents.send('image', image(file)); clipboard.writeImage(img)
    }
    note('Wird in Claude eingefügt …')
    note(await insert() ? 'In Claude eingefügt. Nur noch Enter.' : 'Kopiert. Drücke in Claude Strg + V.')
  })
  app.on('web-contents-created', (_e, c) => c.on('context-menu', (_ev, p) => {
    if (c.getType() !== 'webview') return
    const items = []
    if (p.mediaType === 'image') items.push({ label: 'Bild für Claude kopieren', click: () => c.send('grab', p.srcURL) })
    if (p.selectionText) items.push({ label: 'Auswahl für Claude kopieren', click: () => { clipboard.writeText(p.selectionText); insert() } })
    if (items.length) Menu.buildFromTemplate([...items, { role: 'copy', label: 'Kopieren' }]).popup()
  }))
  ipcMain.handle('open', (_e, u) => /^(https|claude):\/\//.test(u) && shell.openExternal(u))
  ipcMain.handle('read', () => clipboard.readText())
  ipcMain.handle('copy', (_e, t) => clipboard.writeText(t))
  ipcMain.handle('add', (_e, p) => p ? image(p) : null)
  ipcMain.on('drag', (e, list) => {
    const files = list.filter(f => known.has(f) && fs.existsSync(f))
    if (!files.length) return
    let icon = nativeImage.createFromPath(files[0])
    icon = icon.isEmpty() ? nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==') : icon.resize({ width: 96 })
    e.sender.startDrag({ file: files[0], files, icon })
  })
  w.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' } })
  w.loadFile(path.join(__dirname, '../dist/index.html'))
  w.webContents.on('did-finish-load', () => console.log('NEXUS geladen'))
})
app.on('window-all-closed', () => app.quit())
