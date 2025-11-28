import { contextBridge, ipcRenderer } from 'electron'
// import { electronAPI } from '@electron-toolkit/preload'

if (process.contextIsolated) {
  try {
    // contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('screenEvents', {
      onUnlock: (cb) => {
        const listener = (_event, payload) => {
          // payload = { empId, ip, version }
          cb(payload.empId, payload.ip, payload.version, payload.location)
        }
        ipcRenderer.on('screen-unlock', listener)
        return () => ipcRenderer.removeListener('screen-unlock', listener)
      },
      onLock: (cb) => {
        const listener = (_event, payload) => {
          cb(payload)
        }
        ipcRenderer.on('screen-lock', listener)
        return () => ipcRenderer.removeListener('screen-lock', listener)
      }
    })

    contextBridge.exposeInMainWorld('electronApi', {
      getAppVersion: () => ipcRenderer.invoke('get-app-version'),
      getIpAddress: () => ipcRenderer.invoke('get-ip-address'),
      getLocation: () => ipcRenderer.invoke('check-in-office'),
      sendNotificationCount: (count) => {
        ipcRenderer.send('notification-count', count)
      },
      onUpdateProgress: (callback) => {
        ipcRenderer.on('update-progress', (event, percent) => callback(percent))
      }
    })

    contextBridge.exposeInMainWorld('get_emp_id', {
      showMainEmp_id: (emp_id) => {
        ipcRenderer.send('emp_id', emp_id)
      }
    })
    contextBridge.exposeInMainWorld('electron_api', {
      showMainWindow: (empId) => {
        ipcRenderer.send('show-main-window', empId)
      }
    })
  } catch (err) {
    console.error('Failed to expose Electron API:', err)
  }
} else {
  // window.electron = electronAPI
  window.screenEvents = {
    onUnlock: (cb) => {
      const listener = () => cb()
      ipcRenderer.on('screen-unlock', listener)
      return () => ipcRenderer.removeListener('screen-unlock', listener)
    },
    onLock: (cb) => {
      const listener = () => cb()
      ipcRenderer.on('screen-lock', listener)
      return () => ipcRenderer.removeListener('screen-lock', listener)
    }
  }
  window.electronAPI = {
    getAppVersion: () => ipcRenderer.invoke('get-app-version')
  }
}
