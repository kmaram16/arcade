// KMM LEGENDS — Electron main process. Opens a window and loads the built
// web game (dist/index.html). CommonJS (.cjs) so it works even though the
// project's package.json is type:module.
const { app, BrowserWindow, Menu } = require('electron')
const path = require('path')

Menu.setApplicationMenu(null) // no menu bar — it's a game

function createWindow() {
  const win = new BrowserWindow({
    width: 1120,
    height: 680,
    minWidth: 800,
    minHeight: 480,
    backgroundColor: '#0a0e1a',
    autoHideMenuBar: true,
    title: 'KMM Legends',
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  })

  // F11 toggles fullscreen; Esc leaves fullscreen (the game uses Esc in-menu too).
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen())
  })

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
