// main.js (Electron main process)
import {
  app,
  shell,
  BrowserWindow,
  ipcMain,
  powerMonitor,
  Notification,
  dialog,
  nativeImage
} from 'electron'
import { autoUpdater } from 'electron-updater'
import { join } from 'path'
import path from 'path'
import fs from 'fs'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png'
import axios from '../renderer/src/config/Axiosconfig'
import wifi from 'node-wifi'
import { createCanvas } from 'canvas'
// import log from 'electron-log'
// Object.assign(console, log.functions)

let emp_id = null // Variable to store emp_id (set by renderer via IPC)
let mainWindow = null // Store the mainWindow reference
let isLocked = false // Track screen lock state
let isQuitting = false // Guard to avoid duplicate cleanup
wifi.init({ iface: null })
let ssid = null
const OFFICE_SSIDS = ['Sky_5G', 'Skyraan_unifi', 'Skyraan 2nd _floor', 'IT support']
const preloadPath = path.join(__dirname, '../preload/index.js')
console.log('Resolved preload path:', preloadPath)
console.log('preload exists?', fs.existsSync(preloadPath))
console.log(emp_id)

function createBadgeIcon(count) {
  const size = 64
  const canvas = createCanvas(size, size)
  const ctx = canvas.getContext('2d')

  // ---- Background gradient (vibrant red) ----
  const gradient = ctx.createLinearGradient(0, 0, 0, size)
  gradient.addColorStop(0, '#ff6b6b') // soft red
  gradient.addColorStop(1, '#c62828') // deep red
  ctx.fillStyle = gradient

  // Soft outer glow
  ctx.shadowColor = 'rgba(198, 40, 40, 0.6)'
  ctx.shadowBlur = 10
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowBlur = 0

  // ---- Inner glossy highlight ----
  const innerGradient = ctx.createLinearGradient(0, 0, 0, size / 2)
  innerGradient.addColorStop(0, 'rgba(255,255,255,0.3)')
  innerGradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = innerGradient
  ctx.beginPath()
  ctx.arc(size / 2, size / 2.2, size / 2.4, 0, Math.PI * 2)
  ctx.fill()

  // ---- Text styling ----
  const displayText = count >= 10 ? '9+' : count.toString()
  const fontSize = displayText.length === 1 ? 34 : displayText.length === 2 ? 30 : 26

  ctx.font = `bold ${fontSize}px "SF Pro Display", "Helvetica Neue", Arial, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'

  // Subtle text glow
  ctx.shadowColor = 'rgba(255,255,255,0.4)'
  ctx.shadowBlur = 4
  ctx.fillText(displayText, size / 2, size / 2)

  // ---- Export as native image ----
  const dataURL = canvas.toDataURL('image/png')
  return nativeImage.createFromDataURL(dataURL)
}

function updateNotificationBadge(count) {
  // console.log(count, 'NTCount')
  if (!mainWindow || mainWindow.isDestroyed()) return

  const isMinimized = mainWindow.isMinimized()

  if (isMinimized) {
    // When minimized → show badge
    if (process.platform === 'win32') {
      if (count > 0) {
        const overlayIcon = createBadgeIcon(count)
        mainWindow.setOverlayIcon(overlayIcon, `${count} new notifications`)
      } else {
        mainWindow.setOverlayIcon(null, '')
      }
    } else {
      app.setBadgeCount(count <= 10 ? '9+' : String(count))
    }
  } else {
    // When window is open → always remove
    mainWindow.setOverlayIcon(null, '')
    app.setBadgeCount(0)
  }
}

async function getWifiConnection() {
  try {
    const current = await wifi.getCurrentConnections()
    if (!current.length) {
      ssid = null
      return { connected: false, ssid: null }
    }

    const connection = current[0]
    ssid =
      connection.ssid && connection.ssid !== 'connected'
        ? connection.ssid
        : connection.bssid || connection.mac

    // console.log('Connected to:', ssid)
    return ssid
  } catch (error) {
    console.error('⚠️ Error getting Wi-Fi:', error)
    ssid = null
    return ssid
  }
}

const checkInOffice = async () => {
  ssid = await getWifiConnection()
  console.log(ssid)
  const inOffice = OFFICE_SSIDS.includes(ssid) ? 1 : 0
  console.log(inOffice ? true : false)
  return inOffice ? true : false
}
// checkInOffice()
// Function to get local IPv4 address
function getLocalIPv4() {
  const interfaces = require('os').networkInterfaces()
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address
      }
    }
  }
  return 'unknown'
}

// Ensure this returns a Promise so callers can await it
function endConnection() {
  if (!emp_id) {
    console.log('endConnection: no emp_id, skipping')
    return Promise.resolve()
  }
  const ip = getLocalIPv4()
  const location = checkInOffice() ? 1 : 0
  console.log(location, 'kkk')
  const url = `https://queue.skyraantech.com/dev/logend-connection/${emp_id}?ip=${encodeURIComponent(ip)}&location=${location}`

  return axios
    .post(url)
    .then(() => console.log('User marked as inactive (IP:', ip, ')'))
    .catch((err) => {
      console.error('Error marking inactive:', err?.message || err)
      // swallow error so other cleanup can continue
    })
}

