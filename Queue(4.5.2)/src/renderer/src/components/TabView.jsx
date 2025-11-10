import React, { useContext, useEffect, useState, Suspense, lazy } from 'react'
import axios from '../config/Axiosconfig'
import Team from './tabView/Team'
import NotifyMessageAudio from '../assets/audio/NotifyMessage.mp3'
import { useAuth } from '../context/AuthContext'
import { ThemeContext } from '../App'
import ServerURL from '../utils/MainUrl'
import { useTicket } from '../context/TicketContext'
const Individual = lazy(() => import('./tabView/Individual'))
const History = lazy(() => import('./tabView/History'))
const Queue = lazy(() => import('./tabView/Queue'))

const TabView = ({ onPageChange }) => {
  const { theme } = useContext(ThemeContext)
  const { auth } = useAuth()
  const [current, setCurrent] = useState('')
  const [timerStart, setTimerStart] = useState(localStorage.getItem('StartTime') || '')
  const [timer, setTimer] = useState(localStorage.getItem('Timer') || '')
  const { setTickets } = useTicket()

  useEffect(() => {
    const cur = sessionStorage.getItem('currentTab')
    setCurrent(cur ? parseInt(cur) : 1)
    const notificationState = localStorage.getItem('notificationState')
    if (notificationState === 'undefined') localStorage.setItem('notificationState', 'on')

    const eventSource = new EventSource(ServerURL(auth.emp_id))

    eventSource.onmessage = async (event) => {
      console.log(' inside message asas')
      try {
        const queue = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
        const notificationState = localStorage.getItem('notificationState')
        if (window.Notification && notificationState === 'on') {
          if (queue?.message === 'new') {
            const notification = new Notification('New Request', {
              body: 'Peoples are on the queue now!!!'
            })

            const playCustomSound = true
            if (playCustomSound) {
              const audio = new Audio(NotifyMessageAudio)
              audio.volume = 1.0
              audio.play().catch((err) => console.error('Audio playback failed:', err))
            }

            notification.onclick = (event, arg) => {
              onPageChange('Queue')
              setCurrent(2)
              window.electron_api.showMainWindow()
            }
          }

          if (queue?.message === 'ticket_raised') {
            let notification = new Notification('New Ticket', {
              body: 'Ticket RaisedTabview'
            })

            const playCustomSound = true
            if (playCustomSound) {
              const audio = new Audio(NotifyMessageAudio)
              audio.volume = 1.0
              audio.play().catch((err) => console.error('Audio playback failed:', err))
            }
            setTickets(queue.ticketlist)
            notification.onclick = (event, arg) => {
              window.electron_api.showMainWindow()
            }
          }
        }
      } catch (error) {
        console.error('Network Error...', error)
        return
      }
    }

    return () => {
      eventSource.close()
      console.log('Close_tabview')
    }
  }, [])

  useEffect(() => {
    if (!timerStart || !timer) {
      return
    }

    const interval = setInterval(() => {
      const start = new Date(timerStart)
      const target = new Date(start.getTime() + parseInt(timer, 10) * 60000)
      const diff = target - new Date()

      if (diff < 1000 && diff >= 0) {
        if (window.Notification) {
          const notification = new Notification('New Message', {
            body: "It's time to start the meeting!!!"
          })

          const playCustomSound = true
          if (playCustomSound) {
            const audio = new Audio(NotifyMessageAudio)
            audio.volume = 1.0
            audio.play().catch((err) => console.error('Audio playback failed:', err))
          }

          notification.onclick = (event, arg) => {
            setCurrent(3)
            window.electron_api.showMainWindow()
          }
        }

        axios.post('/update-break', {
          text: '',
          started: false,
          starttime: 0,
          timer: 0,
          updateall: true
        })

        setTimer('')
        setTimerStart('')
        clearInterval(interval)
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [timerStart, timer])

  useEffect(() => {
    if (current) sessionStorage.setItem('currentTab', current)
  }, [current])

  let components = []

  // Admin: all tabs
  if (auth.role === 'admin') {
    components = [
      <Individual setCurrent={setCurrent} onPageChange={onPageChange} />,
      <Queue handleTimerStart={setTimerStart} handleTimer={setTimer} onPageChange={onPageChange} />,
      <History />
    ]
  }
  // Team lead: only Queue
  else if (auth.is_team_lead === 1 && auth.role !== 'admin') {
    components = [<Queue handleTimerStart={setTimerStart} handleTimer={setTimer} />]
  }

  return (
    <div className="container tabview-container" style={{ maxWidth: '1450px' }}>
      <div className="container tabs" style={{ backgroundColor: theme.tabHeader }}>
        {auth.role === 'admin' && (
          <p
            className={current === 1 ? 'tab-active' : ''}
            style={{ color: theme.color }}
            onClick={() => setCurrent(1)}
          >
            Individual
          </p>
        )}

        {(auth.role === 'admin' || auth.is_team_lead === 1) && (
          <p
            className={current === (auth.role === 'admin' ? 2 : 1) ? 'tab-active' : ''}
            style={{ color: theme.color }}
            onClick={() => setCurrent(auth.role === 'admin' ? 2 : 1)}
          >
            Queue
          </p>
        )}

        {auth.role === 'admin' && (
          <p
            className={current === 3 ? 'tab-active' : ''}
            style={{ color: theme.color }}
            onClick={() => setCurrent(3)}
          >
            History
          </p>
        )}
      </div>

      {/* Render content */}
      <Suspense>{components[current - 1]}</Suspense>
    </div>
  )
}

export default TabView
