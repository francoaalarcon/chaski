const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('chaski', {
  snapshot: () => ipcRenderer.invoke('chaski:snapshot'),
  pickFolder: () => ipcRenderer.invoke('chaski:pick-folder'),
  saveSettings: (v) => ipcRenderer.invoke('chaski:save-settings', v),
  deleteAll: () => ipcRenderer.invoke('chaski:delete-all'),
  openRelease: () => ipcRenderer.invoke('chaski:open-release'),
  setLanguage: (l) => ipcRenderer.invoke('chaski:set-language', l),
  chats: (q) => ipcRenderer.invoke('chaski:chats', q),
  chat: (id) => ipcRenderer.invoke('chaski:chat', id),
  search: (q) => ipcRenderer.invoke('chaski:search', q),
  files: (v) => ipcRenderer.invoke('chaski:files', v),
  showFile: (id) => ipcRenderer.invoke('chaski:show-file', id),
  openDataFolder: () => ipcRenderer.invoke('chaski:open-data'),
  onEvent: (cb) => {
    const handler = (_ev, e, stats) => cb(e, stats);
    ipcRenderer.on('chaski:event', handler);
    return () => ipcRenderer.removeListener('chaski:event', handler);
  },
});
