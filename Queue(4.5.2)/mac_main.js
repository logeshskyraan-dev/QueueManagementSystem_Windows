// main.js (Electron main process) - updated and hardened for macOS quit/close behavior
import { app, shell, BrowserWindow, ipcMain, powerMonitor } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png'
import os from 'os'
import Axios from 'axios'

// IMPORTANT: use a main-process axios instance (do NOT import renderer axios config)
const axiosMain = Axios.create({
  baseURL: 'https://queue.skyraantech.com/dev',
  timeout: 5000 // reasonable default timeout for network calls during shutdown
})

let emp_id = null // set by renderer via IPC
let mainWindow = null // BrowserWindow reference
let isLocked = false // track screen lock state
let isQuitting = false // guard to avoid duplicate cleanup / re-entry

// Helper: get local IPv4 address
function getLocalIPv4() {
  const interfaces = os.networkInterfaces()
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      // Node 18+: iface.family may be 'IPv4' or 4, but typically 'IPv4'
      if ((iface.family === 'IPv4' || iface.family === 4) && !iface.internal) {
        return iface.address
      }
    }
  }
  return 'unknown'
}

// Wrap a promise with a timeout rejection (helps ensure quit doesn't hang)
function withTimeout(promise, ms, name = 'operation') {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${name} timed out after ${ms}ms`)), ms)
    )
  ])
}

// API call: mark user inactive (POST)
function endConnection() {
  if (!emp_id) {
    console.log('endConnection: no emp_id, skipping')
    return Promise.resolve()
  }
  const ip = getLocalIPv4()
  // POST to /logend-connection/:id?ip=...
  return axiosMain
    .post(`/logend-connection/${emp_id}`, null, { params: { ip } })
    .then(() => console.log('User marked as inactive (IP:', ip, ')'))
    .catch((err) => {
      console.error('endConnection error:', err?.message || err)
      // swallow so cleanup can continue
    })
}

// API call: notify server end (POST)
function notifyServerEnd() {
  if (!emp_id) {
    console.log('notifyServerEnd: no emp_id, skipping')
    return Promise.resolve()
  }
  return axiosMain
    .post(`/end-connection/${emp_id}`)
    .then(() => console.log('Server notified of end connection'))
    .catch((err) => {
      console.error('notifyServerEnd error:', err?.message || err)
    })
}

// Helper: notify server that user is active (GET)
function notifyActiveFromMain() {
  if (!emp_id) {
    console.log('notifyActiveFromMain: no emp_id, skipping server ping')
    return Promise.resolve()
  }

  const ip = getLocalIPv4()
  return axiosMain
    .get(`/logactive-users/${emp_id}`, { params: { ip } })
    .then(() => console.log('Server: user marked active (from main) (IP:', ip, ')'))
    .catch((err) => {
      console.error('notifyActiveFromMain error:', err?.message || err)
    })
}

// Notify renderer UI that system unlocked/woke
function notifyWake() {
  if (mainWindow) {
    const payload = {
      empId: emp_id,
      ip: emp_id ? getLocalIPv4() : undefined,
      version: app.getVersion()
    }
    try {
      mainWindow.webContents.send('screen-unlock', payload)
      console.log('main -> renderer screen-unlock sent', payload)
    } catch (err) {
      console.error('Failed to send screen-unlock to renderer', err)
    }
  }
}

// Consolidated cleanup: runs endConnection + notifyServerEnd concurrently and guarded
async function handleAppExit() {
  if (!emp_id) {
    console.log('handleAppExit: no emp_id, nothing to notify')
    // still set isQuitting to true to avoid duplicate attempts
    isQuitting = true
    return
  }

  if (isQuitting) {
    console.log('handleAppExit: already running, skipping')
    return
  }

  isQuitting = true // guard re-entry
  console.log('handleAppExit: starting cleanup for emp_id:', emp_id)

  // Run both calls concurrently but bound each by a timeout to avoid indefinite hang.
  const timeoutMs = 5000 // adjust if needed
  try {
    await Promise.allSettled([
      withTimeout(endConnection(), timeoutMs, 'endConnection'),
      withTimeout(notifyServerEnd(), timeoutMs, 'notifyServerEnd')
    ])
    console.log('handleAppExit: cleanup attempted (some calls may have failed/timed out)')
  } catch (err) {
    // Shouldn't normally reach here because we used allSettled, but log if it happens
    console.error('handleAppExit: unexpected error during cleanup:', err)
  }
}

// Create the main window
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      contextIsolation: true,
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      devTools: !app.isPackaged
    }
  })

  // macOS: handle red close button -> run cleanup & quit the app
  mainWindow.on('close', (e) => {
    // If we've already started quitting, allow the close to proceed.
    if (isQuitting) return

    if (process.platform === 'darwin') {
      // Prevent immediate close; run cleanup then quit
      e.preventDefault()

      console.log('mainWindow.close: intercepted (macOS), running handleAppExit before quit')
      // handleAppExit will set isQuitting to true; protect against re-entry
      handleAppExit()
        .catch((err) => console.error('cleanup during window close failed:', err))
        .finally(() => {
          try {
            // remove listeners and destroy the window to avoid re-entry
            mainWindow.removeAllListeners('close')
            mainWindow.destroy()
          } catch (err) {
            // ignore
          }
          // Now quit the app (this triggers before-quit / will-quit etc. but isQuitting is true)
          app.quit()
        })
    }
    // For non-mac platforms, we let the normal window close behavior happen
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  ipcMain.on('show-main-window', (event) => {
    if (mainWindow) {
      mainWindow.show()
    }
  })
}

// App ready
app.whenReady().then(() => {
  electronApp.setAppUserModelId('Skyraan(Beta)')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  ipcMain.handle('get-app-version', () => app.getVersion())

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))

  // Power monitor events ---------------------------------------------------
  powerMonitor.on('lock-screen', () => {
    console.log('powerMonitor: lock-screen fired')
    isLocked = true
    // mark inactive (fire-and-forget, we don't block)
    endConnection()

    // notify renderer that screen locked
    if (mainWindow) {
      const ip = getLocalIPv4()
      try {
        mainWindow.webContents.send('screen-lock', { empId: emp_id, ip })
      } catch (err) {
        console.error('Failed to send screen-lock to renderer', err)
      }
    }
  })

  powerMonitor.on('suspend', () => {
    console.log('powerMonitor: suspend fired')
    isLocked = true
    endConnection()

    if (mainWindow) {
      const ip = getLocalIPv4()
      try {
        mainWindow.webContents.send('screen-lock', { empId: emp_id, ip })
      } catch (err) {
        console.error('Failed to send screen-lock to renderer', err)
      }
    }
  })

  powerMonitor.on('unlock-screen', async () => {
    console.log('powerMonitor: unlock-screen fired')
    try {
      await notifyActiveFromMain()
    } catch (err) {
      console.error('notifyActiveFromMain threw:', err)
    }
    notifyWake()
    isLocked = false
  })

  powerMonitor.on('resume', async () => {
    console.log('powerMonitor: resume fired')
    try {
      await notifyActiveFromMain()
    } catch (err) {
      console.error('notifyActiveFromMain threw on resume:', err)
    }
    notifyWake()
    isLocked = false
  })
  // ------------------------------------------------------------------------

  // receive emp_id from renderer so main can use it for server pings
  ipcMain.on('emp_id', (_event, id) => {
    if (emp_id) {
      console.log('ipc emp_id received but already set; ignoring new value')
      return
    }
    emp_id = id
    console.log('main: emp_id received from renderer:', emp_id)

    // immediately mark active once emp_id is known (non-blocking)
    const ip = getLocalIPv4()
    axiosMain
      .get(`/logactive-users/${emp_id}`, { params: { ip } })
      .then(() => console.log('User marked as active (IP:', ip, ')'))
      .catch((err) => console.error('Error marking active:', err?.message || err))
  })

  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Handle normal non-macOS window-all-closed: run cleanup then quit
app.on('window-all-closed', async () => {
  if (process.platform !== 'darwin') {
    if (isQuitting) {
      app.quit()
      return
    }

    isQuitting = true
    try {
      // run cleanup but ensure it doesn't hang indefinitely
      await handleAppExit()
    } catch (err) {
      console.error('Error during shutdown (window-all-closed):', err)
    } finally {
      app.quit()
    }
  }
})

// Ensure we mark isQuitting so our window close handler doesn't double-run.
app.on('before-quit', (e) => {
  if (!isQuitting) {
    // Prevent default and run cleanup, then continue quitting
    e.preventDefault()
    console.log('before-quit: intercepted, running handleAppExit before actual quit')
    handleAppExit()
      .catch((err) => console.error('cleanup during before-quit failed:', err))
      .finally(() => {
        // Now force quit (isQuitting is true)
        app.quit()
      })
  } else {
    // already quitting; allow quit to proceed
  }
})

// also attempt cleanup on will-quit (final hook), but avoid duplicate runs
app.on('will-quit', async (e) => {
  if (!isQuitting) {
    // shouldn't normally happen because before-quit should have set isQuitting
    console.log('will-quit: running final cleanup (fallback)')
    try {
      await handleAppExit()
    } catch (err) {
      console.error('Error during will-quit cleanup:', err)
    }
  } else {
    console.log('will-quit: cleanup already performed, skipping')
  }
})
