const { contextBridge, ipcRenderer, webUtils } = require('electron')
contextBridge.exposeInMainWorld('nexus', {
  copyImage: u => ipcRenderer.invoke('copyImage', u),
  onText: cb => { const h = (_e, t) => cb(t); ipcRenderer.on('text', h); return () => ipcRenderer.removeListener('text', h) },
  onNote: cb => { const h = (_e, t) => cb(t); ipcRenderer.on('note', h); return () => ipcRenderer.removeListener('note', h) },
  send: (t, i) => ipcRenderer.invoke('send', t, i),
  vault: p => ipcRenderer.invoke('vault', p), note: (t, g) => ipcRenderer.invoke('note', t, g), unnote: (t, g) => ipcRenderer.invoke('unnote', t, g),
  win: a => ipcRenderer.invoke('win', a), folder: (a, b) => ipcRenderer.invoke('folder', a, b),
  backup: d => ipcRenderer.invoke('backup', d), backups: () => ipcRenderer.invoke('backups'),
  open: u => ipcRenderer.invoke('open', u), read: () => ipcRenderer.invoke('read'), copy: t => ipcRenderer.invoke('copy', t),
  drag: p => ipcRenderer.send('drag', p), add: f => ipcRenderer.invoke('add', webUtils.getPathForFile(f)),
  onImage: cb => { const h = (_e, i) => cb(i); ipcRenderer.on('image', h); return () => ipcRenderer.removeListener('image', h) },
})
