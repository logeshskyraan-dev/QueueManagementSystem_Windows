import {
  Button,
  Modal,
  Popover,
  message as msg,
  Popconfirm,
  TimePicker,
  Space,
  Radio,
  Typography,
  Divider,
  Alert,
  Tooltip,
  Badge
} from 'antd'
import React, { Children, useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import GsapButton from './GsapButton'

import { useAuth } from '../context/AuthContext'
import { useTask } from '../context/TaskContext'
import { useMeeting } from '../context/MeetingContext'
import { useTeamQueueList } from '../context/TeamQueueContext'

import { useNotification } from '../context/NotificationContext'
import { useNotifications } from '../context/NotificationsStore'
import Header from './Header'
import openImage from '../assets/images/open-sign.png'
import openDark from '../assets/images/opendark.svg'
import openNature from '../assets/images/openNature.svg'
import tl from '../assets/images/TL.svg'
import manager from '../assets/images/manager.svg'

import NotifyMessageAudio from '../assets/audio/NotifyMessage.mp3'
import NotifyMessageAudio2 from '../assets/audio/NotifyMessage3.mp3'

import { formatTime } from '../utils/FormatTime'
import axios from '../config/Axiosconfig'
import { ThemeContext } from '../App'
import { ServerURL, EndConnectionURL } from '../utils/MainUrl'
import { useTicket } from '../context/TicketContext'
import dayjs from 'dayjs'
import duration from 'dayjs/plugin/duration'
import { ExclamationCircleOutlined, InfoCircleOutlined } from '@ant-design/icons'
import QueueImage from '../assets/images/queue.png'
import { useLoginTimer } from '../context/LoginTimerContext'
import './userpage.css'

dayjs.extend(duration)
const { Title } = Typography
const { Paragraph } = Typography

const UserPage = ({ onTrigger, onPageChange }) => {
  const { fetchLoginTime } = useLoginTimer()

  const { theme } = useContext(ThemeContext)
  const { auth } = useAuth()
  const { setTasks } = useTask()
  const { setMeeting } = useMeeting()
  const { setTickets } = useTicket()
  const { setTeamQueueList } = useTeamQueueList()

  const { updateNotificationCount } = useNotification()
  const { setAllNotifications, markTypeAsRead } = useNotifications()
  const [description, setDescription] = useState('')
  const [notificationId, setNotificationId] = useState()

  const [message, setMessage] = useState('%connected%')
  const [person, setperson] = useState('tl')
  const [showModal, setShowModal] = useState(false)
  const [showModal2, setShowModal2] = useState(false)
  const [showModal4, setShowModal4] = useState(false)
  const [showModal5, setShowModal5] = useState(false)

  const [priority, setPriority] = useState(0)

  const [started, setStarted] = useState(false)
  const [time, setTime] = useState(0)
  const [text, setText] = useState('')
  const minutes = Math.floor(time / 60)
  const seconds = time % 60

  const [data, setData] = useState([])
  const [meetingData, setMeetingData] = useState([])
  const [adminData, setAdminData] = useState([])

  const [selectedOption, setSelectedOption] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [visiblePopover, setVisiblePopover] = useState(null)

  const [isRotating, setIsRotating] = useState(false)

  // const [currentPage, setCurrentPage] = useState('Queue')
  const [resolvedDescription, setresolvedDescription] = useState('')
  // ----------------Radio Button for In/Out -------------//
  const [entryType, setEntryType] = useState('work')
  const [requestTo, setrequestTo] = useState('manager')
  const [inTime, setInTime] = useState(null)
  const [outTime, setOutTime] = useState(null)
  const [shortageMessage, setShortageMessage] = useState('')
  const [disablePermission, setDisablePermission] = useState(false)

  const handleInTimeChange = (time) => {
    setInTime(time)

    const current = dayjs()
    setOutTime(current)

    const inMoment = dayjs(time)
    const outMoment = current

    const requiredMinutes = 570 - bufferTime // 9 hrs 20 mins
    const workedMinutes = outMoment.diff(requiredMinutes, 'minute')
    // console.log('workedMinutes', workedMinutes, requiredMinutes)
    if (workedMinutes < requiredMinutes) {
      const diff = requiredMinutes - workedMinutes
      const dur = dayjs.duration(diff, 'minutes')
      const msg = `Still ${Math.floor(dur.asHours())}h ${dur.minutes()}m to go!`
      setShortageMessage(msg)
      // Disable permission if shortage > 2 hours
      // console.log('dur', diff)
      setDisablePermission(dur > 120)
    } else {
      setShortageMessage('')
      setDisablePermission(false)
    }
  }

  useEffect(() => {
    const savedTime = localStorage.getItem('timerTime')
    const savedTimestamp = localStorage.getItem('timerTimestamp')
    const savedText = localStorage.getItem('text')
    const savedStarted = localStorage.getItem('started')
    // fetchLoginTime()
    // Set initial state from localStorage
    setText(savedText || '') // Fallback to empty string if not available
    setStarted(savedStarted)

    if (savedTime && savedTimestamp) {
      const elapsedTime = Math.floor((Date.now() - parseInt(savedTimestamp, 10)) / 1000)
      const remainingTime = Math.max(0, parseInt(savedTime, 10) - elapsedTime)

      if (remainingTime > 0) {
        setTime(remainingTime)
        setStarted(true) // Continue from where the timer left off
      } else {
        setTime(0)
        setStarted(false)
      }
    } else {
      setTime(savedTime ? parseInt(savedTime, 10) : 0) // Set saved time if available
    }
  }, [])

  // Effect to manage the timer countdown
  useEffect(() => {
    let timer

    if (started && time > 0) {
      timer = setInterval(() => {
        setTime((prevTime) => {
          const newTime = prevTime - 1

          // Save time and timestamp to localStorage on every tick
          localStorage.setItem('timerTime', newTime.toString())
          localStorage.setItem('timerTimestamp', Date.now().toString())

          if (newTime <= 0) {
            clearInterval(timer)
            setStarted(false) // Stop the timer
            return 0
          }

          return newTime
        })
      }, 1000)
    }

    // Cleanup the timer
    return () => clearInterval(timer)
  }, [started, time])

  const handleOptionClick = (option) => {
    setSelectedOption((prev) => (prev === option ? null : option))
  }

  const handlePopover = (id) => {
    setVisiblePopover((prevId) => (prevId === id ? null : id))
  }
  function onChange(task) {
    onTrigger(task)
  }

  const hidePopover = () => {
    setVisiblePopover(null)
  }
  let eventSource // Track EventSource instance

  const setupEventSource = () => {
    if (!auth?.emp_id) return

    eventSource = new EventSource(ServerURL(auth.emp_id))

    eventSource.onmessage = (event) => {
      let queue
      try {
        queue = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
        const filteredData = queue?.queueData?.filter(
          (item) =>
            item.employeeDetails.length > 0 &&
            item.employeeDetails[0].emp_id === auth.emp_id &&
            item.status !== 'ticket'
        )
        if (queue?.message === 'new') {
          const notification = new Notification('New Request', {
            body: 'Peoples are on the queue now!!!'
          })
          setTeamQueueList(queue.queueData)
          const playCustomSound = true
          if (playCustomSound) {
            const audio = new Audio(NotifyMessageAudio)
            audio.volume = 1.0
            audio.play().catch((err) => console.error('Audio playback failed:', err))
          }

          notification.onclick = (event, arg) => {
            window.electron_api.showMainWindow()
          }
        }
        // Update the notification state with the count of filtered items

        // if (filteredData.length > 0) {
        //   const totalNotifications = filteredData.reduce(
        //     (sum, item) => sum + (Number(item.notification) || 0),
        //     0
        //   )
        //   updateNotificationCount(totalNotifications) // Update the context
        // } else {
        //   updateNotificationCount(0) // Default to 0 if no notifications
        // }
        if (queue.started !== undefined) {
          const started = queue.started !== undefined ? queue.started : false
          const text = queue.text !== undefined ? queue.text : ''
          const starttime = queue.starttime || 0
          const timer = queue.timer || 0

          const start = new Date(starttime)
          const target = new Date(start.getTime() + parseInt(timer, 10) * 60000)
          const diff = (target - new Date()) / 1000

          // Update state values
          setStarted(started)
          setText(text)
          setTime(parseInt(diff))

          // Save data to localStorage
          localStorage.setItem('text', text)
          localStorage.setItem('started', started.toString())
          localStorage.setItem('timerTime', diff.toString())
          localStorage.setItem('timerTimestamp', Date.now().toString())
        }
      } catch (error) {
        console.error('Failed to parse JSON:', error)
      }

      // Handle queue update notifications
      if (queue.updateall) {
        const notification = new Notification('New Message', {
          body: 'Watch out! Meeting Resumed.'
        })

        const playCustomSound = true
        if (playCustomSound) {
          const audio = new Audio(NotifyMessageAudio)
          audio.volume = 1.0
          audio.play().catch((err) => console.error('Audio playback failed:', err))
        }
        notification.onclick = (event) => {
          window.electron_api.showMainWindow()
        }
      }

      // Handle queue message
      if (
        (queue.message || queue.message === '') &&
        queue.message !== '%connected%' &&
        queue.message !== 'started' &&
        queue.message !== 'req_task' &&
        queue.message !== 'new_task' &&
        queue.message !== 'new_task_admin' &&
        queue.message !== 'req_task_update' &&
        queue.message !== 'updated_task_admin' &&
        queue.message !== 'updated_task' &&
        queue.message !== 'req_task_deleted' &&
        queue.message !== 'delete_task_admin' &&
        queue.message !== 'ticket_raised' &&
        queue.message !== 'task_deleted' &&
        queue.message !== 'ticket_moved' &&
        queue.message !== 'user_ticket_solved' &&
        queue.message !== 'ticket_changed' &&
        queue.message !== 'returnpostpone' &&
        queue.message !== 'postpone' &&
        queue.message !== 'resolved' &&
        queue.message !== 'project_meeting'
      ) {
        // console.log('queue.message', queue.message)
        setMessage(queue.message)
        setperson(queue.person)
        setAllNotifications(queue.notifications)
        console.log(queue.notification_id)
        if (
          queue.message === 'You are added to the current meeting! Join now.' ||
          queue.message !== 'new'
        ) {
          setNotificationId(queue.notification_id)
          setShowModal(true)
        }
        if (queue.apiType !== 'add-employee-without-metting') {
          if (window.Notification) {
            const notification = new Notification('New Message', {
              body: queue.message
            })
            notification.onclick = (event) => {
              window.electron_api.showMainWindow()
            }

            const playCustomSound = true
            if (playCustomSound) {
              const audio = new Audio(NotifyMessageAudio)
              audio.volume = 1.0
              audio.play().catch((err) => console.error('Audio playback failed:', err))
            }
          }
        }
      }
      //------------Queue Resolved------------//
      if (queue?.message === 'resolved') {
        let notification = new Notification('Queue Update', {
          body: 'Your Query has been resolved'
        })
        const playCustomSound = true
        if (playCustomSound) {
          const audio = new Audio(NotifyMessageAudio2)
          audio.volume = 1.0
          audio.play().catch((err) => console.error('Audio playback failed:', err))
        }
        notification.onclick = (event, arg) => {
          window.electron_api.showMainWindow()
        }
        setresolvedDescription(queue?.description)
        setAllNotifications(queue?.notifications)
        setNotificationId(queue.notification_id)
        setShowModal5(true)
      }
      //------------Project Meeting------------//
      if (queue?.message === 'project_meeting') {
        let notification = new Notification(queue.title, {
          body: 'Your Project Meeting Will Scheduled'
        })
        const playCustomSound = true
        if (playCustomSound) {
          const audio = new Audio(NotifyMessageAudio2)
          audio.volume = 1.0
          audio.play().catch((err) => console.error('Audio playback failed:', err))
        }
        setAllNotifications(queue?.notifications)
        setMeeting(queue?.meeting)
        notification.onclick = (event, arg) => {
          onPageChange('User Calender')
          window.electron_api.showMainWindow()
        }
      }

      if (queue.message === 'postpone' || queue.message === 'returnpostpone') {
        setShowModal4(true)
        setMessage(queue.message)
        setAllNotifications(queue.notifications)
        setNotificationId(queue.notification_id)
        if (window.Notification) {
          const notification = new Notification('Meeting Update', {
            body:
              queue.message === 'postpone'
                ? 'Your meeting has been postponed.'
                : 'Your meeting is back in the queue. Please be ready.'
          })
          notification.onclick = (event) => {
            window.electron_api.showMainWindow()
          }

          const playCustomSound = true
          if (playCustomSound) {
            const audio = new Audio(NotifyMessageAudio)
            audio.volume = 1.0
            audio.play().catch((err) => console.error('Audio playback failed:', err))
          }
        }
      }
      if (queue.message === 'started') {
        if (window.Notification) {
          const notification = new Notification('New Message', {
            body: 'Your metting is Started !'
          })
          notification.onclick = (event) => {
            window.electron_api.showMainWindow()
          }

          // const playCustomSound = true
          // if (playCustomSound) {
          //   const audio = new Audio(NotifyAudio)
          //   audio.volume = 1.0
          //   audio.play().catch((err) => console.error('Audio playback failed:', err))
          // }
        }
      }

      // -------------Add Task ------------//

      // TL Req to admin
      if (queue?.message === 'req_task') {
        setTasks(queue.tasklist)
      }
      // TL assigns to members
      if (queue?.message === 'new_task') {
        let notification = new Notification('Task Added', {
          body: queue.title
        })
        const playCustomSound = true
        if (playCustomSound) {
          const audio = new Audio(NotifyMessageAudio2)
          audio.volume = 1.0
          audio.play().catch((err) => console.error('Audio playback failed:', err))
        }
        setTasks(queue.tasklist) // This will update the context
        notification.onclick = (event, arg) => {
          window.electron_api.showMainWindow()
        }
      }
      // Manager Assigns to TL
      if (queue?.message === 'new_task_admin') {
        let notification = new Notification('Task Added', {
          body: queue.title
        })
        const playCustomSound = true
        if (playCustomSound) {
          const audio = new Audio(NotifyMessageAudio2)
          audio.volume = 1.0
          audio.play().catch((err) => console.error('Audio playback failed:', err))
        }
        setTasks(queue.tasklist) // This will update the context
        notification.onclick = (event, arg) => {
          window.electron_api.showMainWindow()
        }
      }

      // -----------Update----------//

      // ---------------Req Update from TL to Manager---------//
      if (queue?.message === 'req_task_update') {
        setTasks(queue.tasklist)
      }

      //----------------Task Update from Manager to TL--------//
      if (queue?.message === 'updated_task_admin') {
        const taskTitle = queue?.task?.title || 'Task Updated'

        const notification = new Notification(taskTitle, {
          body: 'Task has been Updated.Please Checkout !'
        })

        const playCustomSound = true
        if (playCustomSound) {
          const audio = new Audio(NotifyMessageAudio2)
          audio.volume = 1.0
          audio.play().catch((err) => console.error('Audio playback failed:', err))
        }
        console.log('checking', queue.tasklist)
        setTasks(queue?.tasklist) // This will update the context
        notification.onclick = () => {
          window.electron_api?.showMainWindow?.() // 🔥 Optional chaining for safety
        }
      }

      // ---------------Task Update from TL to Members-------//
      if (queue?.message === 'updated_task') {
        const taskTitle = queue?.task?.title || 'Task Updated'

        const notification = new Notification(taskTitle, {
          body: 'Task has been Updated.Please Checkout !'
        })

        const playCustomSound = true
        if (playCustomSound) {
          const audio = new Audio(NotifyMessageAudio2)
          audio.volume = 1.0
          audio.play().catch((err) => console.error('Audio playback failed:', err))
        }
        // console.log('checking', queue.tasklist)
        setTasks(queue?.tasklist) // This will update the context
        notification.onclick = () => {
          window.electron_api?.showMainWindow?.() // 🔥 Optional chaining for safety
        }
      }

      //----------------Task Deleted-------------//

      //----------------Req Task Deleted --------//
      if (queue?.message === 'req_task_deleted') {
        setTasks(queue.tasklist)
      }

      // ----------------Task Deleted from Manager to TL---------//
      if (queue?.message === 'delete_task_admin') {
        console.log('deleted')

        const taskTitle = queue?.task?.title || 'Task Removed'

        const notification = new Notification(taskTitle, {
          body: 'Your task has been Removed.'
        })

        const playCustomSound = true
        if (playCustomSound) {
          const audio = new Audio(NotifyMessageAudio2)
          audio.volume = 1.0
          audio.play().catch((err) => console.error('Audio playback failed:', err))
        }
        setTasks(queue.tasklist) // This will update the context
        notification.onclick = () => {
          window.electron_api?.showMainWindow?.() // 🔥 Optional chaining for safety
        }
      }

      // -----------------Task Deleted  from TL to Members---------//
      if (queue?.message === 'task_deleted') {
        const taskTitle = queue?.task?.title || 'Task Removed'

        const notification = new Notification(taskTitle, {
          body: 'Your task has been Removed.'
        })

        const playCustomSound = true
        if (playCustomSound) {
          const audio = new Audio(NotifyMessageAudio2)
          audio.volume = 1.0
          audio.play().catch((err) => console.error('Audio playback failed:', err))
        }
        setTasks(queue.tasklist) // This will update the context
        notification.onclick = () => {
          window.electron_api?.showMainWindow?.() // 🔥 Optional chaining for safety
        }
      }

      //---------------Ticket-----------------//
      if (queue?.message === 'ticket_raised') {
        let notification = new Notification('New Ticket', {
          body: 'Ticket Raised'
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
      if (queue?.message === 'ticket_moved') {
        console.log('ticket moved')

        const playCustomSound = true
        if (playCustomSound) {
          const audio = new Audio(NotifyMessageAudio)
          audio.volume = 1.0
          audio.play().catch((err) => console.error('Audio playback failed:', err))
        }
        let notification = new Notification('Ticket', {
          body: 'Watch out ! Ticket Assigned'
        })

        setTickets(queue.ticketlist)
        notification.onclick = (event, arg) => {
          window.electron_api.showMainWindow()
        }
      }
      if (queue?.message === 'user_ticket_solved') {
        console.log('user ticket moved')

        const playCustomSound = true
        if (playCustomSound) {
          const audio = new Audio(NotifyMessageAudio)
          audio.volume = 1.0
          audio.play().catch((err) => console.error('Audio playback failed:', err))
        }
        let notification = new Notification('Ticket', {
          body: 'Update! Your Ticket has been solved'
        })

        setTickets(queue.ticketlist)
        notification.onclick = (event, arg) => {
          window.electron_api.showMainWindow()
        }
      }
      if (queue?.message === 'ticket_changed') {
        setTickets(queue.ticketlist)
      }
      //---------------------------------------------//
      if(queue?.meeting?.length > 0){
        setMeeting(queue?.meeting)
      }
      if (queue?.queueData?.length > 0) {
        const queueCopy = [...queue.queueData]
        setTeamQueueList(queue.queueData)
        console.log(queueCopy, 'postpone')
        const individualMeetings = queueCopy.filter(
          (item) => item.employeeDetails?.[0]?.emp_id === auth.emp_id
        )
        const userIndividualMeetings = individualMeetings.filter(
          (item) =>
            (item.flag === 'employee' || item.flag === 'tlpriority' || item.flag === 'priority' || item.flag === 'client' || item.flag === 'interviewer') &&
            item.status !== 'ticket' &&
            item.status !== 'task' 
        )
        const adminIndividualMeetings = individualMeetings.filter((item) => item.flag === 'admin')

        const individualIds = new Set(individualMeetings.map((item) => item.id))

        const remainingQueue = queueCopy.filter((item) => !individualIds.has(item.id))

        // Step 6: Get team meetings (user is a member but not the primary)
        const teamMeetings = remainingQueue.filter((item) =>
          item.employeeDetails?.some((emp) => emp.emp_id === auth.emp_id)
        )
        setData(userIndividualMeetings)
        setAdminData(adminIndividualMeetings)
        setMeetingData(teamMeetings)
        console.log(data, adminData, meetingData)
      } else {
        setData([])
        setAdminData([])
        setMeetingData([])

        console.log('No queue data available or empty array.')
      }
    }
  }

  useEffect(() => {
    setupEventSource()
    const handleUnload = () => {
      const url = EndConnectionURL(auth.emp_id)

      const success = navigator.sendBeacon(url)

      if (success) {
        console.log('User marked as inactive')
      } else {
        console.error('Error marking user as inactive')
      }
    }
    window?.get_emp_id?.showMainEmp_id(auth.emp_id)
    window.addEventListener('unload', handleUnload)
    return () => {
      window.removeEventListener('unload', handleUnload)
      if (!eventSource) {
        const url = EndConnectionURL(auth.emp_id)
        const success = navigator.sendBeacon(url)

        if (success) {
          console.log('User marked as inactive')
        } else {
          console.error('Error marking user as inactive')
        }
      }
      if (eventSource) {
        eventSource.close()

        console.log('EventSource closed')
      }
    }
  }, [auth?.emp_id, updateNotificationCount])

  const closeModal = () => {
    console.log(notificationId)
    markTypeAsRead(4, notificationId)
    setShowModal(false)
  }
  const closeModal5 = () => {
    markTypeAsRead(4, notificationId)
    setShowModal5(false)
    setresolvedDescription('')
  }
  const closeModal4 = () => {
    markTypeAsRead(4, notificationId)
    setShowModal4(false)
  }

  const closeModal2 = () => {
    setShowModal2(false)
    setInTime(null)
    setOutTime(null)
    setDescription('')
    setShortageMessage('')
    setPriority(0)
    setEntryType('work')
  }

  const [bufferTime, setBufferTime] = useState(null)
  const [logTime, setLogTime] = useState(null)

  const handleModal = async () => {
    setShowModal2(true)

    try {
      // ✅ Fetch buffer time first
      const bufferResponse = await axios.get(`/buffer-time/SKY001`)
      if (bufferResponse.data?.time) {
        const parsedTime = dayjs(bufferResponse.data.time, 'HH:mm')
        const totalMinutes = parsedTime.hour() * 60 + parsedTime.minute()
        setBufferTime(totalMinutes)
      } else {
        setBufferTime(null)
      }

      // ✅ Fetch log time if entryType === 'report'

      console.log('Fetching biometric logs...')

      const apiKey = '102710092525'
      const baseUrl = 'http://192.168.100.120:82/api/v2/WebAPI/GetDeviceLogs'

      const today = new Date()
      const formatDate = (date) => date.toISOString().split('T')[0]
      const fromDate = formatDate(today)
      const toDate = formatDate(today)

      try {
        const logResponse = await axios.get(baseUrl, {
          params: { APIKey: apiKey, FromDate: fromDate, ToDate: toDate }
        })

        const logs = logResponse.data
        const employeeLog = logs.find((item) => item.EmployeeCode === auth.emp_id)
        console.log('employeeLog', employeeLog)

        if (employeeLog) {
          setLogTime(employeeLog.LogDate)
        } else {
          console.warn('No log found for employee:', auth.emp_id)
          setLogTime(null)
        }
      } catch (error) {
        console.error('❌ Failed to fetch biometric logs:', error.message)
        setLogTime(null)
      }
    } catch (error) {
      console.error('❌ Failed to fetch buffer time:', error.message)
      setBufferTime(null)
    }
  }
  const handleRefresh = () => {
    setIsRotating(true)
    setTimeout(() => setIsRotating(false), 1000)
    fetchLoginTime() // ✅ fetch updated login time from backend

    // window.location.reload(true)
    // setupEventSource()
  }

  const getBackgroundColor = (item, auth) => {
    if (item.postpone === 1) return '#FFE3E3'
    else if (item.status === 'inmeeting') return '#FFE9C8'
    else if (item.flag === 'client') return '#BEFBFC'
    else if (item.flag === 'interviewer') return '#F3E6FF'
    else if (item.flag === 'admin' || item.flag === 'priority') return '#DAFFE4'
    else if (item.employeeDetails.length > 0 && item.employeeDetails[0].emp_id === auth.emp_id)
      return item.requestTo === 'manager' && theme.current === 'dark'
        ? '#5e5e5e'
        : item.requestTo === 'manager' && theme.current === 'light'
          ? '#C4D7F7'
          : item.requestTo === 'manager' && theme.current === 'nature'
            ? '#C4D7F7'
            : 'rgb(255 193 7 / 26%)'

    return theme.current === 'dark' ? '#2f2f2f' : '#FFFFFF' // Default background color
  }
  const [charCount, setCharCount] = useState(0)
  const maxChars = 250

  const handleInputChange = (e) => {
    const text = e.target.value
    setDescription(text)
    setCharCount(text.length)
  }

  const handleRevoke = async (id) => {
    try {
      const response = await axios.post('/revoke-meeting', { id })

      if (response.status === 200) {
        msg.success({
          content: 'Revoked successfully!',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
      } else {
        msg.warning({
          content: response.data.message || 'Revoked failed.',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
      }
    } catch (err) {
      console.error('Revoked failed. Please try again.', err)
      setError('Revoked failed. Please try again.')
      msg.error({
        content: 'Revoked failed! Check your internet connection.',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    }
  }

  const handleRemove = async (id, emp_id) => {
    console.log('id and emp_id', id, emp_id)
  }
  const handleSubmit = async (e) => {
    e.preventDefault()
    // return

    if (!description.trim()) {
      msg.warning({
        content: 'Description is required!',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
      return
    }
    if (entryType === 'report' && !inTime) {
      msg.warning({
        content: 'Please select In Time!',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
      return
    }

    setError('')
    setLoading(true)

    let adjustedInTime = null
    let inFormatted = null
    const outFormatted = dayjs().format('YYYY-MM-DD HH:mm:ss')

    if (entryType === 'report') {
      const minInTime = dayjs().set('hour', 9).set('minute', 30).set('second', 0)

      adjustedInTime = inTime.isBefore(minInTime) ? minInTime : inTime
      inFormatted = adjustedInTime.format('YYYY-MM-DD HH:mm:ss')

      const outTimeNow = dayjs()
      const diffMinutes = outTimeNow.diff(adjustedInTime, 'minute')
      const working_hours = 570 - bufferTime
      if (diffMinutes < working_hours) {
        const requiredMinutes = 570 - bufferTime
        const diff = requiredMinutes - diffMinutes
        const dur = dayjs.duration(diff, 'minutes')
        const msgText = `Still ${Math.floor(dur.asHours())}h ${dur.minutes()}m to go!`
        setDisablePermission(diff > 120)
        setShortageMessage(msgText)
        setShowShortageModal(true)
        setLoading(false)
        return
      }
      setDisablePermission(diffMinutes > 120)
    }

    try {
      const response = await axios.post('/user-request', {
        emp_id: auth.emp_id,
        message: description,
        flag: selectedOption == null ? priority : selectedOption,
        request_type: entryType,
        in_time: inFormatted,
        out_time: outFormatted,
        requestTo: requestTo,
        team: auth.team,
        log_time: logTime
      })

      if (response.status === 200) {
        msg.success({
          content: 'Meeting request sent!',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
        setShowModal2(false)
      } else if (response.status === 201) {
        msg.warning({
          content: error.response.data.message || 'Report already raised for today',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
      } else {
        msg.warning({
          content: response.data.message || 'Request Failed! Please try again',
          className: `${theme.current !== 'light' ? theme.current : ''}`
        })
      }
    } catch (err) {
      console.error('Request failed. Please try again.', err)
      setError('Request failed. Please try again.')
      msg.error({
        content: 'Request failed! Check your internet connection.',
        className: `${theme.current !== 'light' ? theme.current : ''}`
      })
    } finally {
      // Reset state
      setDescription('')
      setCharCount(0)
      setInTime(null)
      setOutTime(null)
      setEntryType('work')
      setrequestTo('manager')

      setLoading(false)
      setShortageMessage('')
      setSelectedOption(null)
    }
  }

  const infoContent = () => (
    <div className="info-container">
      <div className="info-row">
        <div className="box box-1"></div>
        <div className="info-label" style={{ color: theme.color }}>
          Ongoing Meeting
        </div>
      </div>

      <div className="separator"></div>

      <div className="info-row">
        <div className="box box-2"></div>
        <div className="info-label" style={{ color: theme.color }}>
          Manager Request
        </div>
      </div>

      <div className="separator"></div>

      <div className="info-row">
        <div className={`box box-6 ${theme.current !== 'light' ? theme.current : ''}`}></div>
        <div className="info-label" style={{ color: theme.color }}>
          Your Request
        </div>
      </div>
      <div className="separator"></div>

      <div className="info-row">
        <div className={`box box-7 ${theme.current !== 'light' ? theme.current : ''}`}></div>
        <div className="info-label" style={{ color: theme.color }}>
          Request Postponed
        </div>
      </div>
    </div>
  )

  const isDisabled = started ? true : false
  // --------------------Time Shortage Modal ------------------//
  const [showShortageModal, setShowShortageModal] = useState(false)
  const [shortageOption, setShortageOption] = useState(null)

  return (
    <div
      className="container-fluid"
      style={{
        display: 'flex',
        justifyContent: 'center',
        gap: '1rem',
        flexDirection: 'column',
        alignItems: 'center'
      }}
    >
      <div
        className=""
        style={{
          width: '88%',
          position: 'relative'
        }}
      >
        <div className=" d-flex align-items-center justify-content-center ">
          {/* Header top */}
          <div
            className="row w-100 text-white mb-2"
            style={{
              height: 'fit-content',
              alignItems: 'center',
              minHeight: '55px',
              marginTop: '40px',
              backgroundColor: theme.headerBg,
              backdropFilter: theme.backdropFilter,
              color: theme.color,
              opacity: theme.opacity
            }}
          >
            <div className="col-sm-3 col-lg-5 col-md-4 ms-3 col-3 col-xl-5">Queue Status</div>
            <div className="col-sm-3 col-lg-3 col-md-3 col-3 col-xl-3 text-end">
              <Link
                className=""
                style={{ textDecoration: 'none', marginRight: '5px', color: 'white' }}
                onClick={handleRefresh}
              >
                <svg
                  viewBox="0 0 24 24"
                  className={isRotating ? 'rotate-svg ' : ''}
                  width="25"
                  height="25"
                >
                  <path
                    fill="none"
                    stroke="#fff"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M17.651 7.65a7.131 7.131 0 0 0-12.68 3.15M18.001 4v4h-4m-7.652 8.35a7.13 7.13 0 0 0 12.68-3.15M6 20v-4h4"
                  />
                </svg>
                {/* <svg
                  className={isRotating ? 'rotate-svg ' : ''}
                  width="15"
                  height="15"
                  viewBox="0 0 20 20"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M0.946594 6.69067C1.03488 6.72948 1.13012 6.74996 1.22656 6.75073H6.22656C6.42547 6.75073 6.61624 6.67166 6.7569 6.53101C6.89755 6.39035 6.97656 6.19964 6.97656 6.00073C6.97656 5.80182 6.89755 5.61105 6.7569 5.4704C6.61624 5.32975 6.42547 5.25073 6.22656 5.25073H3.03656L4.03656 4.25073C5.69754 2.63002 7.9259 1.72215 10.2466 1.7207C12.4338 1.72335 14.5307 2.59341 16.0773 4.14001C17.6239 5.68662 18.4939 7.78348 18.4966 9.9707C18.4966 10.1696 18.5756 10.3604 18.7162 10.501C18.8569 10.6417 19.0477 10.7207 19.2466 10.7207C19.4455 10.7207 19.6363 10.6417 19.7769 10.501C19.9176 10.3604 19.9966 10.1696 19.9966 9.9707C19.9939 7.38565 18.9658 4.90725 17.1379 3.07935C15.31 1.25144 12.8316 0.22335 10.2466 0.220703C7.52484 0.234801 4.91619 1.31127 2.97656 3.2207L1.97656 4.2207V1.0307C1.97656 0.831788 1.89755 0.641019 1.7569 0.500366C1.61624 0.359714 1.42547 0.280701 1.22656 0.280701C1.02765 0.280701 0.83688 0.359714 0.696228 0.500366C0.555576 0.641019 0.476562 0.831788 0.476562 1.0307V6.0307C0.477338 6.12714 0.497751 6.22244 0.53656 6.31073C0.61915 6.4855 0.766064 6.62158 0.946594 6.69067Z"
                    fill="white"
                  />
                  <path
                    d="M19.5192 13.2993C19.4258 13.2674 19.3279 13.2505 19.2292 13.2493H14.2292C14.0303 13.2493 13.8395 13.3283 13.6989 13.469C13.5582 13.6096 13.4792 13.8004 13.4792 13.9993C13.4792 14.1982 13.5582 14.3889 13.6989 14.5296C13.8395 14.6703 14.0303 14.7493 14.2292 14.7493H17.4192L16.4192 15.7493C14.7499 17.3635 12.5213 18.27 10.1992 18.2793C8.012 18.2767 5.91507 17.4066 4.36847 15.86C2.82187 14.3134 1.95187 12.2165 1.94922 10.0293C1.94922 9.83038 1.87014 9.63961 1.72949 9.49896C1.58884 9.35831 1.39813 9.2793 1.19922 9.2793C1.00031 9.2793 0.809537 9.35831 0.668884 9.49896C0.528232 9.63961 0.449219 9.83038 0.449219 10.0293C0.454511 12.6153 1.48477 15.0936 3.31427 16.9213C5.14377 18.7489 7.6232 19.7767 10.2092 19.7793C12.9274 19.7626 15.532 18.6863 17.4692 16.7793L18.4692 15.7793V18.9693C18.4692 19.1682 18.5482 19.359 18.6888 19.4996C18.8295 19.6403 19.0203 19.7193 19.2192 19.7193C19.4181 19.7193 19.6089 19.6403 19.7495 19.4996C19.8902 19.359 19.9692 19.1682 19.9692 18.9693V13.9693C19.9843 13.8732 19.9843 13.7754 19.9692 13.6793C19.8714 13.5013 19.711 13.3659 19.5192 13.2993Z"
                    fill="white"
                  />
                </svg> */}
                <span className="ms-1">Refresh</span>
              </Link>
            </div>
            <div className="col-sm-5 col-lg-3 col-md-4 col-3 col-xl-3 text-end ">
              <Link
                className={`btn btn-small border-white
                  
                  `}
                style={{ minWidth: 'fit-content' }}
                onClick={isDisabled && auth.is_team_lead === 1 ? undefined : handleModal}
              >
                <span
                  className="text-white "
                  style={{ textDecoration: 'none', marginRight: '5px' }}
                >
                  Send Request
                </span>
                <svg
                  width="25"
                  height="25"
                  viewBox="0 0 32 32"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <rect width="32" height="32" rx="10" fill="white" />
                  <path
                    d="M24.3392 15.7906C24.377 15.7044 24.3965 15.6112 24.3965 15.517C24.3965 15.4229 24.377 15.3298 24.3392 15.2435C24.3065 15.1559 24.254 15.0771 24.1857 15.0132L19.3871 10.2146C19.3209 10.1467 19.2417 10.0927 19.1544 10.0558C19.067 10.019 18.9732 10 18.8784 10C18.7836 10 18.6897 10.019 18.6024 10.0558C18.515 10.0927 18.4359 10.1467 18.3697 10.2146C18.2349 10.3495 18.1592 10.5324 18.1592 10.7232C18.1592 10.9139 18.2349 11.0969 18.3697 11.2319L21.9399 14.802H12.1603C10.9512 14.802 9.79169 15.2823 8.93677 16.1372C8.08185 16.9922 7.60156 18.1517 7.60156 19.3607V21.2802C7.60156 21.4711 7.67739 21.6542 7.81238 21.7892C7.94737 21.9242 8.13046 22 8.32136 22C8.51226 22 8.69535 21.9242 8.83034 21.7892C8.96532 21.6542 9.04115 21.4711 9.04115 21.2802V19.3607C9.04369 18.5343 9.37314 17.7424 9.95754 17.158C10.5419 16.5736 11.3338 16.2442 12.1603 16.2416H21.9399L18.3697 19.8118C18.2349 19.9468 18.1592 20.1297 18.1592 20.3205C18.1592 20.5112 18.2349 20.6942 18.3697 20.8292C18.5068 20.9608 18.6883 21.0361 18.8784 21.0403C19.0688 21.0381 19.251 20.9625 19.3871 20.8292L24.1857 16.0305C24.2562 15.9647 24.3089 15.8822 24.3392 15.7906Z"
                    fill="#4285F4"
                  />
                </svg>
              </Link>
            </div>
            <div className="info-wrapper">
              <div className="info-container">
                <Popover content={infoContent} color={theme.backgroundColor}>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    height="25px"
                    viewBox="0 -960 960 960"
                    width="25px"
                    fill="#ffffff"
                  >
                    <path d="M448.67-280h66.66v-240h-66.66v240Zm31.32-316q15.01 0 25.18-9.97 10.16-9.96 10.16-24.7 0-15.3-10.15-25.65-10.16-10.35-25.17-10.35-15.01 0-25.18 10.35-10.16 10.35-10.16 25.65 0 14.74 10.15 24.7 10.16 9.97 25.17 9.97Zm.19 516q-82.83 0-155.67-31.5-72.84-31.5-127.18-85.83Q143-251.67 111.5-324.56T80-480.33q0-82.88 31.5-155.78Q143-709 197.33-763q54.34-54 127.23-85.5T480.33-880q82.88 0 155.78 31.5Q709-817 763-763t85.5 127Q880-563 880-480.18q0 82.83-31.5 155.67Q817-251.67 763-197.46q-54 54.21-127 85.84Q563-80 480.18-80Zm.15-66.67q139 0 236-97.33t97-236.33q0-139-96.87-236-96.88-97-236.46-97-138.67 0-236 96.87-97.33 96.88-97.33 236.46 0 138.67 97.33 236 97.33 97.33 236.33 97.33ZM480-480Z" />
                  </svg>
                </Popover>
              </div>
            </div>
          </div>
        </div>
        {started ? (
          <div className="d-flex align-items-center justify-content-center">
            {/* Header top */}
            <div
              className="row w-100 text-white mb-2"
              style={{
                height: 'fit-content',
                backgroundColor: '#022E4A',
                alignItems: 'center',
                minHeight: '55px',
                textAlign: 'center'
              }}
            >
              <span>
                {text === 'After I notify' || text === 'Tomorrow'
                  ? 'Meetings will resume'
                  : 'Meetings will Resume after'}{' '}
                {text !== '' ? (
                  text
                ) : (
                  <span className="ms-2">
                    {minutes.toString().padStart(2, '0')} m :{seconds.toString().padStart(2, '0')} s
                  </span>
                )}
              </span>
            </div>
          </div>
        ) : (
          ''
        )}
        {data.length > 0 || meetingData.length > 0 || adminData.length > 0 ? (
          <div
            className="scrollable-container"
            style={{
              maxHeight: '72vh',
              overflowY: 'auto',
              overflowX: 'hidden'
            }}
          >
            {adminData.map((item, index) => (
              <>
                <div
                  key={item.id || index}
                  className="container"
                  style={{
                    padding: '3px 10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: getBackgroundColor(item, auth),
                    color:
                      theme.current === 'dark'
                        ? item.flag === 'client' || item.flag === 'interviewer'
                          ? 'black'
                          : '#ffffff'
                        : 'black',
                    marginBottom: '1%'
                  }}
                >
                  <Badge
                    count={item.requestTo === 'manager' ? 'Manager' : 'Team Lead'}
                    style={{
                      backgroundColor: item.requestTo === 'manager' ? '#34A853 ' : '#FBBC05 ', // green
                      fontSize: 12
                      // width
                    }}
                  ></Badge>
                  <div style={{ display: 'flex', paddingLeft: '2%', flexBasis: '20%' }}>
                    <div
                      className="d-flex align-items-center"
                      style={{
                        fontSize: '20px',
                        marginRight: '10px',
                        lineHeight: 'normal'
                      }}
                    >
                      {item.flag === 'priority' ? (
                        <svg
                          width="28"
                          height="28"
                          style={{ marginLeft: '5px' }}
                          viewBox="0 0 48 48"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect width="48" height="48" rx="24" fill="#F8184E" />
                          <path
                            d="M15.9122 35C15.676 35 15.4494 34.9062 15.2824 34.7391C15.1153 34.5721 15.0215 34.3455 15.0215 34.1093V14.9592C15.0221 14.8179 15.0564 14.6787 15.1215 14.5533C15.1865 14.4278 15.2805 14.3197 15.3956 14.2377C18.4641 12.051 22.4722 13.2178 24.3917 14.2689C25.5331 14.7846 26.7733 15.0446 28.0257 15.0307C29.2781 15.0169 30.5123 14.7295 31.642 14.1887C31.7773 14.1106 31.9309 14.0694 32.0871 14.0694C32.2434 14.0693 32.3969 14.1104 32.5323 14.1885C32.6677 14.2666 32.7801 14.3789 32.8584 14.5141C32.9366 14.6494 32.9779 14.8029 32.9781 14.9592V27.0505C32.9799 27.0608 32.9799 27.0713 32.9781 27.0816C32.9852 27.2446 32.9474 27.4063 32.8688 27.5492C32.7903 27.6922 32.674 27.8108 32.5327 27.8922C31.0319 28.7428 27.478 29.7315 23.6257 28.0347L23.5544 27.9991C23.3941 27.91 19.7066 25.9104 16.794 27.6027V34.1004C16.7952 34.2174 16.7733 34.3334 16.7296 34.4419C16.6859 34.5504 16.6213 34.6493 16.5394 34.7328C16.4575 34.8164 16.36 34.883 16.2524 34.9288C16.1448 34.9746 16.0292 34.9988 15.9122 35Z"
                            fill="white"
                          />
                        </svg>
                      ) : item.flag === 'client' ? (
                        <svg
                          width="28"
                          height="28"
                          viewBox="0 0 48 48"
                          style={{ marginLeft: '5px' }}
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect width="48" height="48" rx="24" fill="#189C9F" />
                          <path
                            d="M35.3951 23.0198L30.5708 27.1826L32.0406 33.408C32.1217 33.746 32.1008 34.1004 31.9806 34.4265C31.8604 34.7525 31.6462 35.0357 31.3651 35.2401C31.0841 35.4445 30.7487 35.5611 30.4015 35.575C30.0542 35.589 29.7106 35.4997 29.4141 35.3184L24.0002 31.9865L18.5831 35.3184C18.2866 35.4986 17.9434 35.5871 17.5968 35.5726C17.2501 35.5582 16.9155 35.4415 16.635 35.2372C16.3545 35.033 16.1408 34.7503 16.0206 34.4248C15.9005 34.0993 15.8793 33.7455 15.9598 33.408L17.435 27.1826L12.6107 23.0198C12.3484 22.7931 12.1587 22.4941 12.0653 22.1602C11.9718 21.8263 11.9789 21.4723 12.0854 21.1423C12.192 20.8124 12.3935 20.5211 12.6646 20.305C12.9357 20.0889 13.2645 19.9574 13.6099 19.927L19.935 19.4167L22.375 13.5118C22.5071 13.19 22.7318 12.9147 23.0208 12.721C23.3097 12.5273 23.6497 12.4238 23.9975 12.4238C24.3454 12.4238 24.6854 12.5273 24.9743 12.721C25.2632 12.9147 25.488 13.19 25.6201 13.5118L28.059 19.4167L34.3841 19.927C34.7302 19.9562 35.0599 20.087 35.332 20.3028C35.6041 20.5187 35.8065 20.81 35.9138 21.1404C36.021 21.4707 36.0284 21.8254 35.935 22.1599C35.8416 22.4944 35.6515 22.7939 35.3886 23.0209L35.3951 23.0198Z"
                            fill="white"
                          />
                        </svg>
                      ) : item.flag === 'interviewer' ? (
                        <svg
                          width="28"
                          height="28"
                          style={{ marginLeft: '5px' }}
                          viewBox="0 0 48 48"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect width="48" height="48" rx="24" fill="#855FA8" />
                          <path
                            d="M20.6397 14.3765C20.5847 14.1598 20.6177 13.9301 20.7315 13.7375C20.8453 13.545 21.0306 13.4054 21.2471 13.3491C23.0517 12.8836 24.9448 12.8836 26.7494 13.3491C26.9493 13.4002 27.1236 13.5227 27.2396 13.6933C27.3556 13.864 27.4052 14.0711 27.3793 14.2758C27.3533 14.4805 27.2534 14.6686 27.0985 14.8049C26.9435 14.9411 26.7441 15.0161 26.5378 15.0157C26.4664 15.0153 26.3953 15.006 26.3262 14.9881C24.7993 14.5939 23.1972 14.5939 21.6703 14.9881C21.5625 15.0158 21.4503 15.0219 21.3401 15.0061C21.2299 14.9903 21.1239 14.9529 21.0281 14.8961C20.9324 14.8393 20.8488 14.7642 20.7822 14.675C20.7155 14.5859 20.6671 14.4844 20.6397 14.3765ZM13.9828 22.101C14.09 22.1308 14.2019 22.1392 14.3123 22.1256C14.4227 22.1121 14.5293 22.077 14.6261 22.0223C14.7229 21.9675 14.8079 21.8943 14.8764 21.8067C14.9449 21.719 14.9954 21.6188 15.0251 21.5116C15.4474 19.9927 16.2484 18.6059 17.3531 17.4811C17.5003 17.3192 17.5792 17.1065 17.573 16.8876C17.5668 16.6688 17.476 16.4609 17.3198 16.3075C17.1635 16.1541 16.954 16.0673 16.7351 16.0651C16.5161 16.063 16.3049 16.1457 16.1457 16.296C14.8406 17.625 13.894 19.2633 13.3945 21.0577C13.3646 21.1648 13.356 21.2768 13.3694 21.3873C13.3828 21.4977 13.4178 21.6044 13.4724 21.7013C13.5271 21.7982 13.6003 21.8834 13.6879 21.952C13.7754 22.0206 13.8757 22.0712 13.9828 22.101ZM32.9703 21.5127C33.0304 21.7291 33.1739 21.9127 33.3694 22.0233C33.5649 22.1338 33.7962 22.1622 34.0126 22.1021C34.229 22.042 34.4126 21.8985 34.5232 21.703C34.6337 21.5076 34.662 21.2762 34.602 21.0598C34.1027 19.2653 33.1561 17.627 31.8508 16.2981C31.7728 16.2189 31.68 16.1557 31.5777 16.1123C31.4753 16.0689 31.3654 16.0461 31.2542 16.0451C31.143 16.0442 31.0328 16.0652 30.9297 16.1069C30.8266 16.1485 30.7328 16.2101 30.6535 16.2881C30.5742 16.366 30.5111 16.4588 30.4677 16.5612C30.4243 16.6636 30.4014 16.7735 30.4005 16.8846C30.3996 16.9958 30.4205 17.1061 30.4622 17.2092C30.5039 17.3123 30.5655 17.4061 30.6434 17.4854C31.7474 18.6097 32.548 19.9957 32.9703 21.5138V21.5127ZM34.0147 25.9104C33.9075 25.8806 33.7955 25.8723 33.6851 25.8859C33.5746 25.8995 33.468 25.9347 33.3712 25.9896C33.2744 26.0444 33.1893 26.1178 33.1209 26.2055C33.0525 26.2932 33.002 26.3936 32.9724 26.5008C32.5929 27.8669 31.9051 29.1278 30.9619 30.1864C30.3448 29.2937 29.5612 28.5284 28.6541 27.9325C28.577 27.8814 28.4853 27.8569 28.393 27.8628C28.3007 27.8688 28.2129 27.9048 28.143 27.9653C26.9929 28.9605 25.5229 29.5082 24.002 29.5082C22.481 29.5082 21.011 28.9605 19.8609 27.9653C19.7909 27.9045 19.7029 27.8684 19.6103 27.8624C19.5178 27.8565 19.4259 27.8811 19.3487 27.9325C18.4358 28.5203 17.6453 29.2792 17.0208 30.1673C16.0866 29.1117 15.4052 27.857 15.0283 26.4987C14.9682 26.2823 14.8247 26.0987 14.6292 25.9882C14.4338 25.8776 14.2024 25.8493 13.986 25.9093C13.7696 25.9694 13.586 26.1129 13.4755 26.3084C13.3649 26.5039 13.3366 26.7352 13.3966 26.9516C14.0436 29.2669 15.4305 31.3069 17.3455 32.7601C19.2605 34.2133 21.5985 35 24.0025 35C26.4065 35 28.7444 34.2133 30.6594 32.7601C32.5745 31.3069 33.9613 29.2669 34.6083 26.9516C34.6379 26.8443 34.6459 26.7321 34.632 26.6217C34.6182 26.5112 34.5827 26.4046 34.5275 26.3079C34.4724 26.2111 34.3987 26.1262 34.3107 26.058C34.2227 25.9898 34.1221 25.9397 34.0147 25.9104ZM23.9982 27.8151C24.9191 27.8151 25.8193 27.542 26.5849 27.0304C27.3506 26.5188 27.9473 25.7917 28.2997 24.9409C28.6521 24.0902 28.7443 23.154 28.5647 22.2509C28.385 21.3477 27.9416 20.5181 27.2904 19.867C26.6393 19.2159 25.8097 18.7724 24.9066 18.5928C24.0034 18.4131 23.0673 18.5053 22.2165 18.8577C21.3658 19.2101 20.6386 19.8069 20.127 20.5725C19.6154 21.3382 19.3424 22.2383 19.3424 23.1592C19.3438 24.3936 19.8348 25.577 20.7076 26.4498C21.5804 27.3227 22.7639 27.8137 23.9982 27.8151Z"
                            fill="white"
                          />
                        </svg>
                      ) : item.flag === 'tlpriority' &&
                        auth.emp_id === item.employeeDetails[0].emp_id ? (
                        <svg
                          width="28"
                          height="28"
                          style={{ marginLeft: '5px' }}
                          viewBox="0 0 48 48"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect width="48" height="48" rx="24" fill="#E6B31F" />
                          <path
                            d="M15.9122 35C15.676 35 15.4494 34.9062 15.2824 34.7391C15.1153 34.5721 15.0215 34.3455 15.0215 34.1093V14.9592C15.0221 14.8179 15.0564 14.6787 15.1215 14.5533C15.1865 14.4278 15.2805 14.3197 15.3956 14.2377C18.4641 12.051 22.4722 13.2178 24.3917 14.2689C25.5331 14.7846 26.7733 15.0446 28.0257 15.0307C29.2781 15.0169 30.5123 14.7295 31.642 14.1887C31.7773 14.1106 31.9309 14.0694 32.0871 14.0694C32.2434 14.0693 32.3969 14.1104 32.5323 14.1885C32.6677 14.2666 32.7801 14.3789 32.8584 14.5141C32.9366 14.6494 32.9779 14.8029 32.9781 14.9592V27.0505C32.9799 27.0608 32.9799 27.0713 32.9781 27.0816C32.9852 27.2446 32.9474 27.4063 32.8688 27.5492C32.7903 27.6922 32.674 27.8108 32.5327 27.8922C31.0319 28.7428 27.478 29.7315 23.6257 28.0347L23.5544 27.9991C23.3941 27.91 19.7066 25.9104 16.794 27.6027V34.1004C16.7952 34.2174 16.7733 34.3334 16.7296 34.4419C16.6859 34.5504 16.6213 34.6493 16.5394 34.7328C16.4575 34.8164 16.36 34.883 16.2524 34.9288C16.1448 34.9746 16.0292 34.9988 15.9122 35Z"
                            fill="white"
                          />
                        </svg>
                      ) : item.requestTo ? (
                        <img
                          loading="lazy"
                          src={item.requestTo === 'manager' ? manager : tl}
                          alt=""
                          width={40}
                          style={{ borderRadius: '50%' }}
                        />
                      ) : (
                        <span style={{ marginLeft: '-15px' }}>
                          {/* {item.token}
                          {item.token ? '.' : ''} */}
                        </span>
                      )}
                    </div>
                    <div key={item.id} style={{ display: 'flex', alignItems: '' }}>
                      <div style={{ fontSize: '16px', fontWeight: 'bold' }}>
                        {item.team?.length > 0 ? (
                          <div className="align-items-center ">
                            <span style={{ fontSize: '16px' }}>{item.team.join(', ')}</span>
                          </div>
                        ) : item.employeeDetails.length > 1 ? (
                          item.all === true ? (
                            'All'
                          ) : (
                            <Popover
                              content={
                                <div
                                  style={{
                                    maxHeight: '200px',
                                    overflowY: 'auto',
                                    paddingRight: 6,
                                    display: 'block'
                                  }}
                                >
                                  {item.employeeDetails.slice(1).map((emp, index) => (
                                    <div
                                      key={emp.id}
                                      style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                                    >
                                      <span>
                                        {index + 1}. {emp.name}
                                      </span>
                                      {auth.role === ' admin' && (
                                        <button
                                          onClick={() => handleRemove(emp.id, emp.emp_id)}
                                          style={{
                                            background: 'red',
                                            color: 'white',
                                            border: 'none',
                                            padding: '4px 8px',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          Remove
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              }
                              title="Employee Details"
                              trigger="click"
                              placement="right"
                              className={`${theme.current !== 'light' ? theme.current : ''}`}
                              visible={visiblePopover === item.id}
                              onVisibleChange={(visible) => !visible && hidePopover()}
                            >
                              <div>
                                <span
                                  style={{ color: 'black', fontWeight: 'bold', marginRight: '8px' }}
                                >
                                  {item.flag === 'client'
                                    ? 'Client'
                                    : item.flag === 'interviewer'
                                      ? 'Interview'
                                      : item.employeeDetails[0]?.name}
                                </span>
                                <Button
                                  onClick={() => handlePopover(item.id)}
                                  className=""
                                  style={{
                                    backgroundColor: 'transparent',
                                    color: '#4285F4',
                                    border: 'none',
                                    padding: '0',
                                    boxShadow: 'none',
                                    className: 'members-button'
                                  }}
                                >
                                  + {item.employeeDetails.length - 1} members
                                </Button>
                              </div>
                            </Popover>
                          )
                        ) : (
                          <div className="align-items-center">
                            <span style={{ fontSize: '16px' }}>
                              {item.flag === 'client'
                                ? 'Client'
                                : item.flag === 'interviewer'
                                  ? 'Interview'
                                  : item.employeeDetails[0]?.name}
                            </span>
                            <p
                              style={{
                                fontSize: '14px',
                                margin: 0,
                                fontWeight: 'lighter',
                                color: '#808080'
                              }}
                            >
                              {item.flag === 'client' || item.flag === 'interviewer'
                                ? ''
                                : item.employeeDetails[0]?.team_name}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Middle Section: Centered Description */}
                  <div style={{ flexBasis: '40%', textAlign: 'center' }}>
                    {item.employeeDetails.length > 0 &&
                      item.employeeDetails.some((emp) => emp.emp_id === auth.emp_id) && (
                        <h5 style={{ fontSize: '15px', color: 'black', margin: 0 }}>
                          {item.description}
                        </h5>
                      )}
                  </div>
                  <div
                    style={{
                      flexBasis: '20%',
                      textAlign: 'end',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      gap: '6px'
                    }}
                  >
                    {item.meeting_time ? (
                      <>
                        <span style={{ fontSize: '13px' }}>Meeting time at</span>
                        <b style={{ fontSize: '13px' }}>
                          {' '}
                          {dayjs(item.meeting_time, 'HH:mm:ss').format('h:mm A')}
                        </b>

                        {item.postpone_reason && item.postpone == 1 && (
                          <Tooltip
                            placement="top"
                            overlayClassName="custom-tooltip"
                            title={
                              <div>
                                <strong>Postpone Reason:</strong>
                                <span style={{ color: 'black' }}> {item.postpone_reason}</span>
                              </div>
                            }
                          >
                            <InfoCircleOutlined
                              style={{ color: '#1890ff', fontSize: '15px', cursor: 'pointer' }}
                            />
                          </Tooltip>
                        )}
                      </>
                    ) : null}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      flexBasis: '20%'
                    }}
                  >
                    <p
                      style={{
                        fontSize: '12px',
                        color: '#bdbdbd',
                        paddingRight: '20px',
                        marginTop: '15px'
                      }}
                    >
                      {formatTime(item.time)}
                    </p>

                    {item.employeeDetails.length > 0 &&
                      item.employeeDetails[0].emp_id === auth.emp_id &&
                      item.status !== 'inmeeting' &&
                      item.flag !== 'admin' &&
                      item.flag !== 'priority' &&
                      item.request_type !== 'report' && (
                        <Popconfirm
                          title="Are you sure you want to revoke this meeting?"
                          onConfirm={() => handleRevoke(item.id)} // Call handleRevoke when confirmed
                          onCancel={() =>
                            msg.info({
                              conent: 'Revocation cancelled.',
                              className: `${theme.current !== 'light' ? theme.current : ''}`
                            })
                          } // Optional cancel message
                          overlayClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                          okText="OK"
                          cancelText="Cancel"
                          placement="topRight" // You can adjust the placement as needed
                        >
                          <Button
                            style={{
                              backgroundColor: '#E6B31F',
                              color: 'white',
                              marginLeft: '10px',
                              marginRight: '10px'
                            }}
                          >
                            Revoke
                          </Button>
                        </Popconfirm>
                      )}
                  </div>
                </div>
              </>
            ))}{' '}
            {meetingData.map((item, index) => (
              <>
                <div
                  key={item.id || index}
                  className="container"
                  style={{
                    padding: '3px 10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: getBackgroundColor(item, auth),
                    color:
                      theme.current === 'dark'
                        ? item.flag === 'client' || item.flag === 'interviewer'
                          ? 'black'
                          : '#ffffff'
                        : 'black',
                    marginBottom: '1%'
                  }}
                >
                  <Badge
                    count={item.requestTo === 'manager' ? 'Manager' : 'Team Lead'}
                    style={{
                      backgroundColor: item.requestTo === 'manager' ? '#34A853 ' : '#FBBC05 ', // green
                      fontSize: 12
                    }}
                  ></Badge>
                  <div style={{ display: 'flex', paddingLeft: '2%', flexBasis: '20%' }}>
                    <div
                      className="d-flex align-items-center"
                      style={{
                        fontSize: '20px',
                        marginRight: '10px',
                        lineHeight: 'normal'
                      }}
                    >
                      {item.flag === 'priority' ? (
                        <svg
                          width="28"
                          height="28"
                          style={{ marginLeft: '5px' }}
                          viewBox="0 0 48 48"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect width="48" height="48" rx="24" fill="#F8184E" />
                          <path
                            d="M15.9122 35C15.676 35 15.4494 34.9062 15.2824 34.7391C15.1153 34.5721 15.0215 34.3455 15.0215 34.1093V14.9592C15.0221 14.8179 15.0564 14.6787 15.1215 14.5533C15.1865 14.4278 15.2805 14.3197 15.3956 14.2377C18.4641 12.051 22.4722 13.2178 24.3917 14.2689C25.5331 14.7846 26.7733 15.0446 28.0257 15.0307C29.2781 15.0169 30.5123 14.7295 31.642 14.1887C31.7773 14.1106 31.9309 14.0694 32.0871 14.0694C32.2434 14.0693 32.3969 14.1104 32.5323 14.1885C32.6677 14.2666 32.7801 14.3789 32.8584 14.5141C32.9366 14.6494 32.9779 14.8029 32.9781 14.9592V27.0505C32.9799 27.0608 32.9799 27.0713 32.9781 27.0816C32.9852 27.2446 32.9474 27.4063 32.8688 27.5492C32.7903 27.6922 32.674 27.8108 32.5327 27.8922C31.0319 28.7428 27.478 29.7315 23.6257 28.0347L23.5544 27.9991C23.3941 27.91 19.7066 25.9104 16.794 27.6027V34.1004C16.7952 34.2174 16.7733 34.3334 16.7296 34.4419C16.6859 34.5504 16.6213 34.6493 16.5394 34.7328C16.4575 34.8164 16.36 34.883 16.2524 34.9288C16.1448 34.9746 16.0292 34.9988 15.9122 35Z"
                            fill="white"
                          />
                        </svg>
                      ) : item.flag === 'client' ? (
                        <svg
                          width="28"
                          height="28"
                          viewBox="0 0 48 48"
                          style={{ marginLeft: '5px' }}
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect width="48" height="48" rx="24" fill="#189C9F" />
                          <path
                            d="M35.3951 23.0198L30.5708 27.1826L32.0406 33.408C32.1217 33.746 32.1008 34.1004 31.9806 34.4265C31.8604 34.7525 31.6462 35.0357 31.3651 35.2401C31.0841 35.4445 30.7487 35.5611 30.4015 35.575C30.0542 35.589 29.7106 35.4997 29.4141 35.3184L24.0002 31.9865L18.5831 35.3184C18.2866 35.4986 17.9434 35.5871 17.5968 35.5726C17.2501 35.5582 16.9155 35.4415 16.635 35.2372C16.3545 35.033 16.1408 34.7503 16.0206 34.4248C15.9005 34.0993 15.8793 33.7455 15.9598 33.408L17.435 27.1826L12.6107 23.0198C12.3484 22.7931 12.1587 22.4941 12.0653 22.1602C11.9718 21.8263 11.9789 21.4723 12.0854 21.1423C12.192 20.8124 12.3935 20.5211 12.6646 20.305C12.9357 20.0889 13.2645 19.9574 13.6099 19.927L19.935 19.4167L22.375 13.5118C22.5071 13.19 22.7318 12.9147 23.0208 12.721C23.3097 12.5273 23.6497 12.4238 23.9975 12.4238C24.3454 12.4238 24.6854 12.5273 24.9743 12.721C25.2632 12.9147 25.488 13.19 25.6201 13.5118L28.059 19.4167L34.3841 19.927C34.7302 19.9562 35.0599 20.087 35.332 20.3028C35.6041 20.5187 35.8065 20.81 35.9138 21.1404C36.021 21.4707 36.0284 21.8254 35.935 22.1599C35.8416 22.4944 35.6515 22.7939 35.3886 23.0209L35.3951 23.0198Z"
                            fill="white"
                          />
                        </svg>
                      ) : item.flag === 'interviewer' ? (
                        <svg
                          width="28"
                          height="28"
                          style={{ marginLeft: '5px' }}
                          viewBox="0 0 48 48"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect width="48" height="48" rx="24" fill="#855FA8" />
                          <path
                            d="M20.6397 14.3765C20.5847 14.1598 20.6177 13.9301 20.7315 13.7375C20.8453 13.545 21.0306 13.4054 21.2471 13.3491C23.0517 12.8836 24.9448 12.8836 26.7494 13.3491C26.9493 13.4002 27.1236 13.5227 27.2396 13.6933C27.3556 13.864 27.4052 14.0711 27.3793 14.2758C27.3533 14.4805 27.2534 14.6686 27.0985 14.8049C26.9435 14.9411 26.7441 15.0161 26.5378 15.0157C26.4664 15.0153 26.3953 15.006 26.3262 14.9881C24.7993 14.5939 23.1972 14.5939 21.6703 14.9881C21.5625 15.0158 21.4503 15.0219 21.3401 15.0061C21.2299 14.9903 21.1239 14.9529 21.0281 14.8961C20.9324 14.8393 20.8488 14.7642 20.7822 14.675C20.7155 14.5859 20.6671 14.4844 20.6397 14.3765ZM13.9828 22.101C14.09 22.1308 14.2019 22.1392 14.3123 22.1256C14.4227 22.1121 14.5293 22.077 14.6261 22.0223C14.7229 21.9675 14.8079 21.8943 14.8764 21.8067C14.9449 21.719 14.9954 21.6188 15.0251 21.5116C15.4474 19.9927 16.2484 18.6059 17.3531 17.4811C17.5003 17.3192 17.5792 17.1065 17.573 16.8876C17.5668 16.6688 17.476 16.4609 17.3198 16.3075C17.1635 16.1541 16.954 16.0673 16.7351 16.0651C16.5161 16.063 16.3049 16.1457 16.1457 16.296C14.8406 17.625 13.894 19.2633 13.3945 21.0577C13.3646 21.1648 13.356 21.2768 13.3694 21.3873C13.3828 21.4977 13.4178 21.6044 13.4724 21.7013C13.5271 21.7982 13.6003 21.8834 13.6879 21.952C13.7754 22.0206 13.8757 22.0712 13.9828 22.101ZM32.9703 21.5127C33.0304 21.7291 33.1739 21.9127 33.3694 22.0233C33.5649 22.1338 33.7962 22.1622 34.0126 22.1021C34.229 22.042 34.4126 21.8985 34.5232 21.703C34.6337 21.5076 34.662 21.2762 34.602 21.0598C34.1027 19.2653 33.1561 17.627 31.8508 16.2981C31.7728 16.2189 31.68 16.1557 31.5777 16.1123C31.4753 16.0689 31.3654 16.0461 31.2542 16.0451C31.143 16.0442 31.0328 16.0652 30.9297 16.1069C30.8266 16.1485 30.7328 16.2101 30.6535 16.2881C30.5742 16.366 30.5111 16.4588 30.4677 16.5612C30.4243 16.6636 30.4014 16.7735 30.4005 16.8846C30.3996 16.9958 30.4205 17.1061 30.4622 17.2092C30.5039 17.3123 30.5655 17.4061 30.6434 17.4854C31.7474 18.6097 32.548 19.9957 32.9703 21.5138V21.5127ZM34.0147 25.9104C33.9075 25.8806 33.7955 25.8723 33.6851 25.8859C33.5746 25.8995 33.468 25.9347 33.3712 25.9896C33.2744 26.0444 33.1893 26.1178 33.1209 26.2055C33.0525 26.2932 33.002 26.3936 32.9724 26.5008C32.5929 27.8669 31.9051 29.1278 30.9619 30.1864C30.3448 29.2937 29.5612 28.5284 28.6541 27.9325C28.577 27.8814 28.4853 27.8569 28.393 27.8628C28.3007 27.8688 28.2129 27.9048 28.143 27.9653C26.9929 28.9605 25.5229 29.5082 24.002 29.5082C22.481 29.5082 21.011 28.9605 19.8609 27.9653C19.7909 27.9045 19.7029 27.8684 19.6103 27.8624C19.5178 27.8565 19.4259 27.8811 19.3487 27.9325C18.4358 28.5203 17.6453 29.2792 17.0208 30.1673C16.0866 29.1117 15.4052 27.857 15.0283 26.4987C14.9682 26.2823 14.8247 26.0987 14.6292 25.9882C14.4338 25.8776 14.2024 25.8493 13.986 25.9093C13.7696 25.9694 13.586 26.1129 13.4755 26.3084C13.3649 26.5039 13.3366 26.7352 13.3966 26.9516C14.0436 29.2669 15.4305 31.3069 17.3455 32.7601C19.2605 34.2133 21.5985 35 24.0025 35C26.4065 35 28.7444 34.2133 30.6594 32.7601C32.5745 31.3069 33.9613 29.2669 34.6083 26.9516C34.6379 26.8443 34.6459 26.7321 34.632 26.6217C34.6182 26.5112 34.5827 26.4046 34.5275 26.3079C34.4724 26.2111 34.3987 26.1262 34.3107 26.058C34.2227 25.9898 34.1221 25.9397 34.0147 25.9104ZM23.9982 27.8151C24.9191 27.8151 25.8193 27.542 26.5849 27.0304C27.3506 26.5188 27.9473 25.7917 28.2997 24.9409C28.6521 24.0902 28.7443 23.154 28.5647 22.2509C28.385 21.3477 27.9416 20.5181 27.2904 19.867C26.6393 19.2159 25.8097 18.7724 24.9066 18.5928C24.0034 18.4131 23.0673 18.5053 22.2165 18.8577C21.3658 19.2101 20.6386 19.8069 20.127 20.5725C19.6154 21.3382 19.3424 22.2383 19.3424 23.1592C19.3438 24.3936 19.8348 25.577 20.7076 26.4498C21.5804 27.3227 22.7639 27.8137 23.9982 27.8151Z"
                            fill="white"
                          />
                        </svg>
                      ) : item.flag === 'tlpriority' &&
                        auth.emp_id === item.employeeDetails[0].emp_id ? (
                        <svg
                          width="28"
                          height="28"
                          style={{ marginLeft: '5px' }}
                          viewBox="0 0 48 48"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect width="48" height="48" rx="24" fill="#E6B31F" />
                          <path
                            d="M15.9122 35C15.676 35 15.4494 34.9062 15.2824 34.7391C15.1153 34.5721 15.0215 34.3455 15.0215 34.1093V14.9592C15.0221 14.8179 15.0564 14.6787 15.1215 14.5533C15.1865 14.4278 15.2805 14.3197 15.3956 14.2377C18.4641 12.051 22.4722 13.2178 24.3917 14.2689C25.5331 14.7846 26.7733 15.0446 28.0257 15.0307C29.2781 15.0169 30.5123 14.7295 31.642 14.1887C31.7773 14.1106 31.9309 14.0694 32.0871 14.0694C32.2434 14.0693 32.3969 14.1104 32.5323 14.1885C32.6677 14.2666 32.7801 14.3789 32.8584 14.5141C32.9366 14.6494 32.9779 14.8029 32.9781 14.9592V27.0505C32.9799 27.0608 32.9799 27.0713 32.9781 27.0816C32.9852 27.2446 32.9474 27.4063 32.8688 27.5492C32.7903 27.6922 32.674 27.8108 32.5327 27.8922C31.0319 28.7428 27.478 29.7315 23.6257 28.0347L23.5544 27.9991C23.3941 27.91 19.7066 25.9104 16.794 27.6027V34.1004C16.7952 34.2174 16.7733 34.3334 16.7296 34.4419C16.6859 34.5504 16.6213 34.6493 16.5394 34.7328C16.4575 34.8164 16.36 34.883 16.2524 34.9288C16.1448 34.9746 16.0292 34.9988 15.9122 35Z"
                            fill="white"
                          />
                        </svg>
                      ) : item.requestTo ? (
                        <img
                          loading="lazy"
                          src={item.requestTo === 'manager' ? manager : tl}
                          alt=""
                          width={40}
                          style={{ borderRadius: '50%' }}
                        />
                      ) : (
                        <span style={{ marginLeft: '-15px' }}>
                          {/* {item.token} */}
                          {/* {item.token ? '.' : ''} */}
                        </span>
                      )}
                    </div>
                    <div key={item.id} style={{ display: 'flex', alignItems: '' }}>
                      <div style={{ fontSize: '16px', fontWeight: 'bold' }}>
                        {item.team?.length > 0 ? (
                          <div className="align-items-center ">
                            <span style={{ fontSize: '16px' }}>{item.team.join(', ')}</span>
                          </div>
                        ) : item.employeeDetails.length > 1 ? (
                          item.all === true ? (
                            'All'
                          ) : (
                            <Popover
                              content={
                                <div
                                  style={{
                                    maxHeight: '200px',
                                    overflowY: 'auto',
                                    paddingRight: 6,
                                    display: 'block'
                                  }}
                                >
                                  {item.employeeDetails.slice(1).map((emp, index) => (
                                    <div
                                      key={emp.id}
                                      style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                                    >
                                      <span>
                                        {index + 1}. {emp.name}
                                      </span>
                                      {auth.role === ' admin' && (
                                        <button
                                          onClick={() => handleRemove(emp.id, emp.emp_id)}
                                          style={{
                                            background: 'red',
                                            color: 'white',
                                            border: 'none',
                                            padding: '4px 8px',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          Remove
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              }
                              title="Employee Details"
                              trigger="click"
                              placement="right"
                              className={`${theme.current !== 'light' ? theme.current : ''}`}
                              visible={visiblePopover === item.id}
                              onVisibleChange={(visible) => !visible && hidePopover()}
                            >
                              <div>
                                <span
                                  style={{ color: 'black', fontWeight: 'bold', marginRight: '8px' }}
                                >
                                  {item.flag === 'client'
                                    ? 'Client'
                                    : item.flag === 'interviewer'
                                      ? 'Interview'
                                      : item.employeeDetails[0]?.name}
                                </span>
                                <Button
                                  onClick={() => handlePopover(item.id)}
                                  className=""
                                  style={{
                                    backgroundColor: 'transparent',
                                    color: '#4285F4',
                                    border: 'none',
                                    padding: '0',
                                    boxShadow: 'none',
                                    className: 'members-button'
                                  }}
                                >
                                  + {item.employeeDetails.length - 1} members
                                </Button>
                              </div>
                            </Popover>
                          )
                        ) : (
                          <div className="align-items-center">
                            <span style={{ fontSize: '16px' }}>
                              {item.flag === 'client'
                                ? 'Client'
                                : item.flag === 'interviewer'
                                  ? 'Interview'
                                  : item.employeeDetails[0]?.name}
                            </span>
                            <p
                              style={{
                                fontSize: '14px',
                                margin: 0,
                                fontWeight: 'lighter',
                                color: '#808080'
                              }}
                            >
                              {item.flag === 'client' || item.flag === 'interviewer'
                                ? ''
                                : item.employeeDetails[0]?.team_name}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Middle Section: Centered Description */}
                  <div style={{ flexBasis: '50%', textAlign: 'center' }}>
                    {item.employeeDetails.length > 0 &&
                      item.employeeDetails.some((emp) => emp.emp_id === auth.emp_id) && (
                        <h5 style={{ fontSize: '15px', color: 'black', margin: 0 }}>
                          {item.description}
                        </h5>
                      )}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      flexBasis: '30%'
                    }}
                  >
                    <p
                      style={{
                        fontSize: '12px',
                        color: '#bdbdbd',
                        paddingRight: '20px',
                        marginTop: '15px'
                      }}
                    >
                      {formatTime(item.time)}
                    </p>
                    {item.postpone_reason && item.postpone == 1 && (
                      <Tooltip
                        placement="top"
                        overlayClassName="custom-tooltip"
                        title={
                          <div>
                            <strong>Postpone Reason:</strong>
                            <span style={{ color: 'black' }}> {item.postpone_reason}</span>
                          </div>
                        }
                      >
                        <InfoCircleOutlined
                          style={{ color: '#1890ff', fontSize: '15px', cursor: 'pointer' }}
                        />
                      </Tooltip>
                    )}
                    {item.employeeDetails.length > 0 &&
                      item.employeeDetails[0].emp_id === auth.emp_id &&
                      item.status !== 'inmeeting' &&
                      item.flag !== 'admin' &&
                      item.flag !== 'priority' &&
                      item.request_type !== 'report' && (
                        <Popconfirm
                          title="Are you sure you want to revoke this meeting?"
                          onConfirm={() => handleRevoke(item.id)} // Call handleRevoke when confirmed
                          onCancel={() =>
                            msg.info({
                              conent: 'Revocation cancelled.',
                              className: `${theme.current !== 'light' ? theme.current : ''}`
                            })
                          } // Optional cancel message
                          overlayClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                          okText="OK"
                          cancelText="Cancel"
                          placement="topRight" // You can adjust the placement as needed
                        >
                          <Button
                            style={{
                              backgroundColor: '#E6B31F',
                              color: 'white',
                              marginLeft: '10px',
                              marginRight: '10px'
                            }}
                          >
                            Revoke
                          </Button>
                        </Popconfirm>
                      )}
                  </div>
                </div>
              </>
            ))}
            <div className="text-center" style={{ marginTop: '3%' }}>
              <div className="">
                <img loading="lazy" src={QueueImage} alt="" width="50%" />
              </div>
              <div className="mt-5">
                <div className="text-center">
                  <h6>
                    {meetingData.length !== 0 && adminData.length !== 0 ? (
                      <b>Your request has been raised .</b>
                    ) : (
                      ''
                    )}
                  </h6>
                  {meetingData.length === 0 && adminData.length === 0 ? (
                    <p>Hang in there! Your turn is coming right up.</p>
                  ) : (
                    <b>You are being called to the meeting!</b>
                  )}
                </div>
              </div>
            </div>
            {data.map((item, index) => (
              <>
                <div
                  key={item.id || index}
                  className="container mt-4"
                  style={{
                    padding: '3px 10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: getBackgroundColor(item, auth),
                    color:
                      theme.current === 'dark'
                        ? item.flag === 'client' || item.flag === 'interviewer'
                          ? 'black'
                          : '#ffffff'
                        : 'black',
                    marginBottom: '1%'
                  }}
                >
                  <Badge
                    count={item.requestTo === 'manager' ? 'Manager' : 'Team Lead'}
                    style={{
                      backgroundColor: item.requestTo === 'manager' ? '#34A853 ' : '#FBBC05 ', // green
                      fontSize: 12
                    }}
                  ></Badge>
                  <div style={{ display: 'flex', paddingLeft: '2%', flexBasis: '20%' }}>
                    <div
                      className="d-flex align-items-center"
                      style={{
                        fontSize: '20px',
                        marginRight: '10px',
                        lineHeight: 'normal'
                      }}
                    >
                      {item.flag === 'priority' ? (
                        <svg
                          width="28"
                          height="28"
                          style={{ marginLeft: '5px' }}
                          viewBox="0 0 48 48"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect width="48" height="48" rx="24" fill="#F8184E" />
                          <path
                            d="M15.9122 35C15.676 35 15.4494 34.9062 15.2824 34.7391C15.1153 34.5721 15.0215 34.3455 15.0215 34.1093V14.9592C15.0221 14.8179 15.0564 14.6787 15.1215 14.5533C15.1865 14.4278 15.2805 14.3197 15.3956 14.2377C18.4641 12.051 22.4722 13.2178 24.3917 14.2689C25.5331 14.7846 26.7733 15.0446 28.0257 15.0307C29.2781 15.0169 30.5123 14.7295 31.642 14.1887C31.7773 14.1106 31.9309 14.0694 32.0871 14.0694C32.2434 14.0693 32.3969 14.1104 32.5323 14.1885C32.6677 14.2666 32.7801 14.3789 32.8584 14.5141C32.9366 14.6494 32.9779 14.8029 32.9781 14.9592V27.0505C32.9799 27.0608 32.9799 27.0713 32.9781 27.0816C32.9852 27.2446 32.9474 27.4063 32.8688 27.5492C32.7903 27.6922 32.674 27.8108 32.5327 27.8922C31.0319 28.7428 27.478 29.7315 23.6257 28.0347L23.5544 27.9991C23.3941 27.91 19.7066 25.9104 16.794 27.6027V34.1004C16.7952 34.2174 16.7733 34.3334 16.7296 34.4419C16.6859 34.5504 16.6213 34.6493 16.5394 34.7328C16.4575 34.8164 16.36 34.883 16.2524 34.9288C16.1448 34.9746 16.0292 34.9988 15.9122 35Z"
                            fill="white"
                          />
                        </svg>
                      ) : item.flag === 'client' ? (
                        <svg
                          width="28"
                          height="28"
                          viewBox="0 0 48 48"
                          style={{ marginLeft: '5px' }}
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect width="48" height="48" rx="24" fill="#189C9F" />
                          <path
                            d="M35.3951 23.0198L30.5708 27.1826L32.0406 33.408C32.1217 33.746 32.1008 34.1004 31.9806 34.4265C31.8604 34.7525 31.6462 35.0357 31.3651 35.2401C31.0841 35.4445 30.7487 35.5611 30.4015 35.575C30.0542 35.589 29.7106 35.4997 29.4141 35.3184L24.0002 31.9865L18.5831 35.3184C18.2866 35.4986 17.9434 35.5871 17.5968 35.5726C17.2501 35.5582 16.9155 35.4415 16.635 35.2372C16.3545 35.033 16.1408 34.7503 16.0206 34.4248C15.9005 34.0993 15.8793 33.7455 15.9598 33.408L17.435 27.1826L12.6107 23.0198C12.3484 22.7931 12.1587 22.4941 12.0653 22.1602C11.9718 21.8263 11.9789 21.4723 12.0854 21.1423C12.192 20.8124 12.3935 20.5211 12.6646 20.305C12.9357 20.0889 13.2645 19.9574 13.6099 19.927L19.935 19.4167L22.375 13.5118C22.5071 13.19 22.7318 12.9147 23.0208 12.721C23.3097 12.5273 23.6497 12.4238 23.9975 12.4238C24.3454 12.4238 24.6854 12.5273 24.9743 12.721C25.2632 12.9147 25.488 13.19 25.6201 13.5118L28.059 19.4167L34.3841 19.927C34.7302 19.9562 35.0599 20.087 35.332 20.3028C35.6041 20.5187 35.8065 20.81 35.9138 21.1404C36.021 21.4707 36.0284 21.8254 35.935 22.1599C35.8416 22.4944 35.6515 22.7939 35.3886 23.0209L35.3951 23.0198Z"
                            fill="white"
                          />
                        </svg>
                      ) : item.flag === 'interviewer' ? (
                        <svg
                          width="28"
                          height="28"
                          style={{ marginLeft: '5px' }}
                          viewBox="0 0 48 48"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect width="48" height="48" rx="24" fill="#855FA8" />
                          <path
                            d="M20.6397 14.3765C20.5847 14.1598 20.6177 13.9301 20.7315 13.7375C20.8453 13.545 21.0306 13.4054 21.2471 13.3491C23.0517 12.8836 24.9448 12.8836 26.7494 13.3491C26.9493 13.4002 27.1236 13.5227 27.2396 13.6933C27.3556 13.864 27.4052 14.0711 27.3793 14.2758C27.3533 14.4805 27.2534 14.6686 27.0985 14.8049C26.9435 14.9411 26.7441 15.0161 26.5378 15.0157C26.4664 15.0153 26.3953 15.006 26.3262 14.9881C24.7993 14.5939 23.1972 14.5939 21.6703 14.9881C21.5625 15.0158 21.4503 15.0219 21.3401 15.0061C21.2299 14.9903 21.1239 14.9529 21.0281 14.8961C20.9324 14.8393 20.8488 14.7642 20.7822 14.675C20.7155 14.5859 20.6671 14.4844 20.6397 14.3765ZM13.9828 22.101C14.09 22.1308 14.2019 22.1392 14.3123 22.1256C14.4227 22.1121 14.5293 22.077 14.6261 22.0223C14.7229 21.9675 14.8079 21.8943 14.8764 21.8067C14.9449 21.719 14.9954 21.6188 15.0251 21.5116C15.4474 19.9927 16.2484 18.6059 17.3531 17.4811C17.5003 17.3192 17.5792 17.1065 17.573 16.8876C17.5668 16.6688 17.476 16.4609 17.3198 16.3075C17.1635 16.1541 16.954 16.0673 16.7351 16.0651C16.5161 16.063 16.3049 16.1457 16.1457 16.296C14.8406 17.625 13.894 19.2633 13.3945 21.0577C13.3646 21.1648 13.356 21.2768 13.3694 21.3873C13.3828 21.4977 13.4178 21.6044 13.4724 21.7013C13.5271 21.7982 13.6003 21.8834 13.6879 21.952C13.7754 22.0206 13.8757 22.0712 13.9828 22.101ZM32.9703 21.5127C33.0304 21.7291 33.1739 21.9127 33.3694 22.0233C33.5649 22.1338 33.7962 22.1622 34.0126 22.1021C34.229 22.042 34.4126 21.8985 34.5232 21.703C34.6337 21.5076 34.662 21.2762 34.602 21.0598C34.1027 19.2653 33.1561 17.627 31.8508 16.2981C31.7728 16.2189 31.68 16.1557 31.5777 16.1123C31.4753 16.0689 31.3654 16.0461 31.2542 16.0451C31.143 16.0442 31.0328 16.0652 30.9297 16.1069C30.8266 16.1485 30.7328 16.2101 30.6535 16.2881C30.5742 16.366 30.5111 16.4588 30.4677 16.5612C30.4243 16.6636 30.4014 16.7735 30.4005 16.8846C30.3996 16.9958 30.4205 17.1061 30.4622 17.2092C30.5039 17.3123 30.5655 17.4061 30.6434 17.4854C31.7474 18.6097 32.548 19.9957 32.9703 21.5138V21.5127ZM34.0147 25.9104C33.9075 25.8806 33.7955 25.8723 33.6851 25.8859C33.5746 25.8995 33.468 25.9347 33.3712 25.9896C33.2744 26.0444 33.1893 26.1178 33.1209 26.2055C33.0525 26.2932 33.002 26.3936 32.9724 26.5008C32.5929 27.8669 31.9051 29.1278 30.9619 30.1864C30.3448 29.2937 29.5612 28.5284 28.6541 27.9325C28.577 27.8814 28.4853 27.8569 28.393 27.8628C28.3007 27.8688 28.2129 27.9048 28.143 27.9653C26.9929 28.9605 25.5229 29.5082 24.002 29.5082C22.481 29.5082 21.011 28.9605 19.8609 27.9653C19.7909 27.9045 19.7029 27.8684 19.6103 27.8624C19.5178 27.8565 19.4259 27.8811 19.3487 27.9325C18.4358 28.5203 17.6453 29.2792 17.0208 30.1673C16.0866 29.1117 15.4052 27.857 15.0283 26.4987C14.9682 26.2823 14.8247 26.0987 14.6292 25.9882C14.4338 25.8776 14.2024 25.8493 13.986 25.9093C13.7696 25.9694 13.586 26.1129 13.4755 26.3084C13.3649 26.5039 13.3366 26.7352 13.3966 26.9516C14.0436 29.2669 15.4305 31.3069 17.3455 32.7601C19.2605 34.2133 21.5985 35 24.0025 35C26.4065 35 28.7444 34.2133 30.6594 32.7601C32.5745 31.3069 33.9613 29.2669 34.6083 26.9516C34.6379 26.8443 34.6459 26.7321 34.632 26.6217C34.6182 26.5112 34.5827 26.4046 34.5275 26.3079C34.4724 26.2111 34.3987 26.1262 34.3107 26.058C34.2227 25.9898 34.1221 25.9397 34.0147 25.9104ZM23.9982 27.8151C24.9191 27.8151 25.8193 27.542 26.5849 27.0304C27.3506 26.5188 27.9473 25.7917 28.2997 24.9409C28.6521 24.0902 28.7443 23.154 28.5647 22.2509C28.385 21.3477 27.9416 20.5181 27.2904 19.867C26.6393 19.2159 25.8097 18.7724 24.9066 18.5928C24.0034 18.4131 23.0673 18.5053 22.2165 18.8577C21.3658 19.2101 20.6386 19.8069 20.127 20.5725C19.6154 21.3382 19.3424 22.2383 19.3424 23.1592C19.3438 24.3936 19.8348 25.577 20.7076 26.4498C21.5804 27.3227 22.7639 27.8137 23.9982 27.8151Z"
                            fill="white"
                          />
                        </svg>
                      ) : item.flag === 'tlpriority' &&
                        auth.emp_id === item.employeeDetails[0].emp_id ? (
                        <svg
                          width="28"
                          height="28"
                          style={{ marginLeft: '5px' }}
                          viewBox="0 0 48 48"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect width="48" height="48" rx="24" fill="#E6B31F" />
                          <path
                            d="M15.9122 35C15.676 35 15.4494 34.9062 15.2824 34.7391C15.1153 34.5721 15.0215 34.3455 15.0215 34.1093V14.9592C15.0221 14.8179 15.0564 14.6787 15.1215 14.5533C15.1865 14.4278 15.2805 14.3197 15.3956 14.2377C18.4641 12.051 22.4722 13.2178 24.3917 14.2689C25.5331 14.7846 26.7733 15.0446 28.0257 15.0307C29.2781 15.0169 30.5123 14.7295 31.642 14.1887C31.7773 14.1106 31.9309 14.0694 32.0871 14.0694C32.2434 14.0693 32.3969 14.1104 32.5323 14.1885C32.6677 14.2666 32.7801 14.3789 32.8584 14.5141C32.9366 14.6494 32.9779 14.8029 32.9781 14.9592V27.0505C32.9799 27.0608 32.9799 27.0713 32.9781 27.0816C32.9852 27.2446 32.9474 27.4063 32.8688 27.5492C32.7903 27.6922 32.674 27.8108 32.5327 27.8922C31.0319 28.7428 27.478 29.7315 23.6257 28.0347L23.5544 27.9991C23.3941 27.91 19.7066 25.9104 16.794 27.6027V34.1004C16.7952 34.2174 16.7733 34.3334 16.7296 34.4419C16.6859 34.5504 16.6213 34.6493 16.5394 34.7328C16.4575 34.8164 16.36 34.883 16.2524 34.9288C16.1448 34.9746 16.0292 34.9988 15.9122 35Z"
                            fill="white"
                          />
                        </svg>
                      ) : item.requestTo ? (
                        <img
                          loading="lazy"
                          src={item.requestTo === 'manager' ? manager : tl}
                          alt=""
                          width={40}
                          style={{ borderRadius: '50%' }}
                        />
                      ) : (
                        <span style={{ marginLeft: '-15px' }}>
                          {/* {item.token} */}
                          {/* {item.token ? '.' : ''} */}
                        </span>
                      )}
                    </div>
                    <div key={item.id} style={{ display: 'flex', alignItems: '' }}>
                      <div style={{ fontSize: '16px', fontWeight: 'bold' }}>
                        {item.team?.length > 0 ? (
                          <div className="align-items-center ">
                            <span style={{ fontSize: '16px' }}>{item.team.join(', ')}</span>
                          </div>
                        ) : item.employeeDetails.length > 1 ? (
                          item.all === true ? (
                            'All'
                          ) : (
                            <Popover
                              content={
                                <div
                                  style={{
                                    maxHeight: '200px',
                                    overflowY: 'auto',
                                    paddingRight: 6,
                                    display: 'block'
                                  }}
                                >
                                  {item.employeeDetails.slice(1).map((emp, index) => (
                                    <div
                                      key={emp.id}
                                      style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                                    >
                                      <span>
                                        {index + 1}. {emp.name}
                                      </span>
                                      {auth.role === ' admin' && (
                                        <button
                                          onClick={() => handleRemove(emp.id, emp.emp_id)}
                                          style={{
                                            background: 'red',
                                            color: 'white',
                                            border: 'none',
                                            padding: '4px 8px',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          Remove
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              }
                              title="Employee Details"
                              trigger="click"
                              placement="right"
                              className={`${theme.current !== 'light' ? theme.current : ''}`}
                              visible={visiblePopover === item.id}
                              onVisibleChange={(visible) => !visible && hidePopover()}
                            >
                              <div>
                                <span
                                  style={{ color: 'black', fontWeight: 'bold', marginRight: '8px' }}
                                >
                                  {item.flag === 'client'
                                    ? 'Client'
                                    : item.flag === 'interviewer'
                                      ? 'Interview'
                                      : item.employeeDetails[0]?.name}
                                </span>
                                <Button
                                  onClick={() => handlePopover(item.id)}
                                  className=""
                                  style={{
                                    backgroundColor: 'transparent',
                                    color: '#4285F4',
                                    border: 'none',
                                    padding: '0',
                                    boxShadow: 'none',
                                    className: 'members-button'
                                  }}
                                >
                                  + {item.employeeDetails.length - 1} members
                                </Button>
                              </div>
                            </Popover>
                          )
                        ) : (
                          <div className="align-items-center">
                            <span style={{ fontSize: '16px' }}>
                              {item.flag === 'client'
                                ? 'Client'
                                : item.flag === 'interviewer'
                                  ? 'Interview'
                                  : item.employeeDetails[0]?.name}
                            </span>
                            <p
                              style={{
                                fontSize: '14px',
                                margin: 0,
                                fontWeight: 'lighter',
                                color: '#808080'
                              }}
                            >
                              {item.flag === 'client' || item.flag === 'interviewer'
                                ? ''
                                : item.employeeDetails[0]?.team_name}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Middle Section: Centered Description */}
                  <div style={{ flexBasis: '50%', textAlign: 'center' }}>
                    {item.employeeDetails.length > 0 &&
                      item.employeeDetails.some((emp) => emp.emp_id === auth.emp_id) && (
                        <h5 style={{ fontSize: '15px', color: 'black', margin: 0 }}>
                          {item.description}
                        </h5>
                      )}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      flexBasis: '30%'
                    }}
                  >
                    <p
                      style={{
                        fontSize: '12px',
                        color: '#bdbdbd',
                        paddingRight: '20px',
                        marginTop: '15px'
                      }}
                    >
                      {formatTime(item.time)}
                    </p>
                    {item.postpone_reason && item.postpone == 1 && (
                      <Tooltip
                        placement="top"
                        overlayClassName="custom-tooltip"
                        title={
                          <div>
                            <strong>Postpone Reason:</strong>
                            <span style={{ color: 'black' }}> {item.postpone_reason}</span>
                          </div>
                        }
                      >
                        <InfoCircleOutlined
                          style={{ color: '#1890ff', fontSize: '15px', cursor: 'pointer' }}
                        />
                      </Tooltip>
                    )}
                    {item.employeeDetails.length > 0 &&
                      item.employeeDetails[0].emp_id === auth.emp_id &&
                      item.status !== 'inmeeting' &&
                      item.flag !== 'admin' &&
                      item.flag !== 'priority' &&
                      item.request_type !== 'report' && (
                        <Popconfirm
                          title="Are you sure you want to revoke this meeting?"
                          onConfirm={() => handleRevoke(item.id)} // Call handleRevoke when confirmed
                          onCancel={() =>
                            msg.info({
                              conent: 'Revocation cancelled.',
                              className: `${theme.current !== 'light' ? theme.current : ''}`
                            })
                          } // Optional cancel message
                          overlayClassName={`${theme.current !== 'light' ? theme.current : ''}`}
                          okText="OK"
                          cancelText="Cancel"
                          placement="topRight" // You can adjust the placement as needed
                        >
                          <Button
                            style={{
                              backgroundColor: '#E6B31F',
                              color: 'white',
                              marginLeft: '10px',
                              marginRight: '10px'
                            }}
                          >
                            Revoke
                          </Button>
                        </Popconfirm>
                      )}
                  </div>
                </div>
              </>
            ))}
          </div>
        ) : (
          <div
            className="container d-flex align-items-center justify-content-center "
            style={{ marginTop: '8%' }}
          >
            <div className="text-center">
              <img
                loading="lazy"
                src={
                  theme.current === 'light'
                    ? openImage
                    : theme.current === 'dark'
                      ? openDark
                      : openNature
                }
                alt=""
                width="80%"
                height="80%"
                className="img-fluid"
              />
              <div className="text-center mt-4">
                <p style={{ color: theme.color }}>Raise a request.</p>
              </div>
              <div className="text-center send">
                {/* <Link
                  className={`btn btn-md w-75 ${isDisabled ? 'disabled-link' : ''}`}
                  style={{ backgroundColor: '#34A853', color: 'white' }}
                  onClick={!isDisabled ? handleModal : undefined}
                >
                  Send Request
                </Link> */}
                <GsapButton
                  text="Send Request"
                  handleClick={isDisabled && auth.is_team_lead === 1 ? undefined : handleModal}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal 1  */}
      <Modal
        title=""
        visible={showModal && message !== '%connected%'} // Hide modal if message is '%connected%'
        // open={true} // Hide modal if message is '%connected%'
        onOk={closeModal}
        onCancel={closeModal}
        className="custom-modal"
        footer={null} // Hide Ok and Cancel buttons
        closable={false} // Hide the X button
        maskClosable={false}
        okText="Close"
        style={{
          top: '30%', // Adjust the positioning if needed
          borderRadius: '10px', // Add border radius
          overflow: 'hidden', // Ensure contents respect the border radius
          width: '60%'
        }}
      >
        <div
          style={{
            backgroundColor:
              message === 'revoked' ? '#E6B31F' : person == 'admin' ? '#34A853' : '#2768D5',
            borderRadius: '10px'
          }} // Adjust color based on message
        >
          <div
            className="pt-5 pb-2 d-flex align-items-center justify-content-center"
            style={{
              backgroundColor:
                message === 'revoked' ? '#E6B31F' : person == 'admin' ? '#34A853' : '#2768D5'
            }} // Adjust color based on message
          >
            {person === 'admin' ? (
              <img loading="lazy" src={manager} alt="" width={150} height={150} />
            ) : (
              <img loading="lazy" src={tl} alt="" width={150} height={150} />
            )}
          </div>
        </div>
        <div style={{ height: '130px' }}>
          <div className="text-center text-dark notification-text pt-3">
            <div>
              {message === 'revoked' ? (
                <p className="mb-2">Your meeting call was Revoked.</p>
              ) : person === 'admin' ? (
                <>
                  <p className="mb-2">You received a meeting call from Manager.</p>
                  {/* <p style={{ marginTop: '-20px' }}>Check the Queue and be ready</p> */}
                </>
              ) : (
                <p className="mb-2">You received a meeting call from Team Lead.</p>
              )}
            </div>
          </div>

          <div className="p-3 text-center">
            <Button className="btn btn-primary btn-md w-25 p-0 " onClick={closeModal}>
              Ok
            </Button>
          </div>
        </div>
      </Modal>
      {/*  */}
      {/* Queue Resolving Modal */}
      <Modal
        title=""
        open={showModal5}
        onOk={closeModal5}
        onCancel={closeModal5}
        className="custom-modal"
        footer={null}
        closable={false}
        maskClosable={false}
        style={{
          top: '30%',
          borderRadius: '12px',
          overflow: 'hidden',
          width: '480px'
        }}
        styles={{
          mask: {
            backdropFilter: 'blur(2px)'
          }
        }}
      >
        {/* Header Section with Success Gradient */}
        <div
          style={{
            background: 'linear-gradient(135deg, #b3e983, #f6ffed)',
            borderRadius: '12px 12px 0 0',
            textAlign: 'center',
            padding: '32px 20px 20px',
            position: 'relative'
          }}
        >
          {/* Animated Check Icon */}
          <div
            style={{
              width: '90px',
              height: '90px',
              margin: '0 auto',
              backgroundColor: '#52c41a1a',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 10px rgba(82, 196, 26, 0.4)',
              animation: 'pop 0.7s linear'
            }}
          >
            <img loading="lazy" src={manager} alt="" width={100} height={100} />
          </div>
        </div>

        {/* Body Section */}
        <div
          style={{
            backgroundColor: '#ffffff',
            padding: '24px',
            textAlign: 'center',
            borderRadius: '0 0 12px 12px',
            boxShadow: '0 4px 10px rgba(0, 0, 0, 0.05)'
          }}
        >
          <h3 style={{ color: '#389e0d', fontWeight: 600, fontSize: '20px' }}>Queue Resolved</h3>

          {/* Display the resolution details */}
          {resolvedDescription && (
            <p
              style={{
                background: '#f6ffed',
                borderLeft: '4px solid #52c41a',
                padding: '10px 16px',
                borderRadius: '8px',
                color: '#262626',
                fontSize: '14px',
                textAlign: 'left',
                margin: '0 auto 16px',
                maxWidth: '90%'
              }}
            >
              <strong className="">Description: </strong> {resolvedDescription}
            </p>
          )}

          {/* Action Button */}
          <Button
            type="primary"
            onClick={closeModal5}
            style={{
              background: '#52c41a',
              borderColor: '#52c41a',
              borderRadius: '6px',
              padding: '6px 24px',
              fontWeight: 500
            }}
          >
            OK
          </Button>
        </div>

        {/* Animation keyframes */}
        <style>
          {`
      @keyframes pop {
        0% { transform: scale(0.5); opacity: 0; }
        50% { transform: scale(0.5); opacity: 0.5; }
        100% { transform: scale(1); opacity: 1; }
      }
    `}
        </style>
      </Modal>

      {/*--------Creating Queue Modal-------*/}
      {/* Modal 2 */}
      <Modal
        title=""
        visible={showModal2} // keep your existing state prop
        onOk={closeModal2}
        width={1000}
        onCancel={closeModal2}
        footer={null}
        okText="Close"
        style={{
          top: '20%',
          // keep a fallback borderRadius here, final radius applied to .ant-modal-content in CSS
          borderRadius: '10px',
          overflow: 'hidden'
        }}
        className={`custom-${theme.current}-modal ueue`}
        wrapClassName="custom-modal-wrap"
        destroyOnClose={true} // unmount children when modal hides
        styles={{
          mask: {
            backgroundColor:
              theme.current === 'dark' ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.45)',
            backdropFilter: 'blur(2px)'
          },
          body: {
            paddingTop: 12,
            paddingBottom: 12,
            background: 'transparent'
          }
        }}
      >
        <form action="" onSubmit={handleSubmit}>
          <div
            className="pt-5 ps-4 pb-0"
            style={{
              color: theme.current === 'dark' ? 'white' : 'black'
            }}
          >
            <h6>{auth.name}</h6>
            <div className=" d-flex  justify-content-between mb-3">
              <p>{auth.team_name}</p>
              {auth.is_team_lead == 1 && (
                <Button
                  className="priority-btn"
                  style={{
                    color: '#808080',
                    marginRight: '15%',
                    height: '40px',
                    width: '180px',
                    borderRadius: '40px',
                    alignItems: 'center',
                    outline: 'none',
                    backgroundColor: priority ? '#E6B31F' : 'transparent'
                  }}
                  onClick={() => setPriority(priority === 'tlpriority' ? 0 : 'tlpriority')}
                >
                  {priority ? (
                    <svg
                      width="20"
                      height="25"
                      viewBox="0 0 20 25"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M1.21777 24.5C0.960066 24.5 0.712915 24.3976 0.53069 24.2154C0.348466 24.0332 0.246094 23.786 0.246094 23.5283V2.63728C0.246807 2.48312 0.284189 2.33135 0.355151 2.19449C0.426113 2.05764 0.528615 1.93964 0.654196 1.85023C4.00162 -0.535239 8.37417 0.737653 10.4681 1.88423C11.7133 2.4468 13.0663 2.73045 14.4325 2.71534C15.7988 2.70024 17.1452 2.38674 18.3776 1.79678C18.5252 1.71154 18.6927 1.66664 18.8632 1.6666C19.0336 1.66655 19.2011 1.71137 19.3488 1.79653C19.4965 1.8817 19.6192 2.00422 19.7045 2.15179C19.7899 2.29937 19.8349 2.4668 19.8351 2.63728V15.8278C19.8371 15.839 19.8371 15.8506 19.8351 15.8618C19.8428 16.0395 19.8016 16.216 19.7159 16.3719C19.6303 16.5278 19.5034 16.6572 19.3493 16.746C17.712 17.674 13.835 18.7525 9.63249 16.9015L9.55476 16.8626C9.37985 16.7655 5.35711 14.584 2.17973 16.4302V23.5186C2.18101 23.6462 2.15714 23.7728 2.10949 23.8912C2.06184 24.0096 1.99135 24.1174 1.90202 24.2085C1.81269 24.2997 1.70628 24.3723 1.58888 24.4223C1.47148 24.4723 1.34537 24.4987 1.21777 24.5Z"
                        fill="white"
                      />
                    </svg>
                  ) : (
                    <svg
                      width="20"
                      height="25"
                      viewBox="0 0 20 25"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M1.1748 24.5C0.917097 24.5 0.669946 24.3976 0.487722 24.2154C0.305497 24.0332 0.203125 23.786 0.203125 23.5283V2.63728C0.203838 2.48312 0.24122 2.33135 0.312182 2.19449C0.383144 2.05764 0.485646 1.93964 0.611227 1.85023C3.95865 -0.535239 8.3312 0.737653 10.4252 1.88423C11.6703 2.4468 13.0233 2.73045 14.3896 2.71534C15.7558 2.70024 17.1022 2.38674 18.3346 1.79678C18.4823 1.71154 18.6497 1.66664 18.8202 1.6666C18.9907 1.66655 19.1582 1.71137 19.3059 1.79653C19.4535 1.8817 19.5762 2.00422 19.6616 2.15179C19.7469 2.29937 19.792 2.4668 19.7921 2.63728V15.8278C19.7941 15.839 19.7941 15.8506 19.7921 15.8618C19.7999 16.0395 19.7586 16.216 19.673 16.3719C19.5873 16.5278 19.4605 16.6572 19.3063 16.746C17.669 17.674 13.792 18.7525 9.58952 16.9015L9.51179 16.8626C9.33689 16.7655 5.31414 14.584 2.13676 16.4302V23.5186C2.13804 23.6462 2.11418 23.7728 2.06653 23.8912C2.01888 24.0096 1.94838 24.1174 1.85905 24.2085C1.76972 24.2997 1.66332 24.3723 1.54591 24.4223C1.42851 24.4723 1.30241 24.4987 1.1748 24.5ZM10.4057 15.1525C11.57 15.6699 12.8257 15.9501 14.0995 15.9768C15.3732 16.0035 16.6396 15.7761 17.8245 15.3079V4.13366C15.1056 4.99499 12.1644 4.82198 9.56522 3.64783L9.48749 3.60896C9.31258 3.51179 5.28985 1.32552 2.11247 3.17171V14.2877C5.19754 13.1071 8.64213 14.1759 10.4349 15.1525H10.4057Z"
                        fill="#808080"
                      />
                    </svg>
                  )}
                  <span style={{ fontSize: '15px', color: `${priority ? 'white' : 'black'}` }}>
                    Priority
                  </span>

                  {priority ? (
                    <svg
                      width="14"
                      height="14"
                      className="mt-1"
                      viewBox="0 0 14 15"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M0.535615 11.8435L11.1422 1.23694L13.0621 3.15684L2.45552 13.7634L0.535615 11.8435ZM0.242058 2.74329L2.04197 0.943385L13.3557 12.2571L11.5558 14.057L0.242058 2.74329Z"
                        fill="white"
                      />
                    </svg>
                  ) : (
                    <svg
                      width="14"
                      height="14"
                      className="mt-1"
                      viewBox="0 0 17 15"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M7.4393 15V0H10.1544V15H7.4393ZM0.796875 8.77273V6.22727H16.7969V8.77273H0.796875Z"
                        fill="black"
                      />
                    </svg>
                  )}
                </Button>
              )}
            </div>
            {auth.role === 'hr' ? (
              <div style={{ textAlign: 'center' }} className="p-3">
                <Button
                  className="client-btn"
                  style={{
                    color: theme.color,
                    marginRight: '2%',
                    height: '40px',
                    width: '180px',
                    borderRadius: '40px',
                    alignItems: 'center',
                    outline: 'none',
                    backgroundColor: selectedOption === 'interviewer' ? '#855FA8' : 'transparent'
                  }}
                  onClick={() => handleOptionClick('interviewer')}
                >
                  {selectedOption === 'interviewer' ? (
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 22 22"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M7.63967 1.37653C7.58467 1.15977 7.61767 0.93005 7.73147 0.73754C7.84527 0.54503 8.03063 0.405372 8.24705 0.349066C10.0517 -0.116355 11.9448 -0.116355 13.7494 0.349066C13.9493 0.400242 14.1236 0.522658 14.2396 0.693307C14.3556 0.863956 14.4052 1.07109 14.3793 1.27577C14.3533 1.48046 14.2534 1.66861 14.0985 1.80485C13.9435 1.9411 13.7441 2.01606 13.5378 2.01566C13.4664 2.01528 13.3953 2.00604 13.3262 1.98814C11.7993 1.59389 10.1972 1.59389 8.67031 1.98814C8.56248 2.01578 8.45025 2.02188 8.34006 2.00609C8.22986 1.9903 8.12387 1.95293 8.02813 1.89612C7.9324 1.8393 7.84881 1.76417 7.78215 1.67501C7.7155 1.58585 7.66708 1.48443 7.63967 1.37653ZM0.982842 9.10104C1.08998 9.1308 1.20193 9.13916 1.3123 9.12564C1.42267 9.11212 1.52929 9.077 1.62608 9.02226C1.72287 8.96753 1.80793 8.89427 1.8764 8.80665C1.94487 8.71904 1.9954 8.6188 2.02512 8.51165C2.4474 6.99275 3.2484 5.60592 4.35306 4.48115C4.50035 4.31918 4.57916 4.10645 4.57296 3.88761C4.56675 3.66878 4.47601 3.46085 4.31977 3.30749C4.16354 3.15414 3.95397 3.06727 3.73505 3.06513C3.51614 3.06299 3.30491 3.14574 3.1457 3.29602C1.84063 4.62498 0.894034 6.26331 0.39451 8.0577C0.364574 8.16484 0.356048 8.27682 0.369419 8.38726C0.382789 8.49769 0.417795 8.60441 0.472435 8.70131C0.527075 8.7982 0.600277 8.88338 0.687856 8.95197C0.775435 9.02056 0.875674 9.07121 0.982842 9.10104ZM19.9703 8.51271C20.0304 8.72908 20.1739 8.91273 20.3694 9.02326C20.5649 9.1338 20.7962 9.16215 21.0126 9.1021C21.229 9.04204 21.4126 8.89849 21.5232 8.70302C21.6337 8.50756 21.662 8.27619 21.602 8.05982C21.1027 6.26534 20.1561 4.62695 18.8508 3.29814C18.7728 3.21886 18.68 3.15571 18.5777 3.11231C18.4753 3.0689 18.3654 3.04607 18.2542 3.04514C18.143 3.04421 18.0328 3.06518 17.9297 3.10686C17.8266 3.14855 17.7328 3.21013 17.6535 3.28808C17.5742 3.36604 17.5111 3.45885 17.4677 3.5612C17.4243 3.66356 17.4014 3.77347 17.4005 3.88465C17.3996 3.99583 17.4205 4.1061 17.4622 4.20918C17.5039 4.31225 17.5655 4.40611 17.6434 4.48538C18.7474 5.60968 19.548 6.99573 19.9703 8.51376V8.51271ZM21.0147 12.9104C20.9075 12.8806 20.7955 12.8723 20.6851 12.8859C20.5746 12.8995 20.468 12.9347 20.3712 12.9896C20.2744 13.0444 20.1893 13.1178 20.1209 13.2055C20.0525 13.2932 20.002 13.3936 19.9724 13.5008C19.5929 14.8669 18.9051 16.1278 17.9619 17.1864C17.3448 16.2937 16.5612 15.5284 15.6541 14.9325C15.577 14.8814 15.4853 14.8569 15.393 14.8628C15.3007 14.8688 15.2129 14.9048 15.143 14.9653C13.9929 15.9605 12.5229 16.5082 11.002 16.5082C9.48105 16.5082 8.01101 15.9605 6.86088 14.9653C6.79088 14.9045 6.70287 14.8684 6.61034 14.8624C6.51782 14.8565 6.4259 14.8811 6.34873 14.9325C5.43583 15.5203 4.64532 16.2792 4.0208 17.1673C3.08661 16.1117 2.40521 14.857 2.0283 13.4987C1.96824 13.2823 1.82469 13.0987 1.62922 12.9882C1.43376 12.8776 1.20239 12.8493 0.986017 12.9093C0.769644 12.9694 0.585991 13.1129 0.475459 13.3084C0.364927 13.5039 0.33657 13.7352 0.396627 13.9516C1.04363 16.2669 2.4305 18.3069 4.34552 19.7601C6.26053 21.2133 8.59849 22 11.0025 22C13.4065 22 15.7444 21.2133 17.6594 19.7601C19.5745 18.3069 20.9613 16.2669 21.6083 13.9516C21.6379 13.8443 21.6459 13.7321 21.632 13.6217C21.6182 13.5112 21.5827 13.4046 21.5275 13.3079C21.4724 13.2111 21.3987 13.1262 21.3107 13.058C21.2227 12.9898 21.1221 12.9397 21.0147 12.9104ZM10.9982 14.8151C11.9191 14.8151 12.8193 14.542 13.5849 14.0304C14.3506 13.5188 14.9473 12.7917 15.2997 11.9409C15.6521 11.0902 15.7443 10.154 15.5647 9.25088C15.385 8.34773 14.9416 7.51813 14.2904 6.86699C13.6393 6.21586 12.8097 5.77243 11.9066 5.59278C11.0034 5.41314 10.0673 5.50534 9.21652 5.85773C8.36578 6.21012 7.63863 6.80688 7.12704 7.57253C6.61544 8.33818 6.34238 9.23835 6.34238 10.1592C6.34378 11.3936 6.83476 12.577 7.7076 13.4498C8.58044 14.3227 9.76386 14.8137 10.9982 14.8151Z"
                        fill="white"
                      />
                    </svg>
                  ) : (
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 22 22"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M7.63967 1.37653C7.58467 1.15977 7.61767 0.93005 7.73147 0.73754C7.84527 0.54503 8.03063 0.405372 8.24705 0.349066C10.0517 -0.116355 11.9448 -0.116355 13.7494 0.349066C13.9493 0.400242 14.1236 0.522658 14.2396 0.693307C14.3556 0.863956 14.4052 1.07109 14.3793 1.27577C14.3533 1.48046 14.2534 1.66861 14.0985 1.80485C13.9435 1.9411 13.7441 2.01606 13.5378 2.01566C13.4664 2.01528 13.3953 2.00604 13.3262 1.98814C11.7993 1.59389 10.1972 1.59389 8.67031 1.98814C8.56248 2.01578 8.45025 2.02188 8.34006 2.00609C8.22986 1.9903 8.12387 1.95293 8.02813 1.89612C7.9324 1.8393 7.84881 1.76417 7.78215 1.67501C7.7155 1.58585 7.66708 1.48443 7.63967 1.37653ZM0.982842 9.10104C1.08998 9.1308 1.20193 9.13916 1.3123 9.12564C1.42267 9.11212 1.52929 9.077 1.62608 9.02226C1.72287 8.96753 1.80793 8.89427 1.8764 8.80665C1.94487 8.71904 1.9954 8.6188 2.02512 8.51165C2.4474 6.99275 3.2484 5.60592 4.35306 4.48115C4.50035 4.31918 4.57916 4.10645 4.57296 3.88761C4.56675 3.66878 4.47601 3.46085 4.31977 3.30749C4.16354 3.15414 3.95397 3.06727 3.73505 3.06513C3.51614 3.06299 3.30491 3.14574 3.1457 3.29602C1.84063 4.62498 0.894034 6.26331 0.39451 8.0577C0.364574 8.16484 0.356048 8.27682 0.369419 8.38726C0.382789 8.49769 0.417795 8.60441 0.472435 8.70131C0.527075 8.7982 0.600277 8.88338 0.687856 8.95197C0.775435 9.02056 0.875674 9.07121 0.982842 9.10104ZM19.9703 8.51271C20.0304 8.72908 20.1739 8.91273 20.3694 9.02326C20.5649 9.1338 20.7962 9.16215 21.0126 9.1021C21.229 9.04204 21.4126 8.89849 21.5232 8.70302C21.6337 8.50756 21.662 8.27619 21.602 8.05982C21.1027 6.26534 20.1561 4.62695 18.8508 3.29814C18.7728 3.21886 18.68 3.15571 18.5777 3.11231C18.4753 3.0689 18.3654 3.04607 18.2542 3.04514C18.143 3.04421 18.0328 3.06518 17.9297 3.10686C17.8266 3.14855 17.7328 3.21013 17.6535 3.28808C17.5742 3.36604 17.5111 3.45885 17.4677 3.5612C17.4243 3.66356 17.4014 3.77347 17.4005 3.88465C17.3996 3.99583 17.4205 4.1061 17.4622 4.20918C17.5039 4.31225 17.5655 4.40611 17.6434 4.48538C18.7474 5.60968 19.548 6.99573 19.9703 8.51376V8.51271ZM21.0147 12.9104C20.9075 12.8806 20.7955 12.8723 20.6851 12.8859C20.5746 12.8995 20.468 12.9347 20.3712 12.9896C20.2744 13.0444 20.1893 13.1178 20.1209 13.2055C20.0525 13.2932 20.002 13.3936 19.9724 13.5008C19.5929 14.8669 18.9051 16.1278 17.9619 17.1864C17.3448 16.2937 16.5612 15.5284 15.6541 14.9325C15.577 14.8814 15.4853 14.8569 15.393 14.8628C15.3007 14.8688 15.2129 14.9048 15.143 14.9653C13.9929 15.9605 12.5229 16.5082 11.002 16.5082C9.48105 16.5082 8.01101 15.9605 6.86088 14.9653C6.79088 14.9045 6.70287 14.8684 6.61034 14.8624C6.51782 14.8565 6.4259 14.8811 6.34873 14.9325C5.43583 15.5203 4.64532 16.2792 4.0208 17.1673C3.08661 16.1117 2.40521 14.857 2.0283 13.4987C1.96824 13.2823 1.82469 13.0987 1.62922 12.9882C1.43376 12.8776 1.20239 12.8493 0.986017 12.9093C0.769644 12.9694 0.585991 13.1129 0.475459 13.3084C0.364927 13.5039 0.33657 13.7352 0.396627 13.9516C1.04363 16.2669 2.4305 18.3069 4.34552 19.7601C6.26053 21.2133 8.59849 22 11.0025 22C13.4065 22 15.7444 21.2133 17.6594 19.7601C19.5745 18.3069 20.9613 16.2669 21.6083 13.9516C21.6379 13.8443 21.6459 13.7321 21.632 13.6217C21.6182 13.5112 21.5827 13.4046 21.5275 13.3079C21.4724 13.2111 21.3987 13.1262 21.3107 13.058C21.2227 12.9898 21.1221 12.9397 21.0147 12.9104ZM10.9982 14.8151C11.9191 14.8151 12.8193 14.542 13.5849 14.0304C14.3506 13.5188 14.9473 12.7917 15.2997 11.9409C15.6521 11.0902 15.7443 10.154 15.5647 9.25088C15.385 8.34773 14.9416 7.51813 14.2904 6.86699C13.6393 6.21586 12.8097 5.77243 11.9066 5.59278C11.0034 5.41314 10.0673 5.50534 9.21652 5.85773C8.36578 6.21012 7.63863 6.80688 7.12704 7.57253C6.61544 8.33818 6.34238 9.23835 6.34238 10.1592C6.34378 11.3936 6.83476 12.577 7.7076 13.4498C8.58044 14.3227 9.76386 14.8137 10.9982 14.8151Z"
                        fill={theme.color}
                      />
                    </svg>
                  )}
                  <span
                    style={{
                      fontSize: '15px',
                      color: `${selectedOption === 'interviewer' ? 'white' : theme.color}`
                    }}
                  >
                    Interview
                  </span>

                  {selectedOption === 'interviewer' ? (
                    <svg
                      width="13"
                      height="13"
                      className=""
                      viewBox="0 0 14 15"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M0.535615 11.8435L11.1422 1.23694L13.0621 3.15684L2.45552 13.7634L0.535615 11.8435ZM0.242058 2.74329L2.04197 0.943385L13.3557 12.2571L11.5558 14.057L0.242058 2.74329Z"
                        fill="white"
                      />
                    </svg>
                  ) : (
                    <svg
                      width="13"
                      height="13"
                      className=""
                      viewBox="0 0 17 15"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M7.4393 15V0H10.1544V15H7.4393ZM0.796875 8.77273V6.22727H16.7969V8.77273H0.796875Z"
                        fill="black"
                      />
                    </svg>
                  )}
                </Button>
                <Button
                  className="client-btn"
                  style={{
                    color: theme.color,
                    marginRight: '15%',
                    height: '40px',
                    width: '180px',
                    borderRadius: '40px',
                    alignItems: 'center',
                    outline: 'none',
                    backgroundColor: selectedOption === 'client' ? '#189CA0' : 'transparent'
                  }}
                  onClick={() => handleOptionClick('client')}
                >
                  {selectedOption === 'client' ? (
                    <svg
                      width="20"
                      height="24"
                      viewBox="0 0 25 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M23.8951 11.0198L19.0708 15.1826L20.5406 21.408C20.6217 21.746 20.6008 22.1004 20.4806 22.4265C20.3604 22.7525 20.1462 23.0357 19.8651 23.2401C19.5841 23.4445 19.2487 23.5611 18.9015 23.575C18.5542 23.589 18.2106 23.4997 17.9141 23.3184L12.5002 19.9865L7.08314 23.3184C6.78664 23.4986 6.44345 23.5871 6.09678 23.5726C5.75012 23.5582 5.41548 23.4415 5.13501 23.2372C4.85453 23.033 4.64076 22.7503 4.52062 22.4248C4.40047 22.0993 4.37932 21.7455 4.45983 21.408L5.93497 15.1826L1.11073 11.0198C0.848402 10.7931 0.658677 10.4941 0.565256 10.1602C0.471835 9.8263 0.478857 9.47227 0.585445 9.14232C0.692034 8.81238 0.893465 8.52115 1.16458 8.305C1.4357 8.08885 1.76449 7.95737 2.10989 7.92697L8.43499 7.41667L10.875 1.51181C11.0071 1.19 11.2318 0.914731 11.5208 0.721C11.8097 0.527269 12.1497 0.423828 12.4975 0.423828C12.8454 0.423828 13.1854 0.527269 13.4743 0.721C13.7632 0.914731 13.988 1.19 14.1201 1.51181L16.559 7.41667L22.8841 7.92697C23.2302 7.95624 23.5599 8.08699 23.832 8.30284C24.1041 8.51869 24.3065 8.81003 24.4138 9.14038C24.521 9.47072 24.5284 9.82537 24.435 10.1599C24.3416 10.4944 24.1515 10.7939 23.8886 11.0209L23.8951 11.0198Z"
                        fill="white"
                      />
                    </svg>
                  ) : (
                    <svg
                      width="20"
                      height="24"
                      viewBox="0 0 25 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M23.8951 11.0198L19.0708 15.1826L20.5406 21.408C20.6217 21.746 20.6008 22.1004 20.4806 22.4265C20.3604 22.7525 20.1462 23.0357 19.8651 23.2401C19.5841 23.4445 19.2487 23.5611 18.9015 23.575C18.5542 23.589 18.2106 23.4997 17.9141 23.3184L12.5002 19.9865L7.08314 23.3184C6.78664 23.4986 6.44345 23.5871 6.09678 23.5726C5.75012 23.5582 5.41548 23.4415 5.13501 23.2372C4.85453 23.033 4.64076 22.7503 4.52062 22.4248C4.40047 22.0993 4.37932 21.7455 4.45983 21.408L5.93497 15.1826L1.11073 11.0198C0.848402 10.7931 0.658677 10.4941 0.565256 10.1602C0.471835 9.8263 0.478857 9.47227 0.585445 9.14232C0.692034 8.81238 0.893465 8.52115 1.16458 8.305C1.4357 8.08885 1.76449 7.95737 2.10989 7.92697L8.43499 7.41667L10.875 1.51181C11.0071 1.19 11.2318 0.914731 11.5208 0.721C11.8097 0.527269 12.1497 0.423828 12.4975 0.423828C12.8454 0.423828 13.1854 0.527269 13.4743 0.721C13.7632 0.914731 13.988 1.19 14.1201 1.51181L16.559 7.41667L22.8841 7.92697C23.2302 7.95624 23.5599 8.08699 23.832 8.30284C24.1041 8.51869 24.3065 8.81003 24.4138 9.14038C24.521 9.47072 24.5284 9.82537 24.435 10.1599C24.3416 10.4944 24.1515 10.7939 23.8886 11.0209L23.8951 11.0198Z"
                        fill={theme.color}
                      />
                    </svg>
                  )}
                  <span
                    style={{
                      fontSize: '15px',
                      color: `${selectedOption === 'client' ? 'white' : theme.color}`
                    }}
                  >
                    Client
                  </span>

                  {selectedOption === 'client' ? (
                    <svg
                      width="13"
                      height="13"
                      className=""
                      viewBox="0 0 14 15"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M0.535615 11.8435L11.1422 1.23694L13.0621 3.15684L2.45552 13.7634L0.535615 11.8435ZM0.242058 2.74329L2.04197 0.943385L13.3557 12.2571L11.5558 14.057L0.242058 2.74329Z"
                        fill="white"
                      />
                    </svg>
                  ) : (
                    <svg
                      width="13"
                      height="13"
                      className=""
                      viewBox="0 0 17 15"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M7.4393 15V0H10.1544V15H7.4393ZM0.796875 8.77273V6.22727H16.7969V8.77273H0.796875Z"
                        fill="black"
                      />
                    </svg>
                  )}
                </Button>
              </div>
            ) : (
              ''
            )}
            {auth.is_team_lead === 0 && (
              <>
                <div style={{ paddingBottom: '25px' }}>
                  <Title style={{ color: theme.current === 'dark' ? 'white' : 'black' }} level={5}>
                    Queue Raised to
                  </Title>
                  <Radio.Group
                    onChange={(e) => setrequestTo(e.target.value)}
                    value={requestTo}
                    style={{ color: theme.current === 'dark' ? 'white' : 'black' }}
                  >
                    <Radio
                      style={{ color: theme.current === 'dark' ? 'white' : 'black' }}
                      value="manager"
                      disabled={isDisabled ? true : false}
                    >
                      Manager
                    </Radio>
                    <Radio
                      style={{ color: theme.current === 'dark' ? 'white' : 'black' }}
                      value="tl"
                    >
                      Team Leader
                    </Radio>
                  </Radio.Group>
                </div>
              </>
            )}
            <div style={{ paddingBottom: '25px' }}>
              <Title style={{ color: theme.current === 'dark' ? 'white' : 'black' }} level={5}>
                Purpose of Request
              </Title>

              <Radio.Group
                onChange={(e) => setEntryType(e.target.value)}
                value={entryType}
                style={{ color: theme.current === 'dark' ? 'white' : 'black' }}
              >
                <Radio style={{ color: theme.current === 'dark' ? 'white' : 'black' }} value="work">
                  Work
                </Radio>
                <Radio
                  style={{ color: theme.current === 'dark' ? 'white' : 'black' }}
                  value="report"
                >
                  Report
                </Radio>
              </Radio.Group>

              {entryType === 'report' && (
                <div
                  style={{
                    marginTop: '16px',
                    display: entryType === 'report' ? 'flex' : 'none',
                    gap: '16px',
                    alignItems: 'center'
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'row', gap: '8px', width: '100%' }}>
                    <label htmlFor="in-time" style={{ fontWeight: 500 }}>
                      Select In Time:
                    </label>
                    <TimePicker
                      id="in-time"
                      value={inTime}
                      onChange={handleInTimeChange}
                      format="HH:mm"
                      placeholder="Select In Time"
                      defaultOpenValue={dayjs('09:30', 'HH:mm')}
                    />
                    {/* {shortageMessage && (
                      <div style={{ fontSize: '12px', color: 'red', marginTop: '4px' }}>
                        {shortageMessage}
                      </div>
                    )} */}
                  </div>
                </div>
              )}
            </div>

            <div style={{ position: 'relative' }}>
              <textarea
                rows={10}
                placeholder="Add Description"
                maxLength={maxChars}
                onChange={handleInputChange}
                value={description} // Bind the value to state
                style={{
                  width: '95%',
                  height: '150px',
                  border: '1px solid #D9D9D9',
                  borderRadius: '5px',
                  outline: 'none',
                  padding: '10px',
                  boxSizing: 'border-box',
                  resize: 'none',
                  fontSize: '16px',
                  backgroundColor: theme.backgroundColor,
                  color: theme.color
                }}
                required
              ></textarea>
              <span
                style={{
                  position: 'absolute',
                  top: '1%',
                  right: '6%',
                  fontSize: '12px',
                  color: 'black'
                }}
              >
                {charCount}/{maxChars}
              </span>
            </div>
            <div className="p-3 text-center">
              <Button
                className="btn btn-md w- p-0 text-white"
                style={{ width: '130px', backgroundColor: theme.buttonBgHover, height: '40px' }}
                htmlType="submit" // Use htmlType to ensure the button acts as a submit button
                disabled={loading} // Disable while loading
              >
                Send
              </Button>
            </div>
          </div>
        </form>
      </Modal>
      {/* --------------*/}

      {/* Modal 3 */}
      <Modal
        open={showShortageModal}
        onCancel={() => {
          setShowShortageModal(false)
          setShortageOption(null)
        }}
        zIndex={9999}
        footer={null}
        className={`shortage-modal custom-${theme.current}-modal`}
        destroyOnClose={true} // unmount children when modal hides
        styles={{
          mask: {
            backgroundColor:
              theme.current === 'dark' ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.45)'
          },
          body: {
            padding: '24px 24px 16px',
            paddingBottom: 12,
            background: 'transparent'
          }
        }}
      >
        <div className="text-center" style={{ marginBottom: 16 }}>
          <h5
            style={{
              color:
                theme.current === 'dark' ? 'white' : theme.current === 'dark' ? 'white' : 'black',
              marginBottom: 0
            }}
          >
            Working Hours Shortage
          </h5>
        </div>

        <Alert
          type="warning"
          message="Notice"
          description={shortageMessage}
          showIcon
          icon={<ExclamationCircleOutlined />}
          style={{ marginBottom: 24 }}
        />

        <Radio.Group
          onChange={(e) => setShortageOption(e.target.value)}
          value={shortageOption}
          style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
        >
          <Radio value="permission" disabled={disablePermission}>
            <span
              style={{
                color:
                  theme.current === 'dark' ? 'white' : theme.current === 'dark' ? 'white' : 'black',
                marginBottom: 0
              }}
            >
              Permission
            </span>{' '}
            {disablePermission && (
              <span style={{ color: 'red', marginLeft: 8 }}>(Exceeds 2 hrs)</span>
            )}
          </Radio>
          <Radio value="leave">
            <span
              style={{
                color:
                  theme.current === 'dark' ? 'white' : theme.current === 'dark' ? 'white' : 'black',
                marginBottom: 0
              }}
            >
              Leave
            </span>
          </Radio>
        </Radio.Group>

        <Divider style={{ margin: '24px 0 16px' }} />

        <Button
          type="primary"
          block
          onClick={async () => {
            setShowShortageModal(false)
            setLoading(true)
            try {
              const minInTime = dayjs().set('hour', 9).set('minute', 30).set('second', 0)

              // ✅ Compare and adjust
              const adjustedInTime = inTime.isBefore(minInTime) ? minInTime : inTime
              const inFormatted = adjustedInTime.format('YYYY-MM-DD HH:mm:ss')
              const outFormatted = dayjs().format('YYYY-MM-DD HH:mm:ss')

              const response = await axios.post('/user-request', {
                emp_id: auth.emp_id,
                message: description,
                flag: selectedOption == null ? priority : selectedOption,
                request_type: entryType,
                in_time: inFormatted,
                out_time: outFormatted,
                entry_flag: shortageOption,
                requestTo: requestTo,
                team: auth.team,
                log_time: logTime
              })

              if (response.status === 200) {
                msg.success({
                  content: 'Request submitted!',
                  className: `${theme.current !== 'light' ? theme.current : ''}`
                })
                setShowModal2(false)
              } else {
                msg.warning({
                  content: response.data.message || 'Request Failed!',
                  className: `${theme.current !== 'light' ? theme.current : ''}`
                })
              }
            } catch (err) {
              msg.error({
                content: 'Request failed! Check your internet connection.',
                className: `${theme.current !== 'light' ? theme.current : ''}`
              })
            } finally {
              setDescription('')
              setShortageMessage('')
              setCharCount(0)
              setInTime(null)
              setOutTime(null)
              setEntryType('work')
              setrequestTo('manager')
              setSelectedOption(null)
              setShortageOption(null)
              setLoading(false)
            }
          }}
          disabled={!shortageOption}
        >
          Submit
        </Button>
      </Modal>

      {/* PostPone Modal 4*/}
      <Modal
        title=""
        visible={showModal4} // Hide modal if message is '%connected%'
        onOk={closeModal4}
        onCancel={closeModal4}
        className="custom-modal"
        footer={null} // Hide Ok and Cancel buttons
        closable={false} // Hide the X button
        maskClosable={false}
        okText="Close"
        style={{
          top: '30%', // Adjust the positioning if needed
          borderRadius: '10px', // Add border radius
          overflow: 'hidden' // Ensure contents respect the border radius
        }}
      >
        <div
          style={{
            backgroundColor: message === 'postpone' ? '#FB5659' : '#0D7FC6',
            borderRadius: '10px'
          }} // Adjust color based on message
        >
          <div className="d-flex align-items-center justify-content-center text-white pt-4">
            <h4 className="">Message</h4>
          </div>
          <div
            className="pt-3 pb-2 d-flex align-items-center justify-content-center"
            style={{ backgroundColor: message === 'postpone' ? '#FB5659' : '#0D7FC6' }} // Adjust color based on message
          >
            <svg
              width="130px"
              height="120px"
              viewBox="0 0 208 178"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M55.4244 178C53.6082 177.989 51.8163 177.583 50.1737 176.81C48.0594 175.834 46.2706 174.272 45.0204 172.31C43.7702 170.348 43.1112 168.068 43.122 165.743V146.877H33.838C24.8657 146.87 16.2628 143.309 9.91835 136.975C3.57394 130.641 0.00671835 122.053 0 113.095V33.7817C0.00671835 24.8242 3.57394 16.2358 9.91835 9.90194C16.2628 3.56809 24.8657 0.00670717 33.838 0H174.162C183.134 0.00670717 191.737 3.56809 198.082 9.90194C204.426 16.2358 207.993 24.8242 208 33.7817V113.095C207.993 122.053 204.426 130.641 198.082 136.975C191.737 143.309 183.134 146.87 174.162 146.877H97.2273L63.2371 175.138C61.0481 176.975 58.2837 177.988 55.4244 178Z"
                fill="white"
              />
              <path
                d="M103.954 82.156C105.872 82.1433 107.763 82.6205 109.444 83.5428C111.125 84.465 112.542 85.8019 113.559 87.4248C114.526 89.1506 115.023 91.099 114.999 93.0761C115.012 94.5137 114.738 95.9397 114.192 97.2704C113.646 98.601 112.84 99.8096 111.821 100.826C110.801 101.843 109.589 102.646 108.255 103.191C106.921 103.735 105.491 104.009 104.05 103.996C102.113 104.048 100.198 103.576 98.507 102.632C96.8164 101.687 95.4128 100.305 94.4447 98.6314C93.4629 96.9462 92.9646 95.0247 93.004 93.0761C92.9643 91.6313 93.2204 90.1942 93.7566 88.8514C94.2928 87.5086 95.0979 86.2883 96.1226 85.2663C97.1474 84.2443 98.3704 83.4414 99.7169 82.9067C101.063 82.3719 102.505 82.1164 103.954 82.156ZM105.388 22C109.872 22 113.481 25.6853 113.386 30.1685L112.406 76.6965H94.4447L93.4643 30.1685C93.3698 25.6853 96.9782 22 101.462 22H105.388Z"
                fill="#2D2D2D"
              />
            </svg>
          </div>
          <div className="text-center text-white notification-text">
            <div>
              {message === 'postpone' ? (
                <p>Your meeting has been postponed.</p>
              ) : (
                <>
                  <p>Your meeting has been returned to the queue.</p>
                  {/* <p style={{ marginTop: '-12px' }}>Please check the queue and be prepared.</p> */}
                </>
              )}
            </div>
          </div>
        </div>
        <div style={{ height: '130px', alignContent: 'center' }} className="m-0 p-0">
          <div className=" text-center" style={{ alignContent: 'center', alignSelf: 'center' }}>
            <Button className="btn btn-primary btn-md  px-5 " onClick={closeModal4}>
              Ok
            </Button>
          </div>
        </div>
      </Modal>
      {/* ------------------------ */}
    </div>
  )
}

export default UserPage