// second API to notify server end
function notifyServerEnd() {
  if (!emp_id) {
    console.log('notifyServerEnd: no emp_id, skipping')
    return Promise.resolve()
  }

  const url = `https://queue.skyraantech.com/dev/end-connection/${emp_id}`

  return axios
    .post(url)
    .then(() => console.log('Server notified of end connection'))
    .catch((err) => {
      console.error('Error in end-connection:', err?.message || err)
    })
}

// Consolidated cleanup that callers can await
async function handleAppExit() {
  if (!emp_id) {
    console.log('handleAppExit: no emp_id, nothing to notify')
    return
  }

  try {
    console.log('handleAppExit: calling cleanup APIs...')
    await Promise.all([endConnection(), notifyServerEnd()])
    console.log('handleAppExit: cleanup completed')
  } catch (err) {
    console.error('handleAppExit: error during cleanup', err)
  }
}

// Helper: notify server from main that user is active (used on unlock/resume)
function notifyActiveFromMain(location) {
  if (!emp_id) {
    console.log('notifyActiveFromMain: no emp_id, skipping server ping')
    return Promise.resolve()
  }

  const ip = getLocalIPv4()
  console.log(emp_id)
  const url = `https://queue.skyraantech.com/dev/logactive-users/${emp_id}?ip=${encodeURIComponent(ip)}&location=${location}`

  return axios
    .get(url)
    .then(() =>
      console.log('Server: user marked active (from main) (IP:', ip, 'location', location, ')')
    )
    .catch((err) => {
      console.error('notifyActiveFromMain error:', err?.message || err)
    })
}

// Notify renderer UI that system unlocked/woke
function notifyWake(location) {
  if (mainWindow) {
    const location = checkInOffice() ? 1 : 0
    const payload = {
      empId: emp_id,
      ip: emp_id ? getLocalIPv4() : undefined,
      version: app.getVersion(),
      location: location
    }
    try {
      mainWindow.webContents.send('screen-unlock', payload)
      console.log('main -> renderer screen-unlock sent', payload)
    } catch (err) {
      console.error('Failed to send screen-unlock to renderer', err)
    }
  }
}

function createWindow() {
  // Create the browser window.
  mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      devTools: !app.isPackaged,
      frame: false, // removes OS title bar
      titleBarStyle: 'hidden' // for macOS
    }
  })

  // If the user closes the main window (macOS red button), run cleanup then quit.
  // mainWindow.on('close', async (e) => {
  //   // If we've already started quitting, allow the close to proceed.
  //   if (isQuitting) return

  //   // On macOS, closing the main window doesn't quit the app by default.
  //   // We want to run our cleanup when window is closed, so intercept and run it.
  //   if (process.platform === 'darwin') {
  //     e.preventDefault()
  //     isQuitting = true

  //     try {
  //       console.log('mainWindow.close: running handleAppExit() before quitting (macOS)')
  //       await handleAppExit()
  //     } catch (err) {
  //       console.error('Error during handleAppExit on window close:', err)
  //     }

  //     // Remove the listener to avoid re-entry, destroy the window and quit
  //     try {
  //       mainWindow.removeAllListeners('close')
  //     } catch (err) {}

  //     try {
  //       mainWindow.destroy()
  //     } catch (err) {}
  //     mainWindow = null
  //     app.quit()
  //   }
  // })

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

  ipcMain.on('show-main-window', (_event) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    } else {
      console.log(`No window found`)
    }
  })
}

