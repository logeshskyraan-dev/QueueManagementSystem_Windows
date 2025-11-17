// UnlockListener.jsx
import { useEffect } from 'react'
import axios from 'axios'
import axiosInstance from './config/Axiosconfig'
import { useAuth } from './context/AuthContext'
import { useLoginTimer } from './context/LoginTimerContext'

export default function UnlockListener() {
  const { auth } = useAuth()
  const { setElapsed } = useLoginTimer() // Make sure LoginTimerContext exports setElapsed

  useEffect(() => {
    if (window.screenEvents?.onUnlock) {
      window.screenEvents.onUnlock(async (empId, ip, location) => {
        console.log('🔓 Screen unlocked → empId:', empId, 'ip:', ip)

        try {
          // 1️⃣ Ping active-users API
          await axios.get(
            `https://queue.skyraantech.com/dev/logactive-users/${empId}?ip=${encodeURIComponent(ip)}&location=${location}`
          )

          // 2️⃣ Fetch updated login seconds from backend
          const res = await axiosInstance.get(`/api/user/total-login-seconds?emp_id=${auth.emp_id}`)
          const totalSeconds = res.data.total_seconds
          setElapsed(totalSeconds)

          console.log('✅ active-users pinged & time updated')
        } catch (err) {
          console.error('❌ failed in onUnlock:', err)
        }
      })
    }
  }, [auth?.emp_id, setElapsed])

  return null // no UI
}
