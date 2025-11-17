// index.js (renderer entry)
import './assets/main.css'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import SearchProvider from './context/searchContext'
import { NotificationProvider } from './context/NotificationContext'
import axios from 'axios' // make sure axios is imported
import { NotificationsProvider } from './context/NotificationsStore'
import { ClickedIdProvider } from './context/ClickedIdsContext'

// === GLOBAL “screen-unlock” LISTENER ===
// This listener is defensive: main already attempts to ping the server on unlock/resume.
// The renderer's listener is optional and can be used for UI-only or additional analytics.
// if (window.screenEvents?.onUnlock) {
//   window.screenEvents.onUnlock(async (empIdFromMain, ipFromMain) => {
//     try {
//       console.log('🔓 Renderer: screen unlock event received →', empIdFromMain, ipFromMain)

//       // get the packaged app version (optional)
//       let version = 'unknown'
//       try {
//         version = await window.electronApi.getAppVersion()
//       } catch (err) {
//         console.warn('Failed to get app version:', err)
//       }

//       console.log('version ohon;jnpinip', version)

//       // If main provided empId, use it. Otherwise fallback to localStorage if you saved it on login.
//       const empId = empIdFromMain || window.localStorage.getItem('emp_id') || null

//       if (empId) {
//         // optional: ping active-users again from renderer (safe; main already attempted)
//         try {
//           await axios.get(
//             `https://queue.skyraantech.com/dev/logactive-users/${empId}?ip=${encodeURIComponent(ipFromMain || '')}&version=${version}&location=${location}`
//           )
//           console.log('✅ active-users pinged from renderer (optional)')
//         } catch (err) {
//           console.error('❌ failed to ping active-users from renderer:', err)
//         }
//       } else {
//         console.log(
//           'Renderer: no empId available; main already attempted server notification (preferred).'
//         )
//       }
//     } catch (err) {
//       console.error('Error in renderer screen-unlock handler:', err)
//     }
//   })
// }

// OPTIONAL: If you want main to have emp_id immediately when user logs in,
// call window.get_emp_id.showMainEmp_id(empId) from your login/auth flow.
// Example (place this where you receive auth after login):
// window.localStorage.setItem('emp_id', empId); // keep a local copy
// if (window.get_emp_id && typeof window.get_emp_id.showMainEmp_id === 'function') {
//   window.get_emp_id.showMainEmp_id(empId);
// }

// Render app
ReactDOM.createRoot(document.getElementById('root')).render(
  <AuthProvider>
    <SearchProvider>
      <NotificationProvider>
        <NotificationsProvider>
          <ClickedIdProvider>
            <App />
          </ClickedIdProvider>
        </NotificationsProvider>
      </NotificationProvider>
    </SearchProvider>
  </AuthProvider>
)