function setupAutoUpdater() {
  if (!app.isPackaged) return

  autoUpdater.setFeedURL({
    provider: 'github',
    owner: 'logeshskyraan-dev',
    repo: 'QueueManagementSystem_Windows'
  })

  autoUpdater.autoDownload = true
  autoUpdater.disableWebInstaller = true

  autoUpdater.on('checking-for-update', () => {
    console.log('Checking for update...')
  })

  autoUpdater.on('update-available', (info) => {
    console.log('Update available:', info.version)

    // Show desktop notification
    const notif = new Notification({
      title: 'Update Available 🚀',
      body: `Version ${info.version} is downloading in the background...`,
      silent: false
    })
    notif.show()

    // mainWindow.webContents.send('check-update', info.version)
    autoUpdater.downloadUpdate()
  })

  autoUpdater.on('update-not-available', () => {
    console.log('No update available')
  })

  autoUpdater.on('error', (err) => {
    console.error('Update error:', err)
    new Notification({
      title: 'Update Error ❌',
      body: err.message || 'Failed to check for updates.'
    }).show()
  })

  autoUpdater.on('download-progress', (progress) => {
    const percent = Math.round(progress.percent)
    console.log(`Downloading update... ${percent}%`)
    mainWindow.webContents.send('update-progress', progress.percent)
    mainWindow.setProgressBar(progress.percent / 100)
  })

  autoUpdater.on('update-downloaded', (info) => {
    console.log(`Update downloaded: ${info.version}`)

    // Use a styled dialog for install confirmation
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'question',
      buttons: ['Install Now', 'Later'],
      defaultId: 0,
      cancelId: 1,
      title: 'Update Ready 🎉',
      message: `Version ${info.version} has been downloaded.`,
      detail: 'Would you like to install the update now? Your app will restart.'
    })

    if (choice === 0) {
      console.log('User chose to install update now')
      autoUpdater.quitAndInstall()
    } else {
      console.log('User chose to install later')
      new Notification({
        title: 'Update Deferred ⏰',
        body: 'You can install the update later from Settings or next restart.'
      }).show()

      // Optional: remind again in 30 mins
      setTimeout(
        () => {
          const reminder = new Notification({
            title: 'Reminder 🔔',
            body: 'An update is ready to install. Click to update now!'
          })

          reminder.show()

          reminder.on('click', () => {
            console.log('User clicked the update reminder notification')

            // Option 1: install immediately
            // autoUpdater.quitAndInstall()

            // Option 2: show a confirmation first (safer)
            const choice = dialog.showMessageBoxSync(mainWindow, {
              type: 'question',
              buttons: ['Install Now', 'Cancel'],
              defaultId: 0,
              cancelId: 1,
              title: 'Install Update',
              message: 'Would you like to install the downloaded update now?'
            })
            if (choice === 0) {
              autoUpdater.quitAndInstall()
            }
          })
        },
        30 * 60 * 1000
      )
    }
  })

  // Start the update check
  autoUpdater.checkForUpdatesAndNotify()
}

const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    // If user tried to open another instance, focus the existing window
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })
  app.whenReady().then(() => {
    electronApp.setAppUserModelId('Skyraan-Beta')

    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
    })

    ipcMain.handle('get-app-version', () => app.getVersion())
    ipcMain.handle('get-ip-address', () => getLocalIPv4())
    ipcMain.handle('check-in-office', () => checkInOffice())
    ipcMain.on('notification-count', (_e, count) => {
      updateNotificationBadge(parseInt(count, 10) || 0)
    })
    // IPC test
    ipcMain.on('ping', () => console.log('pong'))

    // Power monitor events ---------------------------------------------------
    powerMonitor.on('lock-screen', () => {
      console.log('powerMonitor: lock-screen fired')
      isLocked = true
      // mark inactive (fire-and-forget)
      endConnection()

      // notify renderer that screen locked
      if (mainWindow) {
        const ip = getLocalIPv4()
        mainWindow.webContents.send('screen-lock', { empId: emp_id, ip })
      }
    })

    powerMonitor.on('suspend', () => {
      console.log('powerMonitor: suspend fired')
      isLocked = true
      endConnection()

      if (mainWindow) {
        const ip = getLocalIPv4()
        mainWindow.webContents.send('screen-lock', { empId: emp_id, ip })
      }
    })

    powerMonitor.on('unlock-screen', async () => {
      console.log('powerMonitor: unlock-screen fired')
      // ensure server receives active ping from main and notify renderer
      try {
        const location = checkInOffice() ? 1 : 0
        await notifyActiveFromMain(location)
      } catch (err) {
        console.error('notifyActiveFromMain threw:', err)
      }
      notifyWake(location)
      isLocked = false
    })

    powerMonitor.on('resume', async () => {
      console.log('powerMonitor: resume fired')
      try {
        const location = checkInOffice() ? 1 : 0
        await notifyActiveFromMain(location)
      } catch (err) {
        console.error('notifyActiveFromMain threw on resume:', err)
      }
      notifyWake(location)
      isLocked = false
    })
    // ------------------------------------------------------------------------

    // receive emp_id from renderer so main can use it for server pings
    ipcMain.on('emp_id', (_event, id) => {
      if (emp_id === id) return
      emp_id = id
      console.log('main: emp_id received from renderer:', emp_id)

      // immediately mark active once emp_id is known
      const ip = getLocalIPv4()
      const location = checkInOffice() ? 1 : 0
      const activeUrl = `https://queue.skyraantech.com/dev/logactive-users/${emp_id}?ip=${encodeURIComponent(ip)}&location=${location}`

      axios
        .get(activeUrl)
        .then(() => console.log('User marked as active (IP:', ip, ')'))
        .catch((err) => console.error('Error marking active:', err.message))
    })

    createWindow()
    setupAutoUpdater()

    app.on('activate', function () {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })
}

