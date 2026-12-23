// Läuft in den ChatGPT-/Gemini-Fenstern: fügt nur Knöpfe hinzu, gelesen wird erst bei deinem Klick
const { ipcRenderer } = require('electron')
const png = async src => {
  try {
    const bmp = await createImageBitmap(await (await fetch(src)).blob()), c = document.createElement('canvas')
    c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0); return c.toDataURL('image/png')
  } catch { return src } // dann lädt das Hauptprogramm das Bild
}
const sendImage = async src => ipcRenderer.invoke('clip', { image: await png(src) })
ipcRenderer.on?.('grab', (_e, src) => sendImage(src))
const button = run => {
  const b = document.createElement('button'), label = 'Kopieren für Claude'
  b.type = 'button'; b.textContent = label; b.dataset.nexus = '1'
  b.style.cssText = 'display:block;width:max-content;margin:8px 0;padding:6px 14px;border-radius:99px;border:1px solid #d97757;background:#d9775726;color:inherit;font:600 13px system-ui;cursor:pointer;position:relative;z-index:5'
  b.onclick = async e => { e.preventDefault(); e.stopPropagation(); b.textContent = 'Wird übergeben …'; await run(); b.textContent = label }
  return b
}
setInterval(() => {
  if (!['chatgpt.com', 'gemini.google.com'].includes(location.hostname)) return
  document.querySelectorAll('[data-message-author-role="assistant"], message-content').forEach(m => {
    if (m.innerText.length > 200 && !m.nextElementSibling?.dataset.nexus) m.after(button(() => ipcRenderer.invoke('clip', { text: m.innerText.slice(0, 60000) })))
  })
  document.querySelectorAll('img').forEach(img => {
    const box = img.closest('button, a') || img
    if (img.naturalWidth >= 400 && img.width >= 180 && !box.nextElementSibling?.dataset.nexus) box.after(button(() => sendImage(img.currentSrc || img.src)))
  })
}, 1200)
