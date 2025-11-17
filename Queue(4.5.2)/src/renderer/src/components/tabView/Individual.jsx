import React, { useEffect, useRef } from 'react'
import Table from './Table'
import ServerURL from '../../utils/MainUrl'
import { useAuth } from '../../context/AuthContext'
import { useTask } from '../../context/TaskContext'
import NotifyMessageAudio from '../../assets/audio/NotifyMessage.mp3'
import { useTicket } from '../../context/TicketContext'
import { useQueue } from '../../context/QueueContext'
import { useNotifications } from '../../context/NotificationsStore'

const Individual = ({ setCurrent, onPageChange }) => {
  const { auth } = useAuth()
  const { setTasks } = useTask()
  const { setTickets } = useTicket()
  const { setQueue } = useQueue()
  const { setAllNotifications, notifications, taskCount, ticketCount, markAsRead } =
    useNotifications()

  // Preload once at component mount
  const audioRef = useRef(new Audio(NotifyMessageAudio))

  useEffect(() => {
    audioRef.current.volume = 1.0
    audioRef.current.load() // Preload
  }, [])

  useEffect(() => {
    const notificationState = localStorage.getItem('notificationState')
    if (notificationState === 'undefined') localStorage.setItem('notificationState', 'on')

    const eventSource = new EventSource(ServerURL(auth.emp_id))

    eventSource.onmessage = async (event) => {
      try {
        const queue = typeof event.data === 'string' ? JSON.parse(event.data) : event.data

        const notificationState = localStorage.getItem('notificationState')
        if (window.Notification && notificationState === 'on') {
          if (queue?.message === 'new') {
            const notification = new Notification('New Request', {
              body: 'Peoples are on the queue o now!!!'
            })

            const playCustomSound = true
            if (playCustomSound) {
              const audio = audioRef.current
              audio.currentTime = 0 // Rewind in case it's mid-play
              audio
                .play()
                .then(() => console.log('Audio played immediately'))
                .catch((err) => console.error('Audio playback failed:', err))
            }
            // console.log(queue.notifications, 'kol');

            setAllNotifications(queue.notifications)

            notification.onclick = (event, arg) => {
              onPageChange('Queue')
              setCurrent(2)
              window.electron_api.showMainWindow()
            }
          }

          if (queue.message === 'req_task') {
            let notification = new Notification('Task Request', {
              body: queue.title
            })

            const playCustomSound = true
            if (playCustomSound) {
              const audio = new Audio(NotifyMessageAudio)
              audio.volume = 1.0
              audio.play().catch((err) => console.error('Audio playback failed:', err))
            }
            setTasks(queue.tasklist) // This will update the context
            setAllNotifications(queue.notifications)

            notification.onclick = (event, arg) => {
              window.electron_api.showMainWindow()
            }
          }
          if (queue?.message === 'updated_task') {
            setTasks(queue?.tasklist)
          }
          if (queue?.message === 'task_deleted') {
            console.log(queue, 'desssssssssssssssssleted')
            setTasks(queue.tasklist)
          }
          if (queue?.message === 'ticket_raised') {
            let notification = new Notification('New Ticket', {
              body: 'Ticket RaisedIndividual'
            })

            const playCustomSound = true
            if (playCustomSound) {
              const audio = new Audio(NotifyMessageAudio)
              audio.volume = 1.0
              audio.play().catch((err) => console.error('Audio playback failed:', err))
            }
            console.log('queue notifications Ticket', queue.notifications)

            setTickets(queue.ticketlist)
            setAllNotifications(queue.notifications)
            notification.onclick = (event, arg) => {
              window.electron_api.showMainWindow()
            }
          }
        }
        if (queue?.queueData?.length > 0) {
          const data = queue.queueData.map((val) => ({
            id: val.id,
            empDetails: val.employeeDetails,
            flag: val.flag,
            status: val.status
          }))

          const filteredData = data.filter(
            (item) => item.empDetails.length === 1 && item.flag === 'admin'
          )

          console.log('Filtered queue:', filteredData)
          setQueue(filteredData)
        } else {
          setQueue([])
        }
      } catch (error) {
        console.error('Network Error...', error)
        return
      }
    }

    return () => {
      eventSource.close()
    }
  }, [])
  return (
    <div style={{ width: '100%' }}>
      <div className="table">
        <Table />
      </div>
    </div>
  )
}

export default Individual
