// LoginTimerProvider.jsx
import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useAuth } from './AuthContext'
import axiosInstance from '../config/Axiosconfig'

const LoginTimerContext = createContext()

export const LoginTimerProvider = ({ children }) => {
  const { auth } = useAuth()
  const [elapsed, setElapsed] = useState(0)
  const [isScreenLocked, setIsScreenLocked] = useState(false)

  const intervalRef = useRef(null)
  const STORAGE_KEY = `login_elapsed_${auth?.emp_id}`

  const MAX_IDLE_MS = 2 * 60 * 1000 // 5s for testing

  // 🔹 Load from localStorage or API
  const fetchLoginTime = async () => {
    try {
      if (!auth?.emp_id) return

      const saved = localStorage.getItem(STORAGE_KEY)
      const now = Date.now()
      const todayKey = new Date().toISOString().split('T')[0]

      if (saved) {
        const parsed = JSON.parse(saved)

        const lastSavedTs = parsed.lastSavedTs || 0
        const lastDayKey = parsed.dayKey

        if (lastDayKey !== todayKey) {
          // console.log("⚠️ New day → fetch from API");
        } else if (now - lastSavedTs > MAX_IDLE_MS) {
          // console.log("⚠️ Idle too long → fetch from API");
        } else {
          setElapsed(parsed.elapsed)
          return
        }
      }

      // fallback → fetch from API
      const res = await axiosInstance.get(`/api/user/total-login-seconds?emp_id=${auth.emp_id}`)
      const totalSeconds = res.data.total_seconds || 0
      console.log('totalSeconds', totalSeconds)
      setElapsed(totalSeconds)

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          elapsed: totalSeconds,
          lastSavedTs: now, // update only when fetching
          dayKey: todayKey
        })
      )

      console.log('🕐 Fetched login time from server:', totalSeconds)
    } catch (error) {
      console.error('❌ Failed to fetch login time:', error)
    }
  }

  // 🔹 Timer logic (update only elapsed in localStorage)
  const startTimer = () => {
    if (intervalRef.current) return // already running

    intervalRef.current = setInterval(() => {
      setElapsed((prev) => {
        const updated = prev + 1

        if (!isScreenLocked && auth?.emp_id) {
          try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')

            localStorage.setItem(
              STORAGE_KEY,
              JSON.stringify({
                ...saved, // keep lastSavedTs & dayKey untouched
                elapsed: updated // ✅ only elapsed changes each sec
              })
            )
          } catch (err) {
            console.error('LocalStorage save error:', err)
          }
        }
        return updated
      })
    }, 1000)
  }

  const stopTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
      console.log('⏸ Timer stopped')
    }
  }

  // 🔹 Save state with real refresh timestamp on unload
  useEffect(() => {
    const handleUnload = () => {
      if (!auth?.emp_id) return
      const now = Date.now()
      const todayKey = new Date().toISOString().split('T')[0]
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          elapsed,
          lastSavedTs: now, // update only on unload
          dayKey: todayKey
        })
      )
      console.log('💾 Saved before unload:', elapsed)
    }

    window.addEventListener('beforeunload', handleUnload)
    return () => window.removeEventListener('beforeunload', handleUnload)
  }, [elapsed, auth?.emp_id])

  // 🔹 On auth change → fetch and start timer
  useEffect(() => {
    if (!auth?.emp_id) return
    fetchLoginTime()

    if (!isScreenLocked) {
      startTimer()
    }

    return () => {
      stopTimer()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth?.emp_id])

  // 🔹 Screen lock/unlock support (Electron preload bridge)
  useEffect(() => {
    const screenEvents = typeof window !== 'undefined' ? window.screenEvents : null
    const hasLock = screenEvents && typeof screenEvents.onLock === 'function'
    const hasUnlock = screenEvents && typeof screenEvents.onUnlock === 'function'

    if (!hasLock || !hasUnlock) {
      console.warn('screenEvents not available.', screenEvents)
      return
    }

    let unsubLock
    let unsubUnlock

    try {
      unsubLock = screenEvents.onLock(() => {
        console.log('🔒 Screen lock detected')
        setIsScreenLocked(true)
        stopTimer()
      })
    } catch (err) {
      console.error('Failed to attach onLock:', err)
    }

    try {
      unsubUnlock = screenEvents.onUnlock(() => {
        console.log('🔓 Screen unlock detected')
        setIsScreenLocked(false)
        startTimer()
      })
    } catch (err) {
      console.error('Failed to attach onUnlock:', err)
    }

    return () => {
      if (typeof unsubLock === 'function') unsubLock()
      if (typeof unsubUnlock === 'function') unsubUnlock()
    }
  }, [])

  // 🔹 Keep timer in sync when lock toggles
  useEffect(() => {
    if (isScreenLocked) {
      stopTimer()
    } else {
      if (auth?.emp_id) startTimer()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isScreenLocked])

  return (
    <LoginTimerContext.Provider
      value={{
        elapsed,
        setElapsed,
        fetchLoginTime,
        isScreenLocked
      }}
    >
      {children}
    </LoginTimerContext.Provider>
  )
}

export const useLoginTimer = () => useContext(LoginTimerContext)