// app.whenReady().then(() => {
//   electronApp.setAppUserModelId('queue_management_dev')

//   app.on('browser-window-created', (_, window) => {
//     optimizer.watchWindowShortcuts(window)
//   })

//   ipcMain.handle('get-app-version', () => app.getVersion())
//   ipcMain.handle('get-ip-address', () => getLocalIPv4())
//   ipcMain.handle('check-in-office', () => checkInOffice())
//   ipcMain.on('notification-count', (_e, count) => {
//     updateNotificationBadge(parseInt(count, 10) || 0)
//   })
//   // IPC test
//   ipcMain.on('ping', () => console.log('pong'))

//   // Power monitor events ---------------------------------------------------
//   powerMonitor.on('lock-screen', () => {
//     console.log('powerMonitor: lock-screen fired')
//     isLocked = true
//     // mark inactive (fire-and-forget)
//     endConnection()

//     // notify renderer that screen locked
//     if (mainWindow) {
//       const ip = getLocalIPv4()
//       mainWindow.webContents.send('screen-lock', { empId: emp_id, ip })
//     }
//   })

//   powerMonitor.on('suspend', () => {
//     console.log('powerMonitor: suspend fired')
//     isLocked = true
//     endConnection()

//     if (mainWindow) {
//       const ip = getLocalIPv4()
//       mainWindow.webContents.send('screen-lock', { empId: emp_id, ip })
//     }
//   })

//   powerMonitor.on('unlock-screen', async () => {
//     console.log('powerMonitor: unlock-screen fired')
//     // ensure server receives active ping from main and notify renderer
//     try {
//       const location = checkInOffice() ? 1 : 0
//       await notifyActiveFromMain(location)
//     } catch (err) {
//       console.error('notifyActiveFromMain threw:', err)
//     }
//     notifyWake(location)
//     isLocked = false
//   })

//   powerMonitor.on('resume', async () => {
//     console.log('powerMonitor: resume fired')
//     try {
//       const location = checkInOffice() ? 1 : 0
//       await notifyActiveFromMain(location)
//     } catch (err) {
//       console.error('notifyActiveFromMain threw on resume:', err)
//     }
//     notifyWake(location)
//     isLocked = false
//   })
//   // ------------------------------------------------------------------------

//   // receive emp_id from renderer so main can use it for server pings
//   ipcMain.on('emp_id', (_event, id) => {
//     if (emp_id === id) return
//     emp_id = id
//     console.log('main: emp_id received from renderer:', emp_id)

//     // immediately mark active once emp_id is known
//     const ip = getLocalIPv4()
//     const location = checkInOffice() ? 1 : 0
//     const activeUrl = `https://queue.skyraantech.com/dev/logactive-users/${emp_id}?ip=${encodeURIComponent(ip)}&location=${location}`

//     axios
//       .get(activeUrl)
//       .then(() => console.log('User marked as active (IP:', ip, ')'))
//       .catch((err) => console.error('Error marking active:', err.message))
//   })

//   createWindow()
//   setupAutoUpdater()

//   app.on('activate', function () {
//     if (BrowserWindow.getAllWindows().length === 0) createWindow()
//   })
// })

app.on('window-all-closed', async () => {
  if (process.platform !== 'darwin') {
    if (isQuitting) {
      app.quit()
      return
    }

    isQuitting = true
    try {
      await Promise.race([handleAppExit(), new Promise((resolve) => setTimeout(resolve, 3000))])
      console.log('first')
    } catch (err) {
      console.error('Error during shutdown (window-all-closed):', err)
    } finally {
      app.quit()
    }
  }
})

// Ensure we mark isQuitting so our window close handler doesn't double-run.
app.on('before-quit', () => {
  isQuitting = true
})

// Also attempt cleanup on will-quit (final hook)
app.on('will-quit', () => {
  console.log('will-quit fired (final cleanup)')
})
